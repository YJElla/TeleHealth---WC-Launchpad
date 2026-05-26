# Backend Architecture

## Goal

Build a modular telehealth MVP that supports patient registration, doctor onboarding, doctor discovery, AI-assisted recommendations, appointment booking, online consultation sessions, medical records, prescriptions, and notifications.

## Chosen Stack

- Frontend: Next.js
- Backend: Node.js with TypeScript
- API framework: Fastify
- Database: PostgreSQL
- Local infrastructure: Docker Compose
- Password hashing: Argon2id
- Field encryption: application-layer AES-256-GCM envelope encryption

## Clean Architecture Boundaries

```text
interfaces/http -> application/use-cases -> domain
infrastructure -> application/ports -> domain
```

The intended dependency rule is that outer layers can depend on inner layers, but inner layers do not import framework, database, HTTP, or vendor code.

## Backend Modules

### Identity and Access

Responsibilities:

- Sign in patients and doctors with Google OAuth ID tokens.
- Use Google's email ownership and verification instead of local passwords.
- Issue and revoke refresh tokens.
- Enforce role-based access for patient and doctor workflows.

Initial tables:

- `users`
- `auth_refresh_tokens`
- `audit_logs`

### Patient Profiles

Responsibilities:

- Store patient display identity and encrypted profile details.
- Expose patient-owned medical history to the patient.
- Expose relevant records to doctors only for their consultations.

Initial tables:

- `patient_profiles`
- `medical_record_entries`

### Doctor Profiles and Discovery

Responsibilities:

- Store doctor bio, public profile, and specializations.
- Support filtering doctors by specialization.
- Support symptom-to-specialization mappings for recommendations.

Initial tables:

- `doctor_profiles`
- `specializations`
- `doctor_specializations`
- `symptoms`
- `symptom_specializations`

### Scheduling and Appointments

Responsibilities:

- Manage doctor weekly availability.
- Block doctor time off.
- Book, reschedule, cancel, and complete appointments.
- Prevent overlapping active appointments for the same doctor.

Initial tables:

- `doctor_availability_rules`
- `doctor_time_off`
- `appointments`

### Consultation Sessions

Responsibilities:

- Attach an external meeting provider to an appointment.
- Store encrypted join and host URLs.
- Track session lifecycle.

Initial table:

- `consultation_sessions`

### Notes, Prescriptions, and Records

Responsibilities:

- Let doctors create encrypted consultation notes.
- Let doctors issue prescriptions.
- Let patients view appointment history, records, and prescriptions.

Initial tables:

- `consultation_notes`
- `prescriptions`
- `prescription_items`
- `medical_record_entries`

### Notifications

Responsibilities:

- Queue in-app, email, and push notifications.
- Notify users when appointments are booked, rescheduled, cancelled, upcoming, or when prescriptions are ready.

Initial table:

- `notifications`

### AI Recommendations

Responsibilities:

- Store encrypted patient symptom prompts.
- Store recommended specialization and optional doctor.
- Keep rationale encrypted because it can contain health details.

Initial table:

- `ai_recommendations`

## Error Handling Contract

Use application-specific errors at the use-case layer and map them at the HTTP boundary.

Recommended shape:

```json
{
  "error": "AppointmentSlotUnavailable",
  "message": "The selected consultation time is no longer available.",
  "requestId": "req_..."
}
```

Guidelines:

- Never leak stack traces to clients.
- Log request ID, actor ID, action, and safe metadata.
- Do not log PHI, raw passwords, tokens, appointment concerns, notes, prescriptions, or AI prompts.

## Security and Encryption

Healthcare data must be treated as sensitive even in an MVP.

Baseline decisions:

- Sign-in is delegated to Google OAuth. The API accepts verified Google ID tokens and stores the stable Google subject (`google_sub`) with the local user.
- Refresh tokens are stored as hashes only.
- TLS is required in deployed environments.
- PHI-heavy fields are stored as application-encrypted `bytea` columns.
- Encryption uses AES-256-GCM with a per-field nonce and auth tag.
- `encryption_key_id` is stored beside ciphertext to support key rotation.
- Master keys should live in a secret manager or deployment platform secrets, not in Git.
- Audit logs must not include PHI.

Encrypted field examples:

- Patient birthday, weight, height, contact details, medical history.
- Appointment concern or symptom description.
- Consultation notes.
- Prescription instructions and medication payloads.
- Medical record payloads.
- AI prompts and rationale.
- Consultation meeting links and provider IDs.

## Deployment Notes

The project is prepared for containerized deployment:

- PostgreSQL runs locally through Docker Compose.
- API can be containerized in a later pass.
- Frontend can deploy to Vercel or a container platform.
- API can deploy to Fly.io, Render, Railway, AWS, or another container host.

## Next Implementation Order

1. Add migration runner and database connection pool.
2. Implement encryption service and tests.
3. Implement Google sign-in and session refresh.
4. Implement doctor profile and search queries.
5. Implement availability and appointment booking.
6. Implement consultation sessions.
7. Implement notes, prescriptions, records, and notifications.
8. Add frontend flows against stable API contracts.
