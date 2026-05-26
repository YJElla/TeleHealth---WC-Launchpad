BEGIN;

DO $$
BEGIN
  CREATE TYPE auth_provider AS ENUM ('google');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE users
ADD COLUMN IF NOT EXISTS google_sub text UNIQUE;

ALTER TABLE users
ADD COLUMN IF NOT EXISTS auth_provider auth_provider NOT NULL DEFAULT 'google';

ALTER TABLE users
ALTER COLUMN password_hash DROP NOT NULL;

ALTER TABLE users
ALTER COLUMN status SET DEFAULT 'active';

COMMIT;
