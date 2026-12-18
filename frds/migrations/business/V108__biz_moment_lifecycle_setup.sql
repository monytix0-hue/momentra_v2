-- WP-P2.5 — Additive Moment lifecycle / setup columns on biz.business_moment.
-- Disposable / forward-only. Does not drop legacy business.* or run V103.
-- Does not create biz.draft (M11) — setup draft state lives on business_moment
-- per MomentConfiguration entity mapping (business_moment + moment_capability).

ALTER TABLE biz.business_moment
  ADD COLUMN IF NOT EXISTS access_mode TEXT NOT NULL DEFAULT 'COMPANY',
  ADD COLUMN IF NOT EXISTS description TEXT NULL,
  ADD COLUMN IF NOT EXISTS operating_model TEXT NULL,
  ADD COLUMN IF NOT EXISTS setup_status TEXT NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN IF NOT EXISTS setup_config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS starts_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS ends_at TIMESTAMPTZ NULL;

-- access_mode
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ck_business_moment__access_mode'
  ) THEN
    ALTER TABLE biz.business_moment
      ADD CONSTRAINT ck_business_moment__access_mode
      CHECK (access_mode IN ('COMPANY', 'RESTRICTED'));
  END IF;
END $$;

-- SetupDraft states (frozen state-machines.json)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ck_business_moment__setup_status'
  ) THEN
    ALTER TABLE biz.business_moment
      ADD CONSTRAINT ck_business_moment__setup_status
      CHECK (setup_status IN (
        'DRAFT',
        'READY_FOR_REVIEW',
        'ACTIVATING',
        'ACTIVATED',
        'DISCARDED'
      ));
  END IF;
END $$;

-- MomentLifecycle: add REOPENED (frozen state machine)
ALTER TABLE biz.business_moment
  DROP CONSTRAINT IF EXISTS ck_business_moment__lifecycle;

ALTER TABLE biz.business_moment
  ADD CONSTRAINT ck_business_moment__lifecycle CHECK (
    lifecycle_status IN ('DRAFT', 'ACTIVE', 'CLOSED', 'ARCHIVED', 'REOPENED')
  );

CREATE INDEX IF NOT EXISTS ix_business_moment__company_access
  ON biz.business_moment (company_id, access_mode, lifecycle_status);
