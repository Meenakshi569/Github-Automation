# GitHub Automation Bot

Monorepo for the GitHub Automation Bot — React frontend and Express backend.

## Project Structure

```
├── client/     React + Vite + Tailwind (frontend)
├── server/     Node + Express + MongoDB (backend)
└── docs/       Architecture and planning documents
```

## Quick Start

### Prerequisites

- Node.js 18+
- MongoDB Atlas cluster (or local MongoDB)

### Backend

```bash
cd server
cp .env.example .env
# Edit .env with your MongoDB URI and secrets
npm install
npm run dev
```

API runs at `http://localhost:5000`. Health check: `GET /api/health`.

### Frontend

```bash
cd client
cp .env.example .env
npm install
npm run dev
```

App runs at `http://localhost:5173`.

## Environment Variables

See `server/.env.example` and `client/.env.example` for required variables.
