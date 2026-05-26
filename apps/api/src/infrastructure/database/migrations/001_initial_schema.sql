BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TYPE user_role AS ENUM ('patient', 'doctor', 'admin');
CREATE TYPE user_status AS ENUM ('pending_verification', 'active', 'disabled');
CREATE TYPE auth_provider AS ENUM ('google');
CREATE TYPE appointment_status AS ENUM ('requested', 'confirmed', 'cancelled', 'in_progress', 'completed', 'no_show');
CREATE TYPE consultation_session_status AS ENUM ('not_started', 'waiting_room', 'in_progress', 'ended');
CREATE TYPE recommendation_status AS ENUM ('generated', 'accepted', 'dismissed');
CREATE TYPE notification_channel AS ENUM ('in_app', 'email', 'push');
CREATE TYPE notification_type AS ENUM (
  'appointment_booked',
  'appointment_rescheduled',
  'appointment_cancelled',
  'appointment_upcoming',
  'prescription_ready',
  'system'
);
CREATE TYPE prescription_status AS ENUM ('draft', 'issued', 'voided');

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email citext NOT NULL UNIQUE,
  google_sub text UNIQUE,
  auth_provider auth_provider NOT NULL DEFAULT 'google',
  password_hash text,
  role user_role NOT NULL,
  status user_status NOT NULL DEFAULT 'active',
  email_verified_at timestamptz,
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  CONSTRAINT users_email_has_at CHECK (position('@' in email::text) > 1)
);

CREATE TRIGGER users_set_updated_at
BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE auth_refresh_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX auth_refresh_tokens_user_id_idx ON auth_refresh_tokens(user_id);

CREATE TABLE patient_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  profile_photo_url text,
  timezone text NOT NULL DEFAULT 'Asia/Manila',
  encrypted_profile bytea,
  encrypted_profile_nonce bytea,
  encrypted_profile_tag bytea,
  encryption_key_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN patient_profiles.encrypted_profile IS
  'Application-encrypted JSON containing birthday, weight, height, contact details, and basic medical history.';

CREATE TRIGGER patient_profiles_set_updated_at
BEFORE UPDATE ON patient_profiles
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE specializations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE symptoms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE symptom_specializations (
  symptom_id uuid NOT NULL REFERENCES symptoms(id) ON DELETE CASCADE,
  specialization_id uuid NOT NULL REFERENCES specializations(id) ON DELETE CASCADE,
  weight numeric(4, 3) NOT NULL DEFAULT 1.000,
  PRIMARY KEY (symptom_id, specialization_id),
  CONSTRAINT symptom_specializations_weight_range CHECK (weight > 0 AND weight <= 1)
);

CREATE TABLE doctor_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  bio text,
  profile_photo_url text,
  license_number_hash text,
  years_experience integer NOT NULL DEFAULT 0,
  consultation_fee_cents integer NOT NULL DEFAULT 0,
  timezone text NOT NULL DEFAULT 'Asia/Manila',
  is_accepting_patients boolean NOT NULL DEFAULT true,
  encrypted_private_profile bytea,
  encrypted_private_profile_nonce bytea,
  encrypted_private_profile_tag bytea,
  encryption_key_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT doctor_profiles_years_experience_non_negative CHECK (years_experience >= 0),
  CONSTRAINT doctor_profiles_fee_non_negative CHECK (consultation_fee_cents >= 0)
);

COMMENT ON COLUMN doctor_profiles.encrypted_private_profile IS
  'Application-encrypted JSON for private doctor profile details not needed for search.';

CREATE TRIGGER doctor_profiles_set_updated_at
BEFORE UPDATE ON doctor_profiles
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE doctor_specializations (
  doctor_id uuid NOT NULL REFERENCES doctor_profiles(id) ON DELETE CASCADE,
  specialization_id uuid NOT NULL REFERENCES specializations(id) ON DELETE RESTRICT,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (doctor_id, specialization_id)
);

CREATE INDEX doctor_specializations_specialization_id_idx
ON doctor_specializations(specialization_id);

CREATE TABLE doctor_availability_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL REFERENCES doctor_profiles(id) ON DELETE CASCADE,
  weekday smallint NOT NULL,
  starts_at time NOT NULL,
  ends_at time NOT NULL,
  slot_minutes integer NOT NULL DEFAULT 30,
  timezone text NOT NULL DEFAULT 'Asia/Manila',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT doctor_availability_rules_weekday_range CHECK (weekday BETWEEN 0 AND 6),
  CONSTRAINT doctor_availability_rules_time_order CHECK (ends_at > starts_at),
  CONSTRAINT doctor_availability_rules_slot_range CHECK (slot_minutes BETWEEN 15 AND 120)
);

CREATE INDEX doctor_availability_rules_doctor_id_idx
ON doctor_availability_rules(doctor_id);

CREATE TRIGGER doctor_availability_rules_set_updated_at
BEFORE UPDATE ON doctor_availability_rules
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE doctor_time_off (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL REFERENCES doctor_profiles(id) ON DELETE CASCADE,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT doctor_time_off_time_order CHECK (ends_at > starts_at)
);

CREATE INDEX doctor_time_off_doctor_range_idx
ON doctor_time_off USING gist (doctor_id, tstzrange(starts_at, ends_at, '[)'));

CREATE TABLE appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES patient_profiles(id) ON DELETE RESTRICT,
  doctor_id uuid NOT NULL REFERENCES doctor_profiles(id) ON DELETE RESTRICT,
  status appointment_status NOT NULL DEFAULT 'requested',
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  patient_concern_ciphertext bytea,
  patient_concern_nonce bytea,
  patient_concern_tag bytea,
  encryption_key_id text,
  cancellation_reason text,
  rescheduled_from_appointment_id uuid REFERENCES appointments(id) ON DELETE SET NULL,
  created_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT appointments_time_order CHECK (ends_at > starts_at)
);

CREATE INDEX appointments_patient_id_starts_at_idx
ON appointments(patient_id, starts_at DESC);

CREATE INDEX appointments_doctor_id_starts_at_idx
ON appointments(doctor_id, starts_at DESC);

ALTER TABLE appointments
ADD CONSTRAINT appointments_doctor_no_overlap
EXCLUDE USING gist (
  doctor_id WITH =,
  tstzrange(starts_at, ends_at, '[)') WITH &&
)
WHERE (status IN ('requested', 'confirmed', 'in_progress'));

CREATE TRIGGER appointments_set_updated_at
BEFORE UPDATE ON appointments
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE consultation_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id uuid NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'external',
  status consultation_session_status NOT NULL DEFAULT 'not_started',
  meeting_id_ciphertext bytea,
  join_url_ciphertext bytea,
  host_url_ciphertext bytea,
  encryption_nonce bytea,
  encryption_tag bytea,
  encryption_key_id text,
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE consultation_sessions IS
  'Stores metadata for external video providers. Meeting URLs and provider IDs should be encrypted.';

CREATE TRIGGER consultation_sessions_set_updated_at
BEFORE UPDATE ON consultation_sessions
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE consultation_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id uuid NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
  doctor_id uuid NOT NULL REFERENCES doctor_profiles(id) ON DELETE RESTRICT,
  patient_id uuid NOT NULL REFERENCES patient_profiles(id) ON DELETE RESTRICT,
  encrypted_notes bytea NOT NULL,
  encrypted_notes_nonce bytea NOT NULL,
  encrypted_notes_tag bytea NOT NULL,
  encryption_key_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX consultation_notes_patient_id_created_at_idx
ON consultation_notes(patient_id, created_at DESC);

CREATE TRIGGER consultation_notes_set_updated_at
BEFORE UPDATE ON consultation_notes
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE prescriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id uuid NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  doctor_id uuid NOT NULL REFERENCES doctor_profiles(id) ON DELETE RESTRICT,
  patient_id uuid NOT NULL REFERENCES patient_profiles(id) ON DELETE RESTRICT,
  status prescription_status NOT NULL DEFAULT 'draft',
  encrypted_instructions bytea,
  encrypted_instructions_nonce bytea,
  encrypted_instructions_tag bytea,
  encryption_key_id text,
  issued_at timestamptz,
  voided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX prescriptions_patient_id_created_at_idx
ON prescriptions(patient_id, created_at DESC);

CREATE TRIGGER prescriptions_set_updated_at
BEFORE UPDATE ON prescriptions
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE prescription_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prescription_id uuid NOT NULL REFERENCES prescriptions(id) ON DELETE CASCADE,
  encrypted_medication_payload bytea NOT NULL,
  encrypted_medication_nonce bytea NOT NULL,
  encrypted_medication_tag bytea NOT NULL,
  encryption_key_id text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX prescription_items_prescription_id_idx
ON prescription_items(prescription_id, sort_order);

CREATE TABLE medical_record_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES patient_profiles(id) ON DELETE CASCADE,
  appointment_id uuid REFERENCES appointments(id) ON DELETE SET NULL,
  record_type text NOT NULL,
  title text NOT NULL,
  encrypted_record_payload bytea NOT NULL,
  encrypted_record_nonce bytea NOT NULL,
  encrypted_record_tag bytea NOT NULL,
  encryption_key_id text NOT NULL,
  created_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX medical_record_entries_patient_id_created_at_idx
ON medical_record_entries(patient_id, created_at DESC);

CREATE TABLE ai_recommendations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid REFERENCES patient_profiles(id) ON DELETE SET NULL,
  status recommendation_status NOT NULL DEFAULT 'generated',
  prompt_ciphertext bytea NOT NULL,
  prompt_nonce bytea NOT NULL,
  prompt_tag bytea NOT NULL,
  recommended_specialization_id uuid REFERENCES specializations(id) ON DELETE SET NULL,
  recommended_doctor_id uuid REFERENCES doctor_profiles(id) ON DELETE SET NULL,
  score numeric(5, 4),
  rationale_ciphertext bytea,
  rationale_nonce bytea,
  rationale_tag bytea,
  model_name text,
  encryption_key_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ai_recommendations_score_range CHECK (score IS NULL OR (score >= 0 AND score <= 1))
);

CREATE INDEX ai_recommendations_patient_id_created_at_idx
ON ai_recommendations(patient_id, created_at DESC);

CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  appointment_id uuid REFERENCES appointments(id) ON DELETE CASCADE,
  type notification_type NOT NULL,
  channel notification_channel NOT NULL DEFAULT 'in_app',
  title text NOT NULL,
  encrypted_body bytea,
  encrypted_body_nonce bytea,
  encrypted_body_tag bytea,
  encryption_key_id text,
  scheduled_for timestamptz,
  sent_at timestamptz,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX notifications_recipient_unread_idx
ON notifications(recipient_user_id, created_at DESC)
WHERE read_at IS NULL;

CREATE TABLE audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id uuid,
  request_id text,
  ip_hash text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE audit_logs IS
  'Do not store PHI in metadata. Use identifiers, event names, and hashes only.';

CREATE INDEX audit_logs_resource_idx
ON audit_logs(resource_type, resource_id, created_at DESC);

CREATE INDEX audit_logs_actor_idx
ON audit_logs(actor_user_id, created_at DESC);

COMMIT;
