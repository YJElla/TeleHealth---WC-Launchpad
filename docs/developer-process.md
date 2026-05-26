# Developer Process

## Working Agreement

- Keep the code modular and organized by clean architecture boundaries.
- Write small use cases with explicit input/output DTOs.
- Validate all external inputs at the HTTP boundary.
- Keep database writes inside application use cases.
- Add tests for domain rules, use cases, encryption, and appointment booking.
- Never commit `.env` or real secrets.

## Branching

Recommended branch naming:

```text
codex/<short-feature-name>
```

Examples:

- `codex/backend-schema`
- `codex/auth-module`
- `codex/appointment-booking`

## Commit Style

Use concise, scoped commits:

```text
feat(api): add initial database schema
feat(api): add auth registration use case
test(api): cover appointment conflict handling
docs: document deployment steps
```

## Pull Request Checklist

- Code follows the clean architecture dependency rule.
- New behavior has tests or a documented reason tests were deferred.
- Errors are mapped to safe client responses.
- Logs and audit metadata do not contain PHI.
- Migration has been tested against local PostgreSQL.
- `.env.example` is updated when config changes.
- Documentation is updated for schema or architecture changes.

## Local Setup

```bash
npm install
cp .env.example .env
docker compose up -d postgres
npm run db:migrate
npm run db:seed
npm run api:dev
```

## Testing Strategy

Recommended test layers:

- Unit tests for domain value objects and business rules.
- Use-case tests with mocked ports.
- Repository tests against PostgreSQL for migrations and constraints.
- HTTP integration tests for validation and error mapping.
- A small end-to-end happy path for registration, booking, and consultation completion.

## Logging and Audit Safety

Allowed in logs:

- Request ID.
- Actor user ID.
- Resource ID.
- Operation name.
- Timing and status.
- Hashed IP address.

Not allowed in logs:

- Raw passwords or tokens.
- Patient concerns.
- Medical history.
- Consultation notes.
- Prescription details.
- AI prompts.
- Meeting URLs.

## Definition of Done for Backend Features

- Use case is implemented behind an application boundary.
- Route validates input and maps errors safely.
- Persistence is handled through infrastructure adapters.
- PHI is encrypted before persistence.
- Audit log is emitted for sensitive actions.
- Tests cover success and meaningful failure paths.
- Docs mention any new table, endpoint, or security decision.
