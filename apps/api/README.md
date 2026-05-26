# Telehealth API

Node.js backend workspace for the telehealth MVP.

## Architecture Style

The backend follows clean architecture boundaries:

```text
src/
  domain/          Business entities, value objects, domain events
  application/     Use cases, ports, DTOs, transaction orchestration
  infrastructure/  PostgreSQL, encryption, email/push/video providers
  interfaces/      HTTP routes, request validation, presenters
  shared/          Config, errors, logging, cross-cutting helpers
```

Dependencies should point inward:

- `domain` depends on nothing app-specific.
- `application` depends on `domain` and defines ports.
- `infrastructure` implements ports.
- `interfaces` adapts HTTP requests into application use cases.

## Current State

This first pass establishes the backend contract and PostgreSQL schema. The next backend pass should add:

- database migration runner
- Postgres connection pool
- field encryption service
- auth module
- appointment booking use cases
- doctor discovery query endpoints

## Local Commands

```bash
npm install
docker compose up -d postgres
npm run db:migrate
npm run db:seed
npm run api:dev
```
