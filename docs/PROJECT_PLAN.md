# GitHub Automation Bot — Project Plan

## 1. Executive Summary

The **GitHub Automation Bot** is a full-stack SaaS-style application that lets authenticated users connect GitHub repositories, define automation rules for webhook events (Issues, Pull Requests, Push), execute GitHub actions (labels, comments), notify Slack, and audit all activity through a secure React dashboard.

This document defines scope, constraints, success criteria, and the phased delivery plan for a **technical assessment** where **code quality, security, and reliability** are primary evaluation criteria.

---

## 2. Problem Statement

Teams need lightweight, configurable automation around GitHub activity without building custom webhook infrastructure from scratch. The bot should:

- Authenticate users via GitHub OAuth
- Register and verify webhooks per connected repository
- Evaluate user-defined rules against incoming events
- Execute safe, auditable actions on GitHub
- Notify external systems (Slack)
- Persist a complete event/action audit trail

---

## 3. Goals & Non-Goals

### Goals

| # | Goal | Success Metric |
|---|------|----------------|
| G1 | Secure GitHub OAuth sign-in | Only authenticated users access dashboard/API |
| G2 | Multi-repo connection | User can connect/disconnect ≥1 repo with webhooks auto-managed |
| G3 | Webhook ingestion | Issues, PRs, and Push events received and stored |
| G4 | Configurable automation | CRUD rules with conditions + actions per repo |
| G5 | GitHub actions | Labels added, comments posted via REST API |
| G6 | Slack notifications | Configurable webhook URL per rule or workspace |
| G7 | Audit trail | Every event + action logged in MongoDB |
| G8 | Production deployment | Public URLs on Vercel (frontend) + Render (backend) |

### Non-Goals (v1)

- GitHub App installation flow (OAuth App is sufficient for assessment scope)
- Real-time WebSocket dashboard updates (polling or manual refresh is acceptable)
- Multi-tenant org/team RBAC beyond single-user ownership
- Workflow engines (GitHub Actions replacement)
- Email notifications
- Billing / subscription management
- Mobile-native UI

---

## 4. Users & Personas

### Primary Persona: Developer / Maintainer

- Signs in with GitHub
- Connects personal or org repos they have admin access to
- Creates rules like: *"When an issue is opened without a label, add `triage` and notify Slack"*
- Reviews event history and action outcomes in the dashboard

---

## 5. Tech Stack & Rationale

| Layer | Choice | Why |
|-------|--------|-----|
| Frontend | React + Vite | Fast dev experience, modern tooling, assessment-standard stack |
| Styling | Tailwind CSS | Utility-first, consistent design system, rapid UI iteration |
| Routing | React Router | Declarative SPA routing with protected routes |
| HTTP Client | Axios | Interceptors for auth tokens/cookies, consistent error handling |
| Backend | Node.js + Express | Matches frontend language, mature ecosystem, MVC-friendly |
| Database | MongoDB Atlas | Flexible schema for event payloads; free tier for deployment |
| Auth | GitHub OAuth 2.0 | Native integration; scopes limited to repo + user read |
| GitHub API | REST v3 | Label/comment/webhook management |
| Webhooks | GitHub Webhooks | Push, Issues, Pull Request events |
| Slack | Incoming Webhooks | Simple, no OAuth complexity for v1 |
| Frontend Host | Vercel | Zero-config SPA deploy, env vars, HTTPS |
| Backend Host | Render | Persistent Node process, env vars, custom domain |

### Key Architectural Decisions (Summary)

Detailed rationale lives in [ARCHITECTURE.md](./ARCHITECTURE.md). Headline decisions:

1. **Monorepo** (`client/` + `server/`) — single repo for assessment clarity
2. **Backend-owned OAuth** — tokens never exposed to browser; HTTP-only session cookie
3. **MVC on backend** — Routes → Controllers → Services → Models
4. **Webhook deduplication** — unique index on `X-GitHub-Delivery` header
5. **Synchronous rule processing (v1)** — process in-request with timeout guard; upgrade path to queue documented
6. **Encrypted token storage** — AES-256-GCM for GitHub access tokens at rest
7. **Per-repo webhook secrets** — generated server-side, verified on every delivery

---

## 6. Security Requirements

| Requirement | Implementation |
|-------------|----------------|
| No hardcoded secrets | All secrets via environment variables |
| OAuth token protection | Encrypted in DB; never sent to frontend |
| Session security | HTTP-only, Secure, SameSite=Lax cookies |
| Webhook authenticity | HMAC-SHA256 via `X-Hub-Signature-256` |
| CSRF mitigation | SameSite cookies + state param on OAuth |
| Input validation | express-validator on all mutating endpoints |
| Rate limiting | express-rate-limit on auth + webhook routes |
| CORS | Allowlist frontend origin only |
| Helmet | Security headers on Express |
| Principle of least privilege | Minimal GitHub OAuth scopes |

### Required GitHub OAuth Scopes (v1)

- `read:user` — identify user
- `repo` — manage webhooks, labels, comments on connected repos (assessment scope; document scope minimization as future improvement)

---

## 7. Functional Requirements

### FR-1: Authentication

- User clicks "Sign in with GitHub"
- Backend redirects to GitHub OAuth authorize URL
- Callback exchanges code for access token
- User record upserted; session established
- Dashboard accessible only when authenticated

### FR-2: Repository Management

- List repos user can access (paginated GitHub API)
- Connect repo → create webhook on GitHub pointing to our endpoint
- Disconnect repo → delete webhook + soft-disable rules
- Display connection status and last event timestamp

### FR-3: Webhook Ingestion

- Accept POST at `/api/webhooks/github`
- Verify signature with repo-specific secret
- Reject duplicates (same delivery ID)
- Parse event type from `X-GitHub-Event`
- Supported events: `issues`, `pull_request`, `push`
- Persist raw payload + metadata

### FR-4: Automation Rules

- CRUD rules scoped to user + repo
- Rule structure: trigger event, conditions (JSON), actions (JSON)
- Enable/disable toggle
- Rules evaluated in priority order (lower number = higher priority)

### FR-5: Actions

| Action Type | GitHub API |
|-------------|------------|
| `add_label` | `POST /repos/{owner}/{repo}/issues/{number}/labels` |
| `post_comment` | `POST /repos/{owner}/{repo}/issues/{number}/comments` |
| `slack_notify` | POST to Slack Incoming Webhook URL |

### FR-6: Dashboard

- Overview: connected repos, rule count, recent events
- Events log: filterable by repo, type, date
- Actions log: success/failure per action
- Rules management UI
- Settings: Slack webhook URL (encrypted storage)

### FR-7: Audit & Observability

- Structured JSON logging (winston/pino)
- Correlation ID per webhook delivery
- Action records include GitHub API response status

---

## 8. Non-Functional Requirements

| Category | Target |
|----------|--------|
| Availability | 99% (Render free tier acceptable for assessment) |
| Webhook response time | < 5s (GitHub expects quick 2xx; heavy work stays bounded) |
| Data retention | Indefinite for assessment; TTL index documented as future option |
| Error handling | Consistent JSON error envelope; no stack traces in production |
| Code quality | ESLint + Prettier; modular files < 300 lines where practical |
| Test coverage | Unit tests for rule engine + webhook verification; integration tests for critical paths |

---

## 9. Deployment Architecture

```
┌─────────────┐     HTTPS      ┌──────────────┐     HTTPS     ┌─────────────┐
│   Browser   │ ──────────────▶│    Vercel    │               │             │
│  (React SPA)│ ◀──────────────│   (Frontend) │               │  MongoDB    │
└──────┬──────┘                └──────────────┘               │   Atlas     │
       │                                                        └──────▲──────┘
       │ HTTPS (API + OAuth)                                           │
       ▼                                                               │
┌──────────────┐         Webhooks          ┌──────────────┐            │
│    Render    │ ◀─────────────────────────│    GitHub    │            │
│  (Backend)   │ ─────────────────────────▶│              │            │
└──────┬───────┘    REST API (actions)     └──────────────┘            │
       │                                                                │
       └────────────────────────────────────────────────────────────────┘
       │
       ▼
┌──────────────┐
│    Slack     │
│  (Webhooks)  │
└──────────────┘
```

### Environment Variables (Overview)

**Backend (Render):**

| Variable | Purpose |
|----------|---------|
| `NODE_ENV` | `production` |
| `PORT` | Server port |
| `MONGODB_URI` | Atlas connection string |
| `GITHUB_CLIENT_ID` | OAuth app client ID |
| `GITHUB_CLIENT_SECRET` | OAuth app secret |
| `GITHUB_CALLBACK_URL` | OAuth redirect URI |
| `SESSION_SECRET` | Cookie signing secret |
| `ENCRYPTION_KEY` | 32-byte hex key for token encryption |
| `FRONTEND_URL` | Vercel URL for CORS + OAuth |
| `WEBHOOK_BASE_URL` | Public backend URL for GitHub webhooks |

**Frontend (Vercel):**

| Variable | Purpose |
|----------|---------|
| `VITE_API_URL` | Render backend base URL |

---

## 10. Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Duplicate webhook processing | Double labels/comments | Unique index on delivery ID; idempotent action checks |
| Token leakage | Account compromise | Encrypt at rest; never expose to client |
| GitHub rate limits | Failed actions | Cache repo metadata; exponential backoff; log 403/429 |
| Render cold starts | Webhook timeouts | Keep-alive ping; respond 202 quickly if async added later |
| Webhook secret mismatch | Rejected events | Store secret at connect time; re-sync on reconnect |
| Slack URL exposure | Channel spam | Encrypt URL; validate on save |

---

## 11. Success Criteria (Assessment Checklist)

- [ ] User can sign in with GitHub OAuth end-to-end
- [ ] User can connect a repo; webhook appears in GitHub settings
- [ ] Opening an issue triggers stored event + rule evaluation
- [ ] Configured label/comment actions execute on GitHub
- [ ] Slack notification delivered when rule includes slack action
- [ ] Duplicate webhook delivery does not re-process
- [ ] Dashboard shows events and actions with filters
- [ ] App deployed publicly with working env configuration
- [ ] No secrets in source control; `.env.example` provided
- [ ] README with setup and deployment instructions

---

## 12. Deliverables

| Deliverable | Location |
|-------------|----------|
| Project Plan | `docs/PROJECT_PLAN.md` |
| Architecture | `docs/ARCHITECTURE.md` |
| Database Schema | `docs/DATABASE_SCHEMA.md` |
| API Documentation | `docs/API_DOCUMENTATION.md` |
| Source Code | `client/`, `server/` |
| Deployment Guide | `README.md` |

---

## 13. Development Roadmap

See [Section 14](#14-development-roadmap) below and detailed phase breakdown in [ARCHITECTURE.md](./ARCHITECTURE.md#development-roadmap).

---

## 14. Development Roadmap

### Phase 0 — Foundation (Day 1)

- Initialize monorepo structure
- Configure ESLint, Prettier, env examples
- Express app skeleton + MongoDB connection
- Vite + React + Tailwind scaffold
- Health check endpoint

### Phase 1 — Authentication (Day 1–2)

- GitHub OAuth flow (authorize, callback, session)
- User model + encrypted token storage
- Auth middleware + protected routes
- Login/logout UI

### Phase 2 — Repository Connection (Day 2–3)

- GitHub service: list repos, create/delete webhooks
- Connected repo model
- Connect/disconnect API + UI
- Webhook endpoint stub with signature verification

### Phase 3 — Webhook Processing (Day 3–4)

- Event ingestion + deduplication
- Event model + persistence
- Payload normalization for issues/PRs/push
- Events dashboard (read-only)

### Phase 4 — Automation Engine (Day 4–5)

- Rule model + CRUD API
- Rule evaluation engine (conditions + actions)
- GitHub action executors (label, comment)
- Action audit logging

### Phase 5 — Slack & Polish (Day 5–6)

- Slack notification service
- Settings UI for Slack webhook URL
- Rules management UI
- Error states, loading states, empty states

### Phase 6 — Security Hardening (Day 6)

- Rate limiting, Helmet, CORS lockdown
- Input validation on all endpoints
- Production error handler
- Security review pass

### Phase 7 — Testing (Day 6–7)

- Unit tests: webhook verification, rule engine, dedup
- Integration tests: OAuth mock, webhook flow
- Manual E2E test script in README

### Phase 8 — Deployment (Day 7)

- MongoDB Atlas cluster + IP allowlist
- Render backend deploy + env vars
- Vercel frontend deploy + env vars
- GitHub OAuth app callback URLs updated
- Smoke test on production URLs

---

## 15. Open Questions (Resolve Before Implementation)

| # | Question | Proposed Default |
|---|----------|------------------|
| 1 | Per-rule vs global Slack URL? | Global per user in Settings; rules reference `slack_notify` action |
| 2 | Async queue (Bull/Redis)? | Sync v1; document Redis queue as Phase 9 upgrade |
| 3 | Soft delete vs hard delete for events? | Soft delete for repos/rules; events are append-only |
| 4 | GitHub App vs OAuth App? | OAuth App (simpler for assessment) |

---

## 16. Document Index

- [ARCHITECTURE.md](./ARCHITECTURE.md) — System design, data flows, folder structure
- [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) — Collections, indexes, relationships
- [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) — REST API reference
