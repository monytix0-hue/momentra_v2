-- WP-P2.2 / migration stage M2 — tenant foundation tables in schema biz.
-- Canonical source: docs/business-rebuild/p1/registries/p13/{tables,relationships,constraints,indexes}.json
-- No legacy business.* FKs. No DROP/TRUNCATE. No RLS. No V103.

-- ---------------------------------------------------------------------------
-- biz.company (tenant root)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz.company (
  company_id UUID NOT NULL,
  display_name TEXT NOT NULL,
  base_currency_code CHAR(3) NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  settings_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  inventory_valuation_method TEXT NOT NULL DEFAULT 'PERPETUAL_FIFO',
  cost_period_closed_on DATE NULL,
  CONSTRAINT pk_biz_company PRIMARY KEY (company_id),
  CONSTRAINT ck_company__status CHECK (status IN ('ACTIVE', 'SUSPENDED', 'CLOSED'))
);

CREATE INDEX IF NOT EXISTS ix_company__status ON biz.company (status);
CREATE INDEX IF NOT EXISTS ix_company__company ON biz.company (company_id);
CREATE INDEX IF NOT EXISTS ix_company__company_status ON biz.company (company_id, status);

-- ---------------------------------------------------------------------------
-- biz.company_membership
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz.company_membership (
  membership_id UUID NOT NULL,
  company_id UUID NOT NULL,
  user_id UUID NOT NULL,
  role_code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_company_membership PRIMARY KEY (membership_id),
  CONSTRAINT fk_company_membership__company_id
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT uq_company_membership__company_user UNIQUE (company_id, user_id),
  CONSTRAINT ck_company_membership__status CHECK (status IN ('ACTIVE', 'INVITED', 'REVOKED'))
);

CREATE INDEX IF NOT EXISTS ix_membership__user ON biz.company_membership (user_id, status);
CREATE INDEX IF NOT EXISTS ix_company_membership__company ON biz.company_membership (company_id);
CREATE INDEX IF NOT EXISTS ix_company_membership__company_status ON biz.company_membership (company_id, status);

-- ---------------------------------------------------------------------------
-- biz.company_invite
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz.company_invite (
  invite_id UUID NOT NULL,
  company_id UUID NOT NULL,
  code TEXT NOT NULL,
  role_code TEXT NOT NULL,
  expires_at TIMESTAMPTZ NULL,
  status TEXT NOT NULL DEFAULT 'OPEN',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_company_invite PRIMARY KEY (invite_id),
  CONSTRAINT fk_company_invite__company_id
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT uq_company_invite__code UNIQUE (code)
);

CREATE INDEX IF NOT EXISTS ix_company_invite__company ON biz.company_invite (company_id);
CREATE INDEX IF NOT EXISTS ix_company_invite__company_status ON biz.company_invite (company_id, status);

-- ---------------------------------------------------------------------------
-- biz.business_moment
-- UNIQUE(company_id, moment_id) required for composite tenant FKs.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz.business_moment (
  moment_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_type TEXT NOT NULL,
  display_name TEXT NOT NULL,
  lifecycle_status TEXT NOT NULL DEFAULT 'DRAFT',
  activated_at TIMESTAMPTZ NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_business_moment PRIMARY KEY (moment_id),
  CONSTRAINT fk_business_moment__company_id
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT uq_business_moment__company_moment UNIQUE (company_id, moment_id),
  CONSTRAINT ck_business_moment__type CHECK (
    moment_type IN (
      'TRADING_DISTRIBUTION',
      'MANUFACTURING',
      'RETAIL_STORE',
      'CLIENT_CAMPAIGN',
      'OWN_BUSINESS_CAMPAIGN'
    )
  ),
  CONSTRAINT ck_business_moment__lifecycle CHECK (
    lifecycle_status IN ('DRAFT', 'ACTIVE', 'CLOSED', 'ARCHIVED')
  )
);

CREATE INDEX IF NOT EXISTS ix_biz_moment__company_type
  ON biz.business_moment (company_id, moment_type, lifecycle_status);
CREATE INDEX IF NOT EXISTS ix_business_moment__company ON biz.business_moment (company_id);
CREATE INDEX IF NOT EXISTS ix_business_moment__moment_created ON biz.business_moment (moment_id, created_at);

-- ---------------------------------------------------------------------------
-- biz.moment_capability (composite tenant FK)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz.moment_capability (
  moment_capability_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  capability_code TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_moment_capability PRIMARY KEY (moment_capability_id),
  CONSTRAINT fk_moment_capability__company_id
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_moment_capability__company_id_moment_id
    FOREIGN KEY (company_id, moment_id)
    REFERENCES biz.business_moment (company_id, moment_id) ON DELETE RESTRICT,
  CONSTRAINT uq_moment_capability__moment_code UNIQUE (moment_id, capability_code)
);

CREATE INDEX IF NOT EXISTS ix_moment_capability__company ON biz.moment_capability (company_id);
CREATE INDEX IF NOT EXISTS ix_moment_capability__moment_created ON biz.moment_capability (moment_id, created_at);

-- ---------------------------------------------------------------------------
-- biz.moment_grant (composite tenant FK)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz.moment_grant (
  grant_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  user_id UUID NOT NULL,
  permission_set TEXT[] NOT NULL,
  location_ids UUID[] NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_moment_grant PRIMARY KEY (grant_id),
  CONSTRAINT fk_moment_grant__company_id
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_moment_grant__company_id_moment_id
    FOREIGN KEY (company_id, moment_id)
    REFERENCES biz.business_moment (company_id, moment_id) ON DELETE RESTRICT,
  CONSTRAINT uq_moment_grant__moment_user UNIQUE (moment_id, user_id)
);

CREATE INDEX IF NOT EXISTS ix_moment_grant__company ON biz.moment_grant (company_id);
CREATE INDEX IF NOT EXISTS ix_moment_grant__moment_created ON biz.moment_grant (moment_id, created_at);
CREATE INDEX IF NOT EXISTS ix_moment_grant__company_status ON biz.moment_grant (company_id, status);

-- ---------------------------------------------------------------------------
-- biz.approval_threshold_rule (M2; workflow APIs deferred to WP-P2.8)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz.approval_threshold_rule (
  rule_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NULL,
  action_code TEXT NOT NULL,
  currency_code CHAR(3) NOT NULL,
  threshold_amount NUMERIC(19, 4) NULL,
  requires_approval BOOLEAN NOT NULL DEFAULT FALSE,
  effective_from DATE NOT NULL,
  effective_to DATE NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_approval_threshold_rule PRIMARY KEY (rule_id),
  CONSTRAINT fk_approval_threshold_rule__company_id
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS ix_approval_threshold_rule__company ON biz.approval_threshold_rule (company_id);
CREATE INDEX IF NOT EXISTS ix_approval_threshold_rule__moment_created
  ON biz.approval_threshold_rule (moment_id, created_at);

-- ---------------------------------------------------------------------------
-- Privileges (least privilege; no PUBLIC table access)
-- ---------------------------------------------------------------------------
REVOKE ALL ON ALL TABLES IN SCHEMA biz FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'momentra_app') THEN
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA biz TO momentra_app';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'momentra_projection_worker') THEN
    EXECUTE 'GRANT SELECT ON ALL TABLES IN SCHEMA biz TO momentra_projection_worker';
  END IF;
END $$;

ALTER DEFAULT PRIVILEGES IN SCHEMA biz REVOKE ALL ON TABLES FROM PUBLIC;
