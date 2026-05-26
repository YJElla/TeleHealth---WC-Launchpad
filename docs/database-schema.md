# Database Schema

## Schema Principles

- Use UUID primary keys for public-safe identifiers.
- Normalize doctor discovery and scheduling data.
- Keep appointment conflicts enforceable in PostgreSQL.
- Store PHI-heavy text as application-encrypted `bytea`.
- Keep search/filter fields separate from encrypted payloads.
- Use audit logs for security-sensitive actions without storing PHI.

## Core Tables

| Table | Purpose |
| --- | --- |
| `users` | Google-backed login identity, role, account status, verification, soft delete. |
| `auth_refresh_tokens` | Hashed refresh token storage and revocation. |
| `patient_profiles` | Patient display profile plus encrypted personal and medical details. |
| `doctor_profiles` | Doctor public profile, private encrypted details, and availability status. |
| `specializations` | Searchable medical specialties. |
| `doctor_specializations` | Many-to-many doctor-specialization mapping. |
| `symptoms` | Searchable symptom labels for lightweight recommendation support. |
| `symptom_specializations` | Weighted symptom-to-specialization mapping. |
| `doctor_availability_rules` | Weekly recurring doctor availability. |
| `doctor_time_off` | Explicit unavailable date/time ranges. |
| `appointments` | Patient-doctor booking lifecycle. |
| `consultation_sessions` | External video session metadata and encrypted links. |
| `consultation_notes` | Doctor notes for completed consultations. |
| `prescriptions` | Prescription header and lifecycle. |
| `prescription_items` | Encrypted medication payloads. |
| `medical_record_entries` | Patient-visible records tied to appointments or manual entries. |
| `ai_recommendations` | Encrypted symptom prompt plus recommendation result. |
| `notifications` | In-app, email, and push notification queue. |
| `audit_logs` | Safe operational audit trail. |

## Key Relationships

```mermaid
erDiagram
  users ||--o| patient_profiles : owns
  users ||--o| doctor_profiles : owns
  doctor_profiles ||--o{ doctor_specializations : has
  specializations ||--o{ doctor_specializations : categorizes
  symptoms ||--o{ symptom_specializations : maps
  specializations ||--o{ symptom_specializations : matches
  doctor_profiles ||--o{ doctor_availability_rules : publishes
  doctor_profiles ||--o{ doctor_time_off : blocks
  patient_profiles ||--o{ appointments : books
  doctor_profiles ||--o{ appointments : receives
  appointments ||--o| consultation_sessions : opens
  appointments ||--o| consultation_notes : documents
  appointments ||--o{ prescriptions : issues
  prescriptions ||--o{ prescription_items : contains
  patient_profiles ||--o{ medical_record_entries : owns
  users ||--o{ notifications : receives
```

## Appointment Conflict Protection

The migration adds a PostgreSQL exclusion constraint:

```sql
ALTER TABLE appointments
ADD CONSTRAINT appointments_doctor_no_overlap
EXCLUDE USING gist (
  doctor_id WITH =,
  tstzrange(starts_at, ends_at, '[)') WITH &&
)
WHERE (status IN ('requested', 'confirmed', 'in_progress'));
```

This prevents a doctor from being double-booked while allowing cancelled, completed, and no-show appointments to coexist historically.

## Encrypted Payload Pattern

Encrypted payload columns use this shape:

```text
payload_ciphertext bytea
payload_nonce bytea
payload_tag bytea
encryption_key_id text
```

The application encrypts before insert/update and decrypts after authorization checks. PostgreSQL stores ciphertext only for PHI-heavy values.

## Searchable vs Encrypted Data

Searchable data:

- User email.
- User Google subject identifier.
- Doctor display name.
- Doctor bio.
- Doctor specialization.
- Availability windows.
- Appointment date/time and status.

Encrypted data:

- Patient contact details.
- Basic medical history.
- Patient appointment concern.
- Consultation notes.
- Prescription details.
- Medical record contents.
- AI prompt and rationale.
- Meeting URLs.

This balances MVP usability with healthcare privacy.

## Migration Files

- `apps/api/src/infrastructure/database/migrations/001_initial_schema.sql`
- `apps/api/src/infrastructure/database/seeds/001_specializations.sql`
