# GitHub Automation Bot — API Documentation

## 1. Overview

**Base URL (development):** `http://localhost:5000/api`  
**Base URL (production):** `https://<render-service>.onrender.com/api`

**Authentication:** Session cookie (`connect.sid`) set after GitHub OAuth. All protected endpoints require a valid session. Frontend must send requests with `credentials: 'include'` (Axios: `withCredentials: true`).

**Content-Type:** `application/json` (except webhook endpoint which receives `application/json` raw body).

---

## 2. Common Conventions

### 2.1 Response Envelope

**Success:**

```json
{
  "success": true,
  "data": { }
}
```

**Success with pagination:**

```json
{
  "success": true,
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 142,
    "totalPages": 8
  }
}
```

**Error:**

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable description",
    "details": []
  }
}
```

### 2.2 HTTP Status Codes

| Code | Usage |
|------|-------|
| 200 | Success |
| 201 | Resource created |
| 204 | Success, no body (logout) |
| 400 | Validation error |
| 401 | Not authenticated / invalid webhook signature |
| 403 | Forbidden (resource not owned by user) |
| 404 | Resource not found |
| 409 | Conflict (duplicate connection) |
| 429 | Rate limit exceeded |
| 500 | Internal server error |

### 2.3 Error Codes

| Code | Description |
|------|-------------|
| `VALIDATION_ERROR` | Request body/query failed validation |
| `UNAUTHORIZED` | No valid session |
| `FORBIDDEN` | User lacks access to resource |
| `NOT_FOUND` | Resource does not exist |
| `CONFLICT` | Duplicate resource |
| `GITHUB_API_ERROR` | GitHub API call failed |
| `SLACK_API_ERROR` | Slack webhook call failed |
| `WEBHOOK_VERIFICATION_FAILED` | Invalid webhook signature |
| `RATE_LIMITED` | Too many requests |
| `INTERNAL_ERROR` | Unexpected server error |

### 2.4 Pagination Query Parameters

| Param | Type | Default | Max |
|-------|------|---------|-----|
| `page` | integer | 1 | — |
| `limit` | integer | 20 | 100 |

---

## 3. Authentication Endpoints

### 3.1 Initiate GitHub OAuth

Redirects the user to GitHub's authorization page.

```
GET /auth/github
```

**Auth required:** No

**Response:** `302 Redirect` to GitHub OAuth authorize URL

**Side effects:**
- Sets `oauth_state` cookie (CSRF protection)

---

### 3.2 GitHub OAuth Callback

Handles the OAuth callback from GitHub.

```
GET /auth/github/callback?code={code}&state={state}
```

**Auth required:** No

**Query parameters:**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| `code` | string | yes | Authorization code from GitHub |
| `state` | string | yes | Must match `oauth_state` cookie |

**Response:** `302 Redirect` to `{FRONTEND_URL}/dashboard`

**Side effects:**
- Validates state parameter
- Exchanges code for access token
- Upserts user record
- Creates session cookie

**Errors:**
- `401` — Invalid or expired state
- `500` — Token exchange failure

---

### 3.3 Get Current User

Returns the authenticated user's profile.

```
GET /auth/me
```

**Auth required:** Yes

**Response `200`:**

```json
{
  "success": true,
  "data": {
    "id": "665a1b2c3d4e5f6789012345",
    "githubId": "12345678",
    "username": "johndoe",
    "displayName": "John Doe",
    "email": "john@example.com",
    "avatarUrl": "https://avatars.githubusercontent.com/u/12345678",
    "hasSlackConfigured": true,
    "createdAt": "2026-06-29T10:00:00.000Z"
  }
}
```

---

### 3.4 Logout

Destroys the current session.

```
POST /auth/logout
```

**Auth required:** Yes

**Response:** `204 No Content`

---

## 4. Repository Endpoints

### 4.1 List Available GitHub Repositories

Returns repositories the user can access on GitHub (not yet connected).

```
GET /repos/available?page=1&limit=30&search=my-repo
```

**Auth required:** Yes

**Query parameters:**

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| `page` | integer | 1 | Page number |
| `limit` | integer | 30 | Items per page (max 100) |
| `search` | string | — | Filter by repo name |

**Response `200`:**

```json
{
  "success": true,
  "data": [
    {
      "githubRepoId": "987654321",
      "fullName": "johndoe/my-project",
      "owner": "johndoe",
      "name": "my-project",
      "description": "My awesome project",
      "private": false,
      "defaultBranch": "main",
      "isConnected": false
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 30,
    "total": 45,
    "totalPages": 2
  }
}
```

---

### 4.2 List Connected Repositories

```
GET /repos/connected
```

**Auth required:** Yes

**Response `200`:**

```json
{
  "success": true,
  "data": [
    {
      "id": "665a1b2c3d4e5f678901234a",
      "githubRepoId": "987654321",
      "fullName": "johndoe/my-project",
      "owner": "johndoe",
      "name": "my-project",
      "defaultBranch": "main",
      "isActive": true,
      "connectedAt": "2026-06-29T11:00:00.000Z",
      "lastEventAt": "2026-06-29T14:30:00.000Z",
      "ruleCount": 3
    }
  ]
}
```

---

### 4.3 Connect Repository

Connects a repository and registers a GitHub webhook.

```
POST /repos/connect
```

**Auth required:** Yes

**Request body:**

```json
{
  "githubRepoId": "987654321",
  "fullName": "johndoe/my-project"
}
```

**Validation:**
- `githubRepoId` — required, string
- `fullName` — required, string, format `owner/repo`

**Response `201`:**

```json
{
  "success": true,
  "data": {
    "id": "665a1b2c3d4e5f678901234a",
    "fullName": "johndoe/my-project",
    "isActive": true,
    "connectedAt": "2026-06-29T11:00:00.000Z"
  }
}
```

**Errors:**
- `409` — Repository already connected
- `403` — User lacks admin access on repo
- `502` — GitHub webhook creation failed

**Side effects:**
- Creates webhook on GitHub with events: `issues`, `pull_request`, `push`
- Stores encrypted webhook secret

---

### 4.4 Disconnect Repository

```
DELETE /repos/:repoId
```

**Auth required:** Yes

**Path parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `repoId` | ObjectId | Connected repo ID |

**Response `200`:**

```json
{
  "success": true,
  "data": {
    "id": "665a1b2c3d4e5f678901234a",
    "isActive": false,
    "disconnectedAt": "2026-06-29T15:00:00.000Z"
  }
}
```

**Side effects:**
- Deletes webhook from GitHub
- Sets `isActive: false`
- Disables all rules for this repo

---

## 5. Automation Rule Endpoints

### 5.1 List Rules

```
GET /rules?repoId={repoId}&enabled=true
```

**Auth required:** Yes

**Query parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `repoId` | ObjectId | Filter by repository (optional) |
| `enabled` | boolean | Filter by enabled status (optional) |

**Response `200`:**

```json
{
  "success": true,
  "data": [
    {
      "id": "665a1b2c3d4e5f678901234b",
      "repoId": "665a1b2c3d4e5f678901234a",
      "repoFullName": "johndoe/my-project",
      "name": "Auto-triage new issues",
      "description": null,
      "enabled": true,
      "priority": 10,
      "trigger": { "event": "issues", "action": "opened" },
      "conditions": [
        { "field": "issue.labels", "operator": "is_empty" }
      ],
      "actions": [
        { "type": "add_label", "label": "triage" },
        { "type": "slack_notify", "template": "issue_opened" }
      ],
      "createdAt": "2026-06-29T12:00:00.000Z",
      "updatedAt": "2026-06-29T12:00:00.000Z"
    }
  ]
}
```

---

### 5.2 Get Rule

```
GET /rules/:ruleId
```

**Auth required:** Yes

**Response `200`:** Single rule object (same shape as list item)

---

### 5.3 Create Rule

```
POST /rules
```

**Auth required:** Yes

**Request body:**

```json
{
  "repoId": "665a1b2c3d4e5f678901234a",
  "name": "Auto-triage new issues",
  "description": "Adds triage label to unlabeled issues",
  "enabled": true,
  "priority": 10,
  "trigger": {
    "event": "issues",
    "action": "opened"
  },
  "conditions": [
    {
      "field": "issue.labels",
      "operator": "is_empty"
    }
  ],
  "actions": [
    {
      "type": "add_label",
      "label": "triage"
    },
    {
      "type": "slack_notify",
      "template": "issue_opened"
    }
  ]
}
```

**Validation rules:**

| Field | Rules |
|-------|-------|
| `repoId` | Required, valid ObjectId, must be active connected repo owned by user |
| `name` | Required, string, 1–100 chars |
| `priority` | Optional, integer, 1–1000, default 100 |
| `trigger.event` | Required, enum: `issues`, `pull_request`, `push` |
| `trigger.action` | Required for issues/PR, enum varies by event |
| `conditions` | Array, max 10 items |
| `conditions[].operator` | enum: `equals`, `not_equals`, `contains`, `is_empty`, `matches` |
| `actions` | Required, array, 1–5 items |
| `actions[].type` | enum: `add_label`, `post_comment`, `slack_notify` |

**Trigger action enums:**

| Event | Allowed actions |
|-------|-----------------|
| `issues` | `opened`, `closed`, `labeled`, `unlabeled`, `edited`, `reopened` |
| `pull_request` | `opened`, `closed`, `merged`, `synchronize`, `reopened`, `ready_for_review` |
| `push` | `null` or omitted |

**Response `201`:** Created rule object

---

### 5.4 Update Rule

```
PUT /rules/:ruleId
```

**Auth required:** Yes

**Request body:** Same as create (all fields optional except those being updated)

**Response `200`:** Updated rule object

---

### 5.5 Delete Rule

```
DELETE /rules/:ruleId
```

**Auth required:** Yes

**Response `204 No Content`

---

### 5.6 Toggle Rule

```
PATCH /rules/:ruleId/toggle
```

**Auth required:** Yes

**Request body:**

```json
{
  "enabled": false
}
```

**Response `200`:** Updated rule object

---

## 6. Event & Action Log Endpoints

### 6.1 List Webhook Events

```
GET /events?page=1&limit=20&repoId={repoId}&eventType=issues&status=processed
```

**Auth required:** Yes

**Query parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `page` | integer | Page number |
| `limit` | integer | Items per page |
| `repoId` | ObjectId | Filter by repository |
| `eventType` | string | Filter: `issues`, `pull_request`, `push` |
| `status` | string | Filter: `pending`, `processed`, `failed`, `duplicate` |
| `from` | ISO date | Start date filter |
| `to` | ISO date | End date filter |

**Response `200`:**

```json
{
  "success": true,
  "data": [
    {
      "id": "665a1b2c3d4e5f678901234c",
      "deliveryId": "72d3162e-cc78-11e9-97df-f5f163009341",
      "repoId": "665a1b2c3d4e5f678901234a",
      "repoFullName": "johndoe/my-project",
      "eventType": "issues",
      "action": "opened",
      "sender": "contributor1",
      "processingStatus": "processed",
      "actionCount": 2,
      "receivedAt": "2026-06-29T14:30:00.000Z",
      "processedAt": "2026-06-29T14:30:01.500Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 142,
    "totalPages": 8
  }
}
```

---

### 6.2 Get Event Detail

```
GET /events/:eventId
```

**Auth required:** Yes

**Response `200`:**

```json
{
  "success": true,
  "data": {
    "id": "665a1b2c3d4e5f678901234c",
    "deliveryId": "72d3162e-cc78-11e9-97df-f5f163009341",
    "repoFullName": "johndoe/my-project",
    "eventType": "issues",
    "action": "opened",
    "sender": "contributor1",
    "processingStatus": "processed",
    "payload": { },
    "receivedAt": "2026-06-29T14:30:00.000Z",
    "processedAt": "2026-06-29T14:30:01.500Z",
    "actions": [
      {
        "id": "665a1b2c3d4e5f678901234d",
        "ruleId": "665a1b2c3d4e5f678901234b",
        "ruleName": "Auto-triage new issues",
        "actionType": "add_label",
        "status": "success",
        "httpStatus": 200,
        "executedAt": "2026-06-29T14:30:01.200Z",
        "durationMs": 450
      }
    ]
  }
}
```

---

### 6.3 List Action Logs

```
GET /actions?page=1&limit=20&status=failed&repoId={repoId}
```

**Auth required:** Yes

**Query parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `page` | integer | Page number |
| `limit` | integer | Items per page |
| `repoId` | ObjectId | Filter by repository |
| `status` | string | Filter: `success`, `failed`, `skipped` |
| `actionType` | string | Filter: `add_label`, `post_comment`, `slack_notify` |
| `from` | ISO date | Start date |
| `to` | ISO date | End date |

**Response `200`:**

```json
{
  "success": true,
  "data": [
    {
      "id": "665a1b2c3d4e5f678901234d",
      "eventId": "665a1b2c3d4e5f678901234c",
      "ruleId": "665a1b2c3d4e5f678901234b",
      "ruleName": "Auto-triage new issues",
      "repoFullName": "johndoe/my-project",
      "actionType": "add_label",
      "actionConfig": { "type": "add_label", "label": "triage" },
      "status": "success",
      "httpStatus": 200,
      "errorMessage": null,
      "executedAt": "2026-06-29T14:30:01.200Z",
      "durationMs": 450
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 89,
    "totalPages": 5
  }
}
```

---

## 7. Dashboard Endpoints

### 7.1 Get Dashboard Stats

```
GET /dashboard/stats
```

**Auth required:** Yes

**Response `200`:**

```json
{
  "success": true,
  "data": {
    "connectedRepos": 3,
    "activeRules": 7,
    "eventsToday": 12,
    "eventsTotal": 142,
    "actionsToday": 18,
    "failedActionsToday": 1,
    "recentEvents": [
      {
        "id": "665a1b2c3d4e5f678901234c",
        "repoFullName": "johndoe/my-project",
        "eventType": "issues",
        "action": "opened",
        "processingStatus": "processed",
        "receivedAt": "2026-06-29T14:30:00.000Z"
      }
    ]
  }
}
```

---

## 8. Settings Endpoints

### 8.1 Get Settings

```
GET /settings
```

**Auth required:** Yes

**Response `200`:**

```json
{
  "success": true,
  "data": {
    "hasSlackConfigured": true,
    "slackWebhookUrlPreview": "https://hooks.slack.com/services/T.../B.../xxx..."
  }
}
```

Note: Full Slack URL is never returned — only a masked preview.

---

### 8.2 Update Slack Webhook URL

```
PUT /settings/slack
```

**Auth required:** Yes

**Request body:**

```json
{
  "webhookUrl": "<SLACK_WEBHOOK_URL>"
}
```

**Validation:**
- Must be valid HTTPS URL
- Must match Slack incoming webhook URL pattern

**Response `200`:**

```json
{
  "success": true,
  "data": {
    "hasSlackConfigured": true,
    "slackWebhookUrlPreview": "<SLACK_WEBHOOK_URL>"
  }
}
```

---

### 8.3 Remove Slack Webhook URL

```
DELETE /settings/slack
```

**Auth required:** Yes

**Response `204 No Content`

---

### 8.4 Test Slack Notification

```
POST /settings/slack/test
```

**Auth required:** Yes

**Response `200`:**

```json
{
  "success": true,
  "data": {
    "message": "Test notification sent successfully"
  }
}
```

**Errors:**
- `400` — Slack webhook not configured
- `502` — Slack API returned error

---

## 9. Webhook Endpoint (GitHub → Backend)

### 9.1 Receive GitHub Webhook

```
POST /webhooks/github
```

**Auth required:** No (verified via HMAC signature)

**Headers (set by GitHub):**

| Header | Description |
|--------|-------------|
| `X-GitHub-Event` | Event type (`issues`, `pull_request`, `push`, etc.) |
| `X-GitHub-Delivery` | Unique delivery UUID |
| `X-Hub-Signature-256` | `sha256=<hmac>` signature |
| `Content-Type` | `application/json` |

**Request body:** Raw GitHub webhook JSON payload

**Processing steps:**
1. Read raw body buffer
2. Lookup connected repo by `repository.full_name` in payload
3. Decrypt repo webhook secret
4. Verify `X-Hub-Signature-256`
5. Insert event with `deliveryId` (dedup via unique index)
6. Evaluate matching automation rules
7. Execute actions and log results
8. Return 200

**Response `200`:**

```json
{
  "success": true,
  "data": {
    "deliveryId": "72d3162e-cc78-11e9-97df-f5f163009341",
    "status": "processed"
  }
}
```

**Response `200` (duplicate):**

```json
{
  "success": true,
  "data": {
    "deliveryId": "72d3162e-cc78-11e9-97df-f5f163009341",
    "status": "duplicate"
  }
}
```

**Errors:**
- `401` — Invalid or missing signature
- `404` — Repository not connected or inactive
- `422` — Unsupported event type (stored but not processed)

**Important:** This endpoint uses raw body parsing (not JSON middleware) to preserve bytes for HMAC verification.

---

## 10. Health Check

### 10.1 Health

```
GET /health
```

**Auth required:** No

**Response `200`:**

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "timestamp": "2026-06-29T14:30:00.000Z",
    "mongodb": "connected"
  }
}
```

---

## 11. Rate Limits

| Route Group | Limit |
|-------------|-------|
| `/auth/*` | 20 requests / 15 min per IP |
| `/webhooks/github` | 100 requests / min per IP |
| All other routes | 100 requests / 15 min per IP (authenticated) |

Exceeded limit returns `429` with `Retry-After` header.

---

## 12. Frontend API Client Mapping

| Frontend Function | Method | Endpoint |
|-------------------|--------|----------|
| `authApi.getMe()` | GET | `/auth/me` |
| `authApi.logout()` | POST | `/auth/logout` |
| `authApi.login()` | GET | `/auth/github` (redirect) |
| `reposApi.getAvailable()` | GET | `/repos/available` |
| `reposApi.getConnected()` | GET | `/repos/connected` |
| `reposApi.connect()` | POST | `/repos/connect` |
| `reposApi.disconnect()` | DELETE | `/repos/:repoId` |
| `rulesApi.list()` | GET | `/rules` |
| `rulesApi.get()` | GET | `/rules/:ruleId` |
| `rulesApi.create()` | POST | `/rules` |
| `rulesApi.update()` | PUT | `/rules/:ruleId` |
| `rulesApi.delete()` | DELETE | `/rules/:ruleId` |
| `rulesApi.toggle()` | PATCH | `/rules/:ruleId/toggle` |
| `eventsApi.list()` | GET | `/events` |
| `eventsApi.get()` | GET | `/events/:eventId` |
| `actionsApi.list()` | GET | `/actions` |
| `dashboardApi.getStats()` | GET | `/dashboard/stats` |
| `settingsApi.get()` | GET | `/settings` |
| `settingsApi.updateSlack()` | PUT | `/settings/slack` |
| `settingsApi.deleteSlack()` | DELETE | `/settings/slack` |
| `settingsApi.testSlack()` | POST | `/settings/slack/test` |

---

## 13. GitHub Webhook Configuration (Reference)

When connecting a repo, the backend creates a webhook with:

| Setting | Value |
|---------|-------|
| URL | `{WEBHOOK_BASE_URL}/api/webhooks/github` |
| Content type | `application/json` |
| Secret | Server-generated, encrypted in DB |
| SSL verification | Enabled |
| Events | `Issues`, `Pull requests`, `Pushes` |
| Active | Yes |

---

## 14. Slack Message Templates

| Template | Trigger Context | Message Format |
|----------|-----------------|----------------|
| `issue_opened` | Issue opened | `:issue: New issue #{number} in {repo}: {title} by {sender}` |
| `pr_opened` | PR opened | `:pull_request: New PR #{number} in {repo}: {title} by {sender}` |
| `push` | Push event | `:arrow_up: Push to {ref} in {repo} by {sender} ({commitCount} commits)` |
| `custom` | Any | User-defined `message` field with `{{placeholders}}` |

**Available placeholders:** `{{repo}}`, `{{sender}}`, `{{title}}`, `{{number}}`, `{{action}}`, `{{ref}}`

---

## 15. Related Documents

- [ARCHITECTURE.md](./ARCHITECTURE.md)
- [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md)
- [PROJECT_PLAN.md](./PROJECT_PLAN.md)
