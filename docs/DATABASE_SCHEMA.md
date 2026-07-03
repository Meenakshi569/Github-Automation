# GitHub Automation Bot — Database Schema

## 1. Overview

**Database:** MongoDB Atlas  
**ODM:** Mongoose  
**Design principles:**

- **User-scoped data** — every document (except sessions) references `userId`
- **Append-only events** — webhook events are never updated after insert
- **Encrypted secrets** — tokens and webhook secrets stored as ciphertext strings
- **Idempotency** — unique indexes prevent duplicate webhook processing
- **Query-driven indexes** — indexes match dashboard filter patterns

---

## 2. Entity Relationship Diagram

```mermaid
erDiagram
    User ||--o{ ConnectedRepo : owns
    User ||--o{ AutomationRule : defines
    User ||--o{ WebhookEvent : receives
    ConnectedRepo ||--o{ AutomationRule : scopes
    ConnectedRepo ||--o{ WebhookEvent : generates
    WebhookEvent ||--o{ ActionLog : triggers
    AutomationRule ||--o{ ActionLog : executes

    User {
        ObjectId _id PK
        string githubId UK
        string username
        string email
        string avatarUrl
        string githubAccessToken "encrypted"
        string slackWebhookUrl "encrypted, optional"
        date createdAt
        date updatedAt
    }

    ConnectedRepo {
        ObjectId _id PK
        ObjectId userId FK
        string githubRepoId UK
        string fullName UK
        string owner
        string name
        string webhookId
        string webhookSecret "encrypted"
        boolean isActive
        date connectedAt
        date lastEventAt
    }

    AutomationRule {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId repoId FK
        string name
        boolean enabled
        number priority
        object trigger
        array conditions
        array actions
        date createdAt
        date updatedAt
    }

    WebhookEvent {
        ObjectId _id PK
        string deliveryId UK
        ObjectId userId FK
        ObjectId repoId FK
        string eventType
        string action
        object payload
        string processingStatus
        date receivedAt
    }

    ActionLog {
        ObjectId _id PK
        ObjectId eventId FK
        ObjectId ruleId FK
        ObjectId userId FK
        ObjectId repoId FK
        string actionType
        object actionConfig
        string status
        number httpStatus
        object response
        string errorMessage
        date executedAt
    }
```

---

## 3. Collections

### 3.1 `users`

Stores authenticated GitHub users and their encrypted credentials.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `_id` | ObjectId | auto | Primary key |
| `githubId` | String | yes | GitHub user ID (unique) |
| `username` | String | yes | GitHub login |
| `displayName` | String | no | GitHub name |
| `email` | String | no | GitHub primary email |
| `avatarUrl` | String | no | Profile picture URL |
| `githubAccessToken` | String | yes | AES-256-GCM encrypted OAuth token |
| `slackWebhookUrl` | String | no | AES-256-GCM encrypted Slack URL |
| `createdAt` | Date | auto | First sign-in |
| `updatedAt` | Date | auto | Last token refresh / profile sync |

**Indexes:**

```javascript
{ githubId: 1 }           // unique
{ username: 1 }           // lookup
```

**Notes:**
- Token refreshed on each OAuth login (upsert)
- `slackWebhookUrl` set via Settings API; null until configured
- Never expose `githubAccessToken` or `slackWebhookUrl` in API responses

---

### 3.2 `connected_repos`

Repositories the user has connected with active GitHub webhooks.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `_id` | ObjectId | auto | Primary key |
| `userId` | ObjectId | yes | Ref → `users._id` |
| `githubRepoId` | String | yes | GitHub repository ID |
| `fullName` | String | yes | `owner/repo` format |
| `owner` | String | yes | Repository owner login |
| `name` | String | yes | Repository name |
| `defaultBranch` | String | no | Default branch (from GitHub) |
| `webhookId` | String | yes | GitHub webhook ID (for deletion) |
| `webhookSecret` | String | yes | Encrypted HMAC secret |
| `isActive` | Boolean | yes | `false` when disconnected (soft) |
| `connectedAt` | Date | yes | Connection timestamp |
| `lastEventAt` | Date | no | Last webhook received |
| `createdAt` | Date | auto | |
| `updatedAt` | Date | auto | |

**Indexes:**

```javascript
{ userId: 1, githubRepoId: 1 }    // unique — one connection per user per repo
{ userId: 1, isActive: 1 }        // list active repos for user
{ fullName: 1 }                   // webhook lookup by repo name from payload
{ userId: 1, lastEventAt: -1 }    // dashboard sorting
```

**Notes:**
- On disconnect: set `isActive: false`, delete webhook via GitHub API, disable associated rules
- Webhook lookup on ingest: find by `fullName` + `isActive: true`

---

### 3.3 `automation_rules`

User-defined automation rules scoped to a connected repository.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `_id` | ObjectId | auto | Primary key |
| `userId` | ObjectId | yes | Ref → `users._id` |
| `repoId` | ObjectId | yes | Ref → `connected_repos._id` |
| `name` | String | yes | Human-readable rule name |
| `description` | String | no | Optional description |
| `enabled` | Boolean | yes | Default `true` |
| `priority` | Number | yes | Lower = higher priority (default 100) |
| `trigger` | Object | yes | Event trigger definition |
| `conditions` | Array | yes | Condition objects (AND logic) |
| `actions` | Array | yes | Action objects (sequential execution) |
| `createdAt` | Date | auto | |
| `updatedAt` | Date | auto | |

**Trigger object schema:**

```javascript
{
  event: String,    // "issues" | "pull_request" | "push"
  action: String    // e.g. "opened", "closed", "synchronize", "opened" (PR), null for push
}
```

**Condition object schema:**

```javascript
{
  field: String,     // dot-path into normalized payload, e.g. "issue.title", "pull_request.state"
  operator: String,  // "equals" | "not_equals" | "contains" | "is_empty" | "matches"
  value: Mixed       // comparison value (not required for is_empty)
}
```

**Action object schema:**

```javascript
{
  type: String,      // "add_label" | "post_comment" | "slack_notify"
  label: String,     // for add_label
  comment: String,   // for post_comment (supports {{placeholders}})
  template: String // for slack_notify: "issue_opened" | "pr_opened" | "push" | "custom"
  message: String    // for slack_notify custom template
}
```

**Indexes:**

```javascript
{ userId: 1, repoId: 1, enabled: 1, priority: 1 }  // rule evaluation query
{ userId: 1, createdAt: -1 }                          // list rules for user
{ repoId: 1 }                                         // cascade on repo disconnect
```

---

### 3.4 `webhook_events`

Append-only log of all received GitHub webhook deliveries.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `_id` | ObjectId | auto | Primary key |
| `deliveryId` | String | yes | `X-GitHub-Delivery` header (UUID) |
| `userId` | ObjectId | yes | Ref → `users._id` |
| `repoId` | ObjectId | yes | Ref → `connected_repos._id` |
| `eventType` | String | yes | `X-GitHub-Event` header value |
| `action` | String | no | GitHub payload action field (e.g. `opened`) |
| `sender` | String | no | GitHub username of event sender |
| `payload` | Object | yes | Full webhook JSON body |
| `processingStatus` | String | yes | `pending` \| `processed` \| `failed` \| `duplicate` |
| `processedAt` | Date | no | When rule evaluation completed |
| `errorMessage` | String | no | Top-level processing error if any |
| `receivedAt` | Date | yes | Ingestion timestamp |

**Indexes:**

```javascript
{ deliveryId: 1 }                              // UNIQUE — deduplication
{ userId: 1, receivedAt: -1 }                  // dashboard event list
{ repoId: 1, receivedAt: -1 }                // filter by repo
{ userId: 1, eventType: 1, receivedAt: -1 }   // filter by event type
{ processingStatus: 1, receivedAt: -1 }        // ops monitoring
```

**Deduplication strategy:**

1. Attempt `insertOne` with `deliveryId`
2. On `E11000 duplicate key error`:
   - Return HTTP 200 to GitHub immediately
   - Do NOT re-run rules or actions
3. This is atomic and race-condition safe (two concurrent deliveries with same ID)

**Optional TTL index (future):**

```javascript
{ receivedAt: 1 }, { expireAfterSeconds: 7776000 }  // 90 days
```

Not enabled in v1 — assessment requires full audit trail.

---

### 3.5 `action_logs`

Audit record for every action attempted during rule evaluation.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `_id` | ObjectId | auto | Primary key |
| `eventId` | ObjectId | yes | Ref → `webhook_events._id` |
| `ruleId` | ObjectId | yes | Ref → `automation_rules._id` |
| `userId` | ObjectId | yes | Ref → `users._id` |
| `repoId` | ObjectId | yes | Ref → `connected_repos._id` |
| `actionType` | String | yes | `add_label` \| `post_comment` \| `slack_notify` |
| `actionConfig` | Object | yes | Snapshot of action config at execution time |
| `status` | String | yes | `success` \| `failed` \| `skipped` |
| `httpStatus` | Number | no | HTTP status from GitHub/Slack API |
| `response` | Object | no | Truncated API response body |
| `errorMessage` | String | no | Error details if failed |
| `executedAt` | Date | yes | Execution timestamp |
| `durationMs` | Number | no | Action execution time |

**Indexes:**

```javascript
{ eventId: 1 }                                  // actions for an event
{ userId: 1, executedAt: -1 }                   // dashboard action log
{ ruleId: 1, executedAt: -1 }                   // rule performance
{ userId: 1, status: 1, executedAt: -1 }        // filter failed actions
{ repoId: 1, executedAt: -1 }                 // filter by repo
```

---

### 3.6 `sessions` (connect-mongo managed)

Managed automatically by `connect-mongo`. No custom schema required.

**Indexes:** Created by connect-mongo (`expires` TTL on `expiration`).

---

## 4. Normalized Event Payload (Internal)

Webhook payloads vary by event type. The rule engine normalizes to a common shape before condition evaluation:

```javascript
// issues / pull_request (issue-shaped)
{
  event: "issues" | "pull_request",
  action: "opened" | "closed" | "labeled" | ...,
  repository: { fullName, owner, name },
  sender: { login },
  issue: {
    number: Number,
    title: String,
    body: String,
    state: String,
    labels: [{ name: String }],
    user: { login: String }
  },
  pull_request: {  // only for pull_request events
    number: Number,
    title: String,
    state: String,
    merged: Boolean
  }
}

// push
{
  event: "push",
  action: null,
  repository: { fullName, owner, name },
  sender: { login },
  ref: String,
  commits: [{ message: String, author: { name: String } }]
}
```

Condition `field` paths resolve against this normalized object (e.g., `issue.labels`, `pull_request.merged`).

---

## 5. Data Integrity Rules

| Rule | Enforcement |
|------|-------------|
| User owns repo | `connected_repos.userId` must match session user on all repo operations |
| User owns rule | `automation_rules.userId` must match session user |
| Rule belongs to repo | `automation_rules.repoId` must reference an active connected repo owned by user |
| Event belongs to user | API queries always filter by `userId` from session |
| Cascade on disconnect | Rules for repo set `enabled: false`; no hard delete |
| No orphaned action logs | `eventId`, `ruleId` are required refs |

---

## 6. Sample Documents

### User

```json
{
  "_id": "665a1b2c3d4e5f6789012345",
  "githubId": "12345678",
  "username": "johndoe",
  "displayName": "John Doe",
  "email": "john@example.com",
  "avatarUrl": "https://avatars.githubusercontent.com/u/12345678",
  "githubAccessToken": "enc:IV:TAG:CIPHERTEXT",
  "slackWebhookUrl": "enc:IV:TAG:CIPHERTEXT",
  "createdAt": "2026-06-29T10:00:00.000Z",
  "updatedAt": "2026-06-29T10:00:00.000Z"
}
```

### Connected Repo

```json
{
  "_id": "665a1b2c3d4e5f678901234a",
  "userId": "665a1b2c3d4e5f6789012345",
  "githubRepoId": "987654321",
  "fullName": "johndoe/my-project",
  "owner": "johndoe",
  "name": "my-project",
  "defaultBranch": "main",
  "webhookId": "456789012",
  "webhookSecret": "enc:IV:TAG:CIPHERTEXT",
  "isActive": true,
  "connectedAt": "2026-06-29T11:00:00.000Z",
  "lastEventAt": "2026-06-29T14:30:00.000Z"
}
```

### Automation Rule

```json
{
  "_id": "665a1b2c3d4e5f678901234b",
  "userId": "665a1b2c3d4e5f6789012345",
  "repoId": "665a1b2c3d4e5f678901234a",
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

### Webhook Event

```json
{
  "_id": "665a1b2c3d4e5f678901234c",
  "deliveryId": "72d3162e-cc78-11e9-97df-f5f163009341",
  "userId": "665a1b2c3d4e5f6789012345",
  "repoId": "665a1b2c3d4e5f678901234a",
  "eventType": "issues",
  "action": "opened",
  "sender": "contributor1",
  "payload": { "...": "full GitHub payload" },
  "processingStatus": "processed",
  "processedAt": "2026-06-29T14:30:01.500Z",
  "receivedAt": "2026-06-29T14:30:00.000Z"
}
```

### Action Log

```json
{
  "_id": "665a1b2c3d4e5f678901234d",
  "eventId": "665a1b2c3d4e5f678901234c",
  "ruleId": "665a1b2c3d4e5f678901234b",
  "userId": "665a1b2c3d4e5f6789012345",
  "repoId": "665a1b2c3d4e5f678901234a",
  "actionType": "add_label",
  "actionConfig": { "type": "add_label", "label": "triage" },
  "status": "success",
  "httpStatus": 200,
  "executedAt": "2026-06-29T14:30:01.200Z",
  "durationMs": 450
}
```

---

## 7. Query Patterns

| Dashboard View | Query |
|----------------|-------|
| User's active repos | `{ userId, isActive: true }` sort `lastEventAt` desc |
| Rules for repo | `{ userId, repoId, enabled: true }` sort `priority` asc |
| Recent events | `{ userId }` sort `receivedAt` desc, paginated |
| Events by repo | `{ userId, repoId }` sort `receivedAt` desc |
| Events by type | `{ userId, eventType }` sort `receivedAt` desc |
| Actions for event | `{ eventId }` sort `executedAt` asc |
| Failed actions | `{ userId, status: 'failed' }` sort `executedAt` desc |
| Rules to evaluate | `{ repoId, enabled: true }` sort `priority` asc |
| Webhook dedup | `{ deliveryId }` unique insert |

---

## 8. Migration Strategy

v1 starts fresh with no migrations. Future changes:

- Use `migrate-mongo` for index additions
- Never rename fields without migration script
- Backfill scripts for new encrypted fields

---

## 9. Related Documents

- [ARCHITECTURE.md](./ARCHITECTURE.md)
- [API_DOCUMENTATION.md](./API_DOCUMENTATION.md)
- [PROJECT_PLAN.md](./PROJECT_PLAN.md)
