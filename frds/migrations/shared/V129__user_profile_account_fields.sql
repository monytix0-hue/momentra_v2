BEGIN;

-- Account profile fields already consumed by GET/PATCH /v1/me and account export/erase.
-- These columns were referenced by the TypeScript API without a prior FRDS migration
-- (schema drift on disposable/order-applied DBs → column "birth_year" does not exist).
-- Additive only; nullable; no fabricated defaults for optional demographics.

ALTER TABLE core.user_profile
  ADD COLUMN IF NOT EXISTS birth_year INTEGER,
  ADD COLUMN IF NOT EXISTS location_text TEXT,
  ADD COLUMN IF NOT EXISTS location_consent_granted BOOLEAN NOT NULL DEFAULT false;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'ck_user_profile__birth_year'
  ) THEN
    ALTER TABLE core.user_profile
      ADD CONSTRAINT ck_user_profile__birth_year
      CHECK (
        birth_year IS NULL
        OR (birth_year >= 1900 AND birth_year <= EXTRACT(YEAR FROM now())::int)
      );
  END IF;
END $$;

COMMENT ON COLUMN core.user_profile.birth_year IS
  'Optional self-reported birth year (1900..current UTC year). Null when unset.';
COMMENT ON COLUMN core.user_profile.location_text IS
  'Optional free-form location label (no coordinates). Null when unset or withdrawn.';
COMMENT ON COLUMN core.user_profile.location_consent_granted IS
  'Cross-device mirror of on-device location consent; false when withdrawn.';

COMMIT;
