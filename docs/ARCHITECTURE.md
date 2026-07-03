# GitHub Automation Bot — Architecture

## 1. Overview

This document describes the system architecture, component boundaries, data flows, folder structure, and the **rationale behind every major architectural decision**. The backend follows **MVC**; the frontend follows a **feature-oriented component architecture**.

---

## 2. High-Level System Diagram

```mermaid
flowchart TB
    subgraph Client["Frontend (Vercel)"]
        UI[React Dashboard]
        Router[React Router]
        APIClient[Axios Client]
    end

    subgraph Server["Backend (Render)"]
        Routes[Express Routes]
        MW[Middleware Layer]
        CTRL[Controllers]
        SVC[Services]
        MODELS[Mongoose Models]
    end

    subgraph External["External Services"]
        GH_OAuth[GitHub OAuth]
        GH_API[GitHub REST API]
        GH_WH[GitHub Webhooks]
        Slack[Slack Incoming Webhook]
        Atlas[(MongoDB Atlas)]
    end

    UI --> Router --> APIClient
    APIClient -->|HTTPS + Cookie| Routes
    Routes --> MW --> CTRL --> SVC --> MODELS
    MODELS --> Atlas

    CTRL -->|OAuth redirect| GH_OAuth
    SVC -->|Actions| GH_API
    GH_WH -->|POST /webhooks/github| MW
    SVC -->|Notify| Slack
```

---

## 3. Architectural Decisions

### AD-1: Monorepo with Separate `client/` and `server/`

**Decision:** Single repository containing independently deployable frontend and backend packages.

**Rationale:**
- Assessment reviewers see the full system in one place
- Shared documentation (`docs/`) lives at root
- Each package has its own `package.json` — Vercel deploys `client/`, Render deploys `server/`
- No coupling at build time; communication is HTTP-only (production-realistic)

**Alternatives considered:**
- *Two repos* — harder to review for assessment
- *Next.js full-stack* — not in required stack; adds SSR complexity we don't need

---

### AD-2: Backend-Owned OAuth (Authorization Code Flow)

**Decision:** OAuth redirect and token exchange happen entirely on the Express server. Frontend never receives the GitHub access token.

**Rationale:**
- Access tokens are secrets; exposing them in browser JS is a critical vulnerability
- Server-side exchange allows secure storage and encryption before persistence
- HTTP-only session cookie establishes authenticated sessions without JWT in localStorage

**Flow:**

```mermaid
sequenceDiagram
    participant U as User Browser
    participant F as Frontend (Vercel)
    participant B as Backend (Render)
    participant G as GitHub OAuth

    U->>F: Click "Sign in with GitHub"
    F->>B: GET /api/auth/github
    B->>G: Redirect to authorize URL (state cookie set)
    G->>U: GitHub login + consent
    G->>B: GET /api/auth/github/callback?code=&state=
    B->>G: Exchange code for access token
    B->>B: Encrypt token, upsert User, create session
    B->>F: Redirect to dashboard (Set-Cookie)
    F->>B: API calls with session cookie
```

**Alternatives considered:**
- *Frontend PKCE* — still exposes token to browser; rejected
- *GitHub App* — better for multi-installation but heavier setup; deferred to v2

---

### AD-3: Session-Based Auth (Not JWT in localStorage)

**Decision:** Use `express-session` with a signed, HTTP-only cookie backed by MongoDB session store (`connect-mongo`).

**Rationale:**
- HTTP-only cookies are immune to XSS token theft
- Server-side session revocation on logout is trivial
- `SameSite=Lax` mitigates CSRF for cookie-authenticated requests
- MongoDB session store avoids in-memory session loss on Render restarts

**Alternatives considered:**
- *JWT in localStorage* — XSS risk; rejected for production assessment
- *JWT in HTTP-only cookie* — viable but session store is simpler for logout/revocation

---

### AD-4: MVC Pattern on Backend

**Decision:** Strict separation:

| Layer | Responsibility |
|-------|----------------|
| **Routes** | HTTP method + path mapping only |
| **Controllers** | Parse request, call services, format response |
| **Services** | Business logic, external API calls, orchestration |
| **Models** | Mongoose schemas, DB queries, indexes |

**Rationale:**
- Standard pattern evaluators expect
- Services are unit-testable without HTTP
- Controllers stay thin (< 50 lines each)
- Prevents "god route handlers"

**Example flow — Connect Repository:**

```
POST /api/repos/connect
  → repoController.connect
    → githubService.listUserRepos (if needed)
    → githubService.createWebhook
    → repoService.connectRepo
  → 201 { repo }
```

---

### AD-5: Webhook Signature Verification Before Any Processing

**Decision:** Every incoming webhook must pass HMAC-SHA256 verification using the per-repo secret stored at connection time.

**Rationale:**
- GitHub documents this as mandatory for production
- Prevents forged events that could trigger unauthorized actions
- Secret is generated server-side (`crypto.randomBytes(32)`) — never user-supplied

**Implementation outline:**
1. Read raw body (requires `express.raw()` on webhook route only)
2. Compare `X-Hub-Signature-256` with `sha256=hmac(secret, body)`
3. Use timing-safe comparison (`crypto.timingSafeEqual`)
4. Reject with 401 if invalid

---

### AD-6: Idempotent Webhook Processing via Delivery ID

**Decision:** Store `X-GitHub-Delivery` (UUID) with a **unique compound index** on `(deliveryId)`.

**Rationale:**
- GitHub may retry failed deliveries
- Without dedup, rules fire twice → duplicate labels/comments
- Unique index makes dedup atomic at DB level (race-condition safe)

**Processing logic:**
```
1. Verify signature
2. INSERT event with deliveryId
   - If duplicate key error → return 200 immediately (already processed)
3. Evaluate rules
4. Execute actions
5. Return 200
```

---

### AD-7: Synchronous Rule Processing (v1)

**Decision:** Process rules in the same request lifecycle after persisting the event.

**Rationale:**
- No Redis/Bull dependency for v1 (Render free tier simplicity)
- GitHub expects response within ~10 seconds; our actions (1–3 API calls) fit comfortably
- Event is persisted first — if action fails, we have audit trail and can retry manually

**Upgrade path (documented, not v1):**
- Return `202 Accepted` immediately
- Push job to Bull queue on Redis
- Worker processes rules asynchronously

---

### AD-8: Rule Engine Design — Declarative JSON Rules

**Decision:** Rules stored as JSON documents with structured `trigger`, `conditions`, and `actions` arrays.

**Rationale:**
- Flexible without building a DSL parser
- Easy to validate with JSON Schema / express-validator
- Frontend can render rule builder from known field types
- Evaluator is a pure function — highly testable

**Rule shape (conceptual):**

```json
{
  "name": "Auto-triage new issues",
  "enabled": true,
  "priority": 10,
  "trigger": { "event": "issues", "action": "opened" },
  "conditions": [
    { "field": "issue.labels", "operator": "is_empty" }
  ],
  "actions": [
    { "type": "add_label", "label": "triage" },
    { "type": "slack_notify", "template": "issue_opened" }
  ]
}
```

**Supported condition operators (v1):**
- `equals`, `not_equals`, `contains`, `is_empty`, `matches` (regex)

---

### AD-9: Encrypted Storage for Secrets

**Decision:** Encrypt at application level before writing to MongoDB:

| Field | Encryption |
|-------|------------|
| `User.githubAccessToken` | AES-256-GCM |
| `User.slackWebhookUrl` | AES-256-GCM |
| `ConnectedRepo.webhookSecret` | AES-256-GCM |

**Rationale:**
- MongoDB Atlas encrypts at rest, but app-level encryption protects against DB dump exposure
- Key derived from `ENCRYPTION_KEY` env var (32-byte hex)
- Each ciphertext includes IV + auth tag

**Alternatives considered:**
- *Plaintext in DB* — unacceptable for assessment security criteria
- *HashiCorp Vault* — over-engineered for scope

---

### AD-10: Per-Repo Webhook (Not Organization-Level)

**Decision:** When user connects a repo, create one webhook on that repo pointing to `/api/webhooks/github/:repoId` or pass repo lookup via payload.

**Rationale:**
- Granular connect/disconnect without affecting other repos
- Each repo has its own secret for verification
- User may not have org admin rights

**Webhook URL pattern:**
```
{WEBHOOK_BASE_URL}/api/webhooks/github
```
Payload contains `repository.full_name` — we lookup `ConnectedRepo` by `fullName`.

---

### AD-11: Frontend Architecture

**Decision:** Feature-based folders with shared primitives.

| Folder | Purpose |
|--------|---------|
| `pages/` | Route-level components |
| `components/ui/` | Reusable buttons, cards, inputs |
| `components/features/` | Domain components (RuleForm, EventTable) |
| `hooks/` | `useAuth`, `useRepos`, `useEvents` |
| `contexts/` | AuthContext for global user state |
| `api/` | Axios instance + typed API functions |
| `routes/` | Route definitions + ProtectedRoute wrapper |

**Rationale:**
- Colocation by feature scales better than type-based folders
- Axios interceptor attaches credentials (`withCredentials: true`)
- Protected routes redirect unauthenticated users to login

---

### AD-12: Error Handling Strategy

**Decision:** Centralized error middleware with consistent envelope:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable message",
    "details": []
  }
}
```

**Rationale:**
- Frontend can handle errors uniformly
- Production hides stack traces; development includes them
- Operational errors (404, 401) vs programmer errors (500) distinguished

---

### AD-13: CORS Configuration

**Decision:** Allow only `FRONTEND_URL` origin with credentials.

**Rationale:**
- Session cookies require `credentials: true`
- Wildcard `*` incompatible with credentials
- Prevents other origins from making authenticated requests

---

## 4. Data Flow Diagrams

### 4.1 Webhook Event Processing

```mermaid
sequenceDiagram
    participant GH as GitHub
    participant WH as Webhook Endpoint
    participant DB as MongoDB
    participant RE as Rule Engine
    participant API as GitHub API
    participant SL as Slack

    GH->>WH: POST webhook (signed)
    WH->>WH: Verify HMAC signature
    WH->>DB: Insert Event (deliveryId unique)
    alt Duplicate delivery
        DB-->>WH: Duplicate key error
        WH-->>GH: 200 OK (no-op)
    else New event
        WH->>RE: Evaluate matching rules
        loop Each matching rule
            RE->>API: Execute GitHub actions
            RE->>SL: Send Slack notification
            RE->>DB: Log Action records
        end
        WH-->>GH: 200 OK
    end
```

### 4.2 Rule Evaluation

```mermaid
flowchart TD
    A[Incoming Event] --> B{Repo connected<br>and active?}
    B -->|No| Z[Store event only]
    B -->|Yes| C[Load enabled rules<br>sorted by priority]
    C --> D{Trigger matches<br>event type + action?}
    D -->|No| E[Next rule]
    D -->|Yes| F{All conditions<br>pass?}
    F -->|No| E
    F -->|Yes| G[Execute actions]
    G --> H[Log each action result]
    H --> E
    E --> I{More rules?}
    I -->|Yes| D
    I -->|No| J[Done]
```

---

## 5. Component Breakdown

### Backend Services

| Service | Responsibility |
|---------|----------------|
| `authService` | Session management, user upsert |
| `githubService` | OAuth, REST API calls, webhook CRUD |
| `repoService` | Connect/disconnect orchestration |
| `webhookService` | Signature verify, event ingest, dedup |
| `ruleService` | Rule CRUD, validation |
| `automationService` | Rule evaluation + action dispatch |
| `actionService` | Execute individual action types |
| `slackService` | Format and send Slack messages |
| `encryptionService` | Encrypt/decrypt sensitive fields |

### Backend Middleware

| Middleware | Purpose |
|------------|---------|
| `authenticate` | Verify session, attach `req.user` |
| `validate` | express-validator wrapper |
| `rateLimiter` | Per-IP rate limits |
| `errorHandler` | Global error formatting |
| `rawBodyParser` | Webhook route only — preserve body for HMAC |

### Frontend Pages

| Page | Route | Description |
|------|-------|-------------|
| Login | `/login` | GitHub sign-in button |
| Dashboard | `/` | Overview stats |
| Repositories | `/repos` | Connect/disconnect repos |
| Rules | `/rules` | CRUD automation rules |
| Events | `/events` | Event + action audit log |
| Settings | `/settings` | Slack webhook URL |

---

## 6. Folder Structure

```
github-automation-bot/
├── client/                          # React frontend (Vercel)
│   ├── public/
│   │   └── favicon.svg
│   ├── src/
│   │   ├── api/
│   │   │   ├── axios.js             # Axios instance (credentials, interceptors)
│   │   │   ├── auth.api.js
│   │   │   ├── repos.api.js
│   │   │   ├── rules.api.js
│   │   │   ├── events.api.js
│   │   │   └── settings.api.js
│   │   ├── components/
│   │   │   ├── ui/
│   │   │   │   ├── Button.jsx
│   │   │   │   ├── Card.jsx
│   │   │   │   ├── Input.jsx
│   │   │   │   ├── Badge.jsx
│   │   │   │   ├── Modal.jsx
│   │   │   │   ├── Table.jsx
│   │   │   │   ├── Spinner.jsx
│   │   │   │   └── EmptyState.jsx
│   │   │   ├── layout/
│   │   │   │   ├── AppLayout.jsx
│   │   │   │   ├── Navbar.jsx
│   │   │   │   └── Sidebar.jsx
│   │   │   └── features/
│   │   │       ├── auth/
│   │   │       │   └── GitHubLoginButton.jsx
│   │   │       ├── repos/
│   │   │       │   ├── RepoList.jsx
│   │   │       │   ├── RepoCard.jsx
│   │   │       │   └── ConnectRepoModal.jsx
│   │   │       ├── rules/
│   │   │       │   ├── RuleList.jsx
│   │   │       │   ├── RuleForm.jsx
│   │   │       │   └── RuleCard.jsx
│   │   │       ├── events/
│   │   │       │   ├── EventTable.jsx
│   │   │       │   ├── EventFilters.jsx
│   │   │       │   └── ActionLog.jsx
│   │   │       └── dashboard/
│   │   │           ├── StatsCards.jsx
│   │   │           └── RecentActivity.jsx
│   │   ├── contexts/
│   │   │   └── AuthContext.jsx
│   │   ├── hooks/
│   │   │   ├── useAuth.js
│   │   │   ├── useRepos.js
│   │   │   ├── useRules.js
│   │   │   └── useEvents.js
│   │   ├── pages/
│   │   │   ├── LoginPage.jsx
│   │   │   ├── DashboardPage.jsx
│   │   │   ├── ReposPage.jsx
│   │   │   ├── RulesPage.jsx
│   │   │   ├── EventsPage.jsx
│   │   │   └── SettingsPage.jsx
│   │   ├── routes/
│   │   │   ├── AppRoutes.jsx
│   │   │   └── ProtectedRoute.jsx
│   │   ├── utils/
│   │   │   ├── formatDate.js
│   │   │   └── eventLabels.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css                # Tailwind directives
│   ├── index.html
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── eslint.config.js
│   ├── .env.example
│   └── package.json
│
├── server/                          # Express backend (Render)
│   ├── src/
│   │   ├── config/
│   │   │   ├── index.js             # Env validation (envalid/zod)
│   │   │   ├── database.js          # Mongoose connection
│   │   │   └── session.js           # express-session + connect-mongo
│   │   ├── controllers/
│   │   │   ├── auth.controller.js
│   │   │   ├── repo.controller.js
│   │   │   ├── rule.controller.js
│   │   │   ├── event.controller.js
│   │   │   ├── webhook.controller.js
│   │   │   └── settings.controller.js
│   │   ├── middleware/
│   │   │   ├── authenticate.js
│   │   │   ├── validate.js
│   │   │   ├── rateLimiter.js
│   │   │   ├── errorHandler.js
│   │   │   └── rawBody.js           # Raw body for webhook HMAC
│   │   ├── models/
│   │   │   ├── User.model.js
│   │   │   ├── ConnectedRepo.model.js
│   │   │   ├── AutomationRule.model.js
│   │   │   ├── WebhookEvent.model.js
│   │   │   └── ActionLog.model.js
│   │   ├── routes/
│   │   │   ├── index.js             # Route aggregator
│   │   │   ├── auth.routes.js
│   │   │   ├── repo.routes.js
│   │   │   ├── rule.routes.js
│   │   │   ├── event.routes.js
│   │   │   ├── webhook.routes.js
│   │   │   └── settings.routes.js
│   │   ├── services/
│   │   │   ├── auth.service.js
│   │   │   ├── encryption.service.js
│   │   │   ├── github/
│   │   │   │   ├── github.oauth.js
│   │   │   │   ├── github.api.js
│   │   │   │   └── github.webhook.js
│   │   │   ├── slack/
│   │   │   │   └── slack.service.js
│   │   │   ├── automation/
│   │   │   │   ├── ruleEngine.js
│   │   │   │   ├── conditionEvaluator.js
│   │   │   │   └── actionExecutor.js
│   │   │   ├── repo.service.js
│   │   │   ├── rule.service.js
│   │   │   ├── event.service.js
│   │   │   └── webhook.service.js
│   │   ├── utils/
│   │   │   ├── ApiError.js
│   │   │   ├── asyncHandler.js
│   │   │   ├── logger.js
│   │   │   └── constants.js
│   │   ├── app.js                   # Express app setup
│   │   └── server.js                # Entry point
│   ├── tests/
│   │   ├── unit/
│   │   │   ├── ruleEngine.test.js
│   │   │   ├── webhookVerification.test.js
│   │   │   └── conditionEvaluator.test.js
│   │   └── integration/
│   │       └── webhook.flow.test.js
│   ├── .env.example
│   ├── eslint.config.js
│   └── package.json
│
├── docs/
│   ├── PROJECT_PLAN.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE_SCHEMA.md
│   └── API_DOCUMENTATION.md
│
├── .gitignore
└── README.md
```

---

## 7. Technology Dependencies (Planned)

### Server

| Package | Purpose |
|---------|---------|
| `express` | HTTP server |
| `mongoose` | MongoDB ODM |
| `express-session` + `connect-mongo` | Session management |
| `helmet` | Security headers |
| `cors` | Cross-origin config |
| `express-rate-limit` | Rate limiting |
| `express-validator` | Input validation |
| `@octokit/rest` | GitHub REST API client |
| `axios` | Slack HTTP calls |
| `winston` | Structured logging |
| `envalid` | Environment validation |
| `vitest` + `supertest` | Testing |

### Client

| Package | Purpose |
|---------|---------|
| `react` + `react-dom` | UI |
| `react-router-dom` | Routing |
| `axios` | API client |
| `tailwindcss` | Styling |
| `@heroicons/react` | Icons (optional) |

---

## 8. Scalability & Future Enhancements

| Enhancement | Trigger | Approach |
|-------------|---------|----------|
| Async job queue | >100 webhooks/min | Bull + Redis on Render |
| GitHub App | Multi-org installs | Replace OAuth App |
| WebSocket dashboard | Real-time UX | Socket.io or SSE |
| Rule templates | UX improvement | Pre-built rule presets |
| Webhook replay | Failed actions | Admin endpoint to re-process event |
| Multi-channel notifications | Beyond Slack | Pluggable notification adapters |

---

## 9. Development Roadmap (Architecture Milestones)

| Phase | Milestone | Architecture Validation |
|-------|-----------|------------------------|
| 0 | Scaffold | Folder structure matches spec |
| 1 | Auth | OAuth flow + session + encrypted tokens |
| 2 | Repos | Webhook created with per-repo secret |
| 3 | Webhooks | Signature verify + dedup index works |
| 4 | Rules | Engine evaluates conditions correctly |
| 5 | Actions | GitHub + Slack integrations execute |
| 6 | Dashboard | All pages consume documented APIs |
| 7 | Deploy | CORS, cookies, env vars work cross-origin |

---

## 10. Related Documents

- [PROJECT_PLAN.md](./PROJECT_PLAN.md)
- [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md)
- [API_DOCUMENTATION.md](./API_DOCUMENTATION.md)
