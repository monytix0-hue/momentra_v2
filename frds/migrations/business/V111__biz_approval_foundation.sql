-- WP-P2.8 / migration stages M2 (deferred approval_threshold_rule) + M11 (approval_request).
-- Canonical source: docs/business-rebuild/p1/registries/p13/{tables,columns,constraints,indexes}.json
-- Additive only. No legacy business.* FKs. No DROP/TRUNCATE. No RLS. No V103.
-- Does not create finance/inventory/plan/draft/story tables.

-- ---------------------------------------------------------------------------
-- biz.approval_threshold_rule (D-12 configurable policy; no hardcoded INR)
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

CREATE INDEX IF NOT EXISTS ix_approval_threshold_rule__company
  ON biz.approval_threshold_rule (company_id);

CREATE INDEX IF NOT EXISTS ix_approval_threshold_rule__moment_created
  ON biz.approval_threshold_rule (moment_id, created_at);

CREATE INDEX IF NOT EXISTS ix_approval_threshold_rule__company_action
  ON biz.approval_threshold_rule (company_id, action_code, currency_code);

REVOKE ALL ON TABLE biz.approval_threshold_rule FROM PUBLIC;

-- ---------------------------------------------------------------------------
-- biz.approval_request (immutable payload + independent decision)
-- Status vocabulary is the frozen CHECK (not the design-state synonyms).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz.approval_request (
  approval_request_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NULL,
  action_code TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  payload_json JSONB NOT NULL,
  status TEXT NOT NULL,
  submitted_by_user_id UUID NOT NULL,
  decided_by_user_id UUID NULL,
  target_command_id TEXT NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_approval_request PRIMARY KEY (approval_request_id),
  CONSTRAINT fk_approval_request__company_id
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT ck_approval_request__1
    CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN', 'EXPIRED'))
);

CREATE INDEX IF NOT EXISTS ix_approval_request__company
  ON biz.approval_request (company_id);

CREATE INDEX IF NOT EXISTS ix_approval_request__moment_created
  ON biz.approval_request (moment_id, created_at);

CREATE INDEX IF NOT EXISTS ix_approval_request__company_status
  ON biz.approval_request (company_id, status);

REVOKE ALL ON TABLE biz.approval_request FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'momentra_projection_worker') THEN
    EXECUTE 'GRANT SELECT ON TABLE biz.approval_threshold_rule TO momentra_projection_worker';
    EXECUTE 'GRANT SELECT ON TABLE biz.approval_request TO momentra_projection_worker';
  END IF;
END $$;
