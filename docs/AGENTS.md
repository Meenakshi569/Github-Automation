# AGENTS.md

# GitHub Automation Bot

## Project Overview

Build a production-ready GitHub Automation Bot that allows authenticated GitHub users to connect repositories, receive GitHub webhook events, automatically perform configured actions, notify Slack, and display all activities in a secure dashboard.

The application must be production-ready, modular, secure, and maintainable.

---

# Tech Stack

## Frontend

* React (Vite)
* React Router DOM
* Tailwind CSS
* Axios

## Backend

* Node.js
* Express.js

## Database

* MongoDB Atlas
* Mongoose

## Authentication

* GitHub OAuth using Passport.js

## External Services

* GitHub REST API
* GitHub Webhooks
* Slack Incoming Webhook

## Deployment

Frontend → Vercel

Backend → Render

Database → MongoDB Atlas

---

# Architecture

Use MVC architecture.

```
server/

config/

controllers/

middleware/

models/

routes/

services/

utils/

validators/

client/

components/

pages/

hooks/

services/

context/

layouts/
```

Business logic belongs inside **services**, not controllers.

Controllers should remain thin.

---

# Coding Standards

* Use async/await everywhere.
* Never use nested callbacks.
* Never duplicate logic.
* Write reusable code.
* Keep functions small.
* Prefer composition over duplication.
* Use ES Modules consistently.
* Use descriptive variable names.
* Follow consistent formatting.

---

# Frontend Rules

* Functional Components only.
* React Hooks only.
* No class components.
* Keep components reusable.
* Separate UI from API calls.
* Store API requests inside services/.
* Show loading state.
* Show error state.
* Responsive UI is required.

---

# Backend Rules

Use layered architecture.

Route

↓

Controller

↓

Service

↓

Database/API

Never call GitHub API directly inside controllers.

Never write business logic inside routes.

---

# Database Rules

Collections

* Users
* ConnectedRepositories
* WebhookEvents
* AutomationRules
* BotLogs

Use timestamps on every schema.

Create indexes where appropriate.

Never store unnecessary data.

---

# Security Rules

Always verify GitHub webhook signatures.

Never trust client input.

Validate every request.

Use Helmet.

Use CORS.

Use express-rate-limit.

Use environment variables only.

Never expose secrets.

Never commit .env.

Never log tokens.

Sanitize user input.

Prevent replay attacks.

Prevent duplicate webhook processing.

---

# Error Handling

Use centralized error middleware.

Every API should return

```
{
  success: true,
  data
}
```

or

```
{
  success: false,
  message
}
```

Never expose stack traces in production.

---

# GitHub Integration

Support

* Issues
* Pull Requests

Future-ready for

* Push Events

Bot Actions

* Add Label
* Comment
* Future GitHub Actions

Avoid duplicate GitHub actions.

Handle GitHub API rate limits gracefully.

---

# Slack Integration

Send formatted notifications.

Include

* Repository
* Event
* User
* Link
* Timestamp

Retry once if Slack fails.

Log failures.

---

# Dashboard Requirements

Authenticated users only.

Dashboard should display

* Connected repositories
* Webhook events
* Bot actions
* Slack notifications
* Rules
* Status
* Errors

Newest events first.

Support pagination.

---

# Automation Rules

Each rule contains

* Keyword
* Label
* Slack Notification
* Enabled

Future support

* Author
* Labels
* Priority
* AI Summary

Rules should be evaluated in order.

Disabled rules must be ignored.

---

# Logging

Every important action must be logged.

Examples

* OAuth Login
* Repository Connected
* Webhook Received
* Rule Matched
* Label Added
* Slack Sent
* GitHub Error
* Retry
* Failure

---

# Deployment

Frontend

* Vercel

Backend

* Render

Environment variables must be configurable.

Do not hardcode URLs.

---

# AI Development Rules

When generating code:

* Never rewrite unrelated files.
* Explain proposed changes before applying them.
* Preserve existing architecture.
* Generate production-quality code.
* Avoid placeholder implementations.
* Add robust error handling.
* Write clean and readable code.
* Do not remove existing features unless requested.
* Do not rename files without explanation.
* Keep commits focused on one feature.

---

# Code Review Checklist

Before considering a task complete, verify:

* Code compiles successfully.
* No TypeScript/ESLint errors (if configured).
* No console errors.
* No unused imports.
* No duplicate logic.
* No security vulnerabilities introduced.
* All API responses are consistent.
* Environment variables documented.
* Feature tested locally.

---

# Commit Convention

Use small feature-based commits.

Examples

```
feat: add github oauth

feat: implement webhook verification

feat: add slack notifications

feat: build dashboard

feat: create automation rules

fix: prevent duplicate webhook events

refactor: move github logic into services
```

---

# Things AI Must Never Do

❌ Hardcode secrets

❌ Commit API keys

❌ Remove existing functionality

❌ Ignore error handling

❌ Skip webhook signature verification

❌ Store GitHub tokens in frontend

❌ Break MVC architecture

❌ Introduce duplicate API routes

❌ Change unrelated files

---

# Goal

Build a secure, production-ready GitHub Automation Bot that is reliable, maintainable, easy to deploy, and demonstrates strong full-stack engineering practices suitable for technical evaluation.
