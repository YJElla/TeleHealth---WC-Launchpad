BEGIN;

INSERT INTO users (id, email, google_sub, role, status, email_verified_at)
VALUES
  ('88888888-8888-4888-8888-888888888881', 'yanniella552@gmail.com', NULL, 'patient', 'active', now()),
  ('99999999-9999-4999-8999-999999999991', 'ycella@up.edu.ph', NULL, 'doctor', 'active', now()),
  ('11111111-1111-4111-8111-111111111111', 'maria.patient@example.com', 'demo-google-sub-maria-patient', 'patient', 'active', now()),
  ('22222222-2222-4222-8222-222222222222', 'juan.patient@example.com', 'demo-google-sub-juan-patient', 'patient', 'active', now()),
  ('33333333-3333-4333-8333-333333333333', 'ana.patient@example.com', 'demo-google-sub-ana-patient', 'patient', 'active', now()),
  ('44444444-4444-4444-8444-444444444444', 'elena.santos@example.com', 'demo-google-sub-dr-elena-santos', 'doctor', 'active', now()),
  ('55555555-5555-4555-8555-555555555555', 'marco.reyes@example.com', 'demo-google-sub-dr-marco-reyes', 'doctor', 'active', now()),
  ('66666666-6666-4666-8666-666666666666', 'liza.cruz@example.com', 'demo-google-sub-dr-liza-cruz', 'doctor', 'active', now()),
  ('77777777-7777-4777-8777-777777777777', 'admin@example.com', 'demo-google-sub-admin', 'admin', 'active', now())
ON CONFLICT (email) DO UPDATE
SET google_sub = COALESCE(users.google_sub, EXCLUDED.google_sub),
    role = EXCLUDED.role,
    status = 'active',
    email_verified_at = COALESCE(users.email_verified_at, now());

INSERT INTO patient_profiles (id, user_id, display_name, profile_photo_url, timezone)
VALUES
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa8', '88888888-8888-4888-8888-888888888881', 'Yanni Ella', NULL, 'Asia/Manila'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', '11111111-1111-4111-8111-111111111111', 'Maria Dela Cruz', 'https://images.unsplash.com/photo-1494790108377-be9c29b29330', 'Asia/Manila'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', '22222222-2222-4222-8222-222222222222', 'Juan Garcia', 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e', 'Asia/Manila'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3', '33333333-3333-4333-8333-333333333333', 'Ana Lim', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb', 'Asia/Manila')
ON CONFLICT (user_id) DO UPDATE
SET display_name = EXCLUDED.display_name,
    profile_photo_url = EXCLUDED.profile_photo_url,
    timezone = EXCLUDED.timezone;

INSERT INTO doctor_profiles (
  id,
  user_id,
  display_name,
  bio,
  profile_photo_url,
  license_number_hash,
  years_experience,
  consultation_fee_cents,
  timezone,
  is_accepting_patients
)
VALUES
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb9',
    '99999999-9999-4999-8999-999999999991',
    'Dr. Y Cella',
    'UP physician providing warm virtual primary care and practical follow-up guidance.',
    NULL,
    'demo-license-hash-ycella-up',
    6,
    120000,
    'Asia/Manila',
    true
  ),
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
    '44444444-4444-4444-8444-444444444444',
    'Dr. Elena Santos',
    'Board-certified family physician focused on primary care, fever, cough, and preventive health.',
    'https://images.unsplash.com/photo-1559839734-2b71ea197ec2',
    'demo-license-hash-elena-santos',
    12,
    150000,
    'Asia/Manila',
    true
  ),
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
    '55555555-5555-4555-8555-555555555555',
    'Dr. Marco Reyes',
    'Cardiologist managing chest pain, hypertension, and heart-health follow-up consultations.',
    'https://images.unsplash.com/photo-1622253692010-333f2da6031d',
    'demo-license-hash-marco-reyes',
    15,
    250000,
    'Asia/Manila',
    true
  ),
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3',
    '66666666-6666-4666-8666-666666666666',
    'Dr. Liza Cruz',
    'Dermatologist supporting acne, rashes, allergy-related skin concerns, and follow-up skin care.',
    'https://images.unsplash.com/photo-1594824476967-48c8b964273f',
    'demo-license-hash-liza-cruz',
    9,
    180000,
    'Asia/Manila',
    true
  )
ON CONFLICT (user_id) DO UPDATE
SET display_name = EXCLUDED.display_name,
    bio = EXCLUDED.bio,
    profile_photo_url = EXCLUDED.profile_photo_url,
    license_number_hash = EXCLUDED.license_number_hash,
    years_experience = EXCLUDED.years_experience,
    consultation_fee_cents = EXCLUDED.consultation_fee_cents,
    timezone = EXCLUDED.timezone,
    is_accepting_patients = EXCLUDED.is_accepting_patients;

INSERT INTO doctor_specializations (doctor_id, specialization_id, is_primary)
SELECT doctor.id, specialization.id, mapping.is_primary
FROM (
  VALUES
    ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1'::uuid, 'general-medicine', true),
    ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1'::uuid, 'pediatrics', false),
    ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2'::uuid, 'cardiology', true),
    ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3'::uuid, 'dermatology', true),
    ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb9'::uuid, 'general-medicine', true)
) AS mapping(doctor_id, specialization_slug, is_primary)
JOIN doctor_profiles doctor ON doctor.id = mapping.doctor_id
JOIN specializations specialization ON specialization.slug = mapping.specialization_slug
ON CONFLICT (doctor_id, specialization_id) DO UPDATE
SET is_primary = EXCLUDED.is_primary;

INSERT INTO doctor_availability_rules (
  id,
  doctor_id,
  weekday,
  starts_at,
  ends_at,
  slot_minutes,
  timezone,
  is_active
)
VALUES
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc9', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb9', 2, '09:00', '12:00', 30, 'Asia/Manila', true),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccc10', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb9', 4, '14:00', '17:00', 30, 'Asia/Manila', true),
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', 1, '09:00', '12:00', 30, 'Asia/Manila', true),
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc2', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', 3, '13:00', '17:00', 30, 'Asia/Manila', true),
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc3', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 2, '10:00', '15:00', 30, 'Asia/Manila', true),
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc4', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 4, '09:00', '12:00', 30, 'Asia/Manila', true),
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc5', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3', 1, '14:00', '18:00', 30, 'Asia/Manila', true),
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc6', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3', 5, '09:00', '13:00', 30, 'Asia/Manila', true)
ON CONFLICT (id) DO UPDATE
SET weekday = EXCLUDED.weekday,
    starts_at = EXCLUDED.starts_at,
    ends_at = EXCLUDED.ends_at,
    slot_minutes = EXCLUDED.slot_minutes,
    timezone = EXCLUDED.timezone,
    is_active = EXCLUDED.is_active;

INSERT INTO appointments (
  id,
  patient_id,
  doctor_id,
  status,
  starts_at,
  ends_at,
  cancellation_reason,
  created_by_user_id
)
VALUES
  (
    'dddddddd-dddd-4ddd-8ddd-ddddddddddd1',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
    'confirmed',
    '2026-05-28 01:00:00+00',
    '2026-05-28 01:30:00+00',
    NULL,
    '11111111-1111-4111-8111-111111111111'
  ),
  (
    'dddddddd-dddd-4ddd-8ddd-ddddddddddd2',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
    'requested',
    '2026-05-29 02:00:00+00',
    '2026-05-29 02:30:00+00',
    NULL,
    '22222222-2222-4222-8222-222222222222'
  ),
  (
    'dddddddd-dddd-4ddd-8ddd-ddddddddddd3',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3',
    'completed',
    '2026-05-20 06:00:00+00',
    '2026-05-20 06:30:00+00',
    NULL,
    '33333333-3333-4333-8333-333333333333'
  ),
  (
    'dddddddd-dddd-4ddd-8ddd-ddddddddddd4',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3',
    'cancelled',
    '2026-05-22 07:00:00+00',
    '2026-05-22 07:30:00+00',
    'Patient rescheduled for a later date.',
    '11111111-1111-4111-8111-111111111111'
  )
ON CONFLICT (id) DO UPDATE
SET patient_id = EXCLUDED.patient_id,
    doctor_id = EXCLUDED.doctor_id,
    status = EXCLUDED.status,
    starts_at = EXCLUDED.starts_at,
    ends_at = EXCLUDED.ends_at,
    cancellation_reason = EXCLUDED.cancellation_reason,
    created_by_user_id = EXCLUDED.created_by_user_id;

INSERT INTO consultation_sessions (appointment_id, provider, status)
VALUES
  ('dddddddd-dddd-4ddd-8ddd-ddddddddddd1', 'external', 'waiting_room'),
  ('dddddddd-dddd-4ddd-8ddd-ddddddddddd3', 'external', 'ended')
ON CONFLICT (appointment_id) DO UPDATE
SET provider = EXCLUDED.provider,
    status = EXCLUDED.status;

INSERT INTO notifications (id, recipient_user_id, appointment_id, type, channel, title)
VALUES
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1', '44444444-4444-4444-8444-444444444444', 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1', 'appointment_booked', 'in_app', 'New appointment booked'),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2', '55555555-5555-4555-8555-555555555555', 'dddddddd-dddd-4ddd-8ddd-ddddddddddd2', 'appointment_booked', 'in_app', 'New appointment requested'),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee3', '11111111-1111-4111-8111-111111111111', 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1', 'appointment_upcoming', 'in_app', 'Upcoming appointment reminder')
ON CONFLICT (id) DO UPDATE
SET recipient_user_id = EXCLUDED.recipient_user_id,
    appointment_id = EXCLUDED.appointment_id,
    type = EXCLUDED.type,
    channel = EXCLUDED.channel,
    title = EXCLUDED.title;

COMMIT;
