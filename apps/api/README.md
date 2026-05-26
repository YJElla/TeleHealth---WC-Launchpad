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

This pass establishes the backend contract, PostgreSQL schema, Google-backed auth, and first MVP endpoints. Implemented API surfaces include:

- `POST /auth/google` with a Google OAuth ID token
- `POST /auth/refresh` and `POST /auth/logout`
- `GET /me`
- `GET /specializations`
- `GET /doctors`
- `PUT /doctors/me`
- `PUT /doctors/me/availability`
- `GET /doctors/:doctorId/availability`
- `GET /appointments`
- `POST /appointments`

## Local Commands

```bash
npm install
docker compose up -d postgres
npm run db:migrate
npm run db:seed
npm run api:dev
```

Set `GOOGLE_OAUTH_CLIENT_ID` in `.env` to the web client ID from Google Cloud OAuth before using `/auth/google`.
