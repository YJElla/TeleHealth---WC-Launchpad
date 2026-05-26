# TeleHealth WC Launchpad

This repository is structured as a TypeScript monorepo for the WC Launchpad 2026 telehealth MVP.

## Stack

- Frontend: Next.js
- Backend: Node.js + TypeScript
- Database: PostgreSQL
- Local infrastructure: Docker Compose

## Workspace Layout

```text
apps/
  api/    Node.js backend using clean architecture boundaries
  web/    Next.js frontend workspace
docs/     Architecture, schema, security, and development notes
infra/    Local infrastructure assets
```

## First Backend Deliverable

The initial backend work focuses on the PostgreSQL schema, clean module boundaries, and security posture for healthcare data. See:

- `docs/backend-architecture.md`
- `docs/database-schema.md`
- `docs/developer-process.md`

## Local Database

```bash
docker compose up -d postgres
npm run db:migrate
npm run db:seed
```
