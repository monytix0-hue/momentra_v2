-- AMD-D12-001 / WP-P2.10+ — D-12 typed approval policy dimensions + execution evidence.
-- Authority: PD-D12-01..10, ED-D12-01, SEC-P16-05.
-- Additive only. Does not modify V106–V111. No DROP/TRUNCATE. No RLS. No V103.
-- Quantity precision: NUMERIC(18,6) — canonical p13 quantity / parseQuantityDecimal scale.
-- conditions_json is NOT created (ED-D12-01).

-- ---------------------------------------------------------------------------
-- Extend biz.approval_threshold_rule
-- ---------------------------------------------------------------------------
ALTER TABLE biz.approval_threshold_rule
  ADD COLUMN IF NOT EXISTS threshold_quantity NUMERIC(18, 6) NULL,
  ADD COLUMN IF NOT EXISTS quantity_uom_id UUID NULL,
  ADD COLUMN IF NOT EXISTS role_template_id TEXT NULL,
  ADD COLUMN IF NOT EXISTS location_id UUID NULL,
  ADD COLUMN IF NOT EXISTS risk_class TEXT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_approval_threshold_rule__quantity_uom_id'
  ) THEN
    ALTER TABLE biz.approval_threshold_rule
      ADD CONSTRAINT fk_approval_threshold_rule__quantity_uom_id
      FOREIGN KEY (quantity_uom_id) REFERENCES biz.unit_of_measure (uom_id) ON DELETE RESTRICT;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_approval_threshold_rule__location_id'
  ) THEN
    ALTER TABLE biz.approval_threshold_rule
      ADD CONSTRAINT fk_approval_threshold_rule__location_id
      FOREIGN KEY (location_id) REFERENCES biz.location (location_id) ON DELETE RESTRICT;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ck_approval_threshold_rule__qty_positive'
  ) THEN
    ALTER TABLE biz.approval_threshold_rule
      ADD CONSTRAINT ck_approval_threshold_rule__qty_positive
      CHECK (threshold_quantity IS NULL OR threshold_quantity > 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ck_approval_threshold_rule__qty_uom_pair'
  ) THEN
    ALTER TABLE biz.approval_threshold_rule
      ADD CONSTRAINT ck_approval_threshold_rule__qty_uom_pair
      CHECK ((threshold_quantity IS NULL) = (quantity_uom_id IS NULL));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ck_approval_threshold_rule__risk_class'
  ) THEN
    ALTER TABLE biz.approval_threshold_rule
      ADD CONSTRAINT ck_approval_threshold_rule__risk_class
      CHECK (risk_class IS NULL OR risk_class IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ck_approval_threshold_rule__role_template'
  ) THEN
    ALTER TABLE biz.approval_threshold_rule
      ADD CONSTRAINT ck_approval_threshold_rule__role_template
      CHECK (role_template_id IS NULL OR role_template_id LIKE 'ROLE-TPL-%');
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS ix_approval_threshold_rule__company_role
  ON biz.approval_threshold_rule (company_id, role_template_id);

CREATE INDEX IF NOT EXISTS ix_approval_threshold_rule__company_location
  ON biz.approval_threshold_rule (company_id, location_id);

CREATE INDEX IF NOT EXISTS ix_approval_threshold_rule__company_risk
  ON biz.approval_threshold_rule (company_id, risk_class);

-- ---------------------------------------------------------------------------
-- biz.approved_command_execution
-- Execution evidence outside approval_request status vocabulary (no EXECUTED status).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz.approved_command_execution (
  execution_id UUID NOT NULL,
  company_id UUID NOT NULL,
  approval_request_id UUID NOT NULL,
  target_command_id TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  requester_user_id UUID NOT NULL,
  approver_user_id UUID NOT NULL,
  executor_user_id UUID NOT NULL,
  policy_rule_ids UUID[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL,
  resource_id TEXT NULL,
  error_code TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_approved_command_execution PRIMARY KEY (execution_id),
  CONSTRAINT fk_approved_command_execution__company_id
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_approved_command_execution__approval_request_id
    FOREIGN KEY (approval_request_id) REFERENCES biz.approval_request (approval_request_id) ON DELETE RESTRICT,
  CONSTRAINT ck_approved_command_execution__status
    CHECK (status IN ('COMMITTED', 'REJECTED_PRECHECK', 'ROLLED_BACK'))
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_approved_command_execution__request_success
  ON biz.approved_command_execution (approval_request_id)
  WHERE status = 'COMMITTED';

CREATE INDEX IF NOT EXISTS ix_approved_command_execution__company
  ON biz.approved_command_execution (company_id);

REVOKE ALL ON TABLE biz.approved_command_execution FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'momentra_projection_worker') THEN
    EXECUTE 'GRANT SELECT ON TABLE biz.approved_command_execution TO momentra_projection_worker';
  END IF;
END $$;
