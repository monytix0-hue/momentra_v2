-- AMD-FIN-002 / F-P35-TAX — Tax jurisdiction/registration/classification/snapshot infrastructure.
-- Additive only. No invented statutory rates. REL-STAT-01 remains OPEN.

CREATE TABLE IF NOT EXISTS biz.tax_jurisdiction (
  jurisdiction_id UUID NOT NULL,
  company_id UUID NULL,
  code TEXT NOT NULL,
  display_name TEXT NOT NULL,
  adapter_code TEXT NOT NULL,
  config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  statutory_status TEXT NOT NULL DEFAULT 'STATUTORY_REVIEW_REQUIRED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_tax_jurisdiction PRIMARY KEY (jurisdiction_id),
  CONSTRAINT ck_tax_jurisdiction__statutory
    CHECK (statutory_status IN ('STATUTORY_REVIEW_REQUIRED', 'EVIDENCE_ONLY', 'ADAPTER_ACTIVE')),
  CONSTRAINT fk_tax_jurisdiction__company
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT uq_tax_jurisdiction__company_code UNIQUE (company_id, code)
);

CREATE TABLE IF NOT EXISTS biz.tax_registration (
  tax_registration_id UUID NOT NULL,
  company_id UUID NOT NULL,
  jurisdiction_id UUID NOT NULL,
  registration_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  evidence_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_tax_registration PRIMARY KEY (tax_registration_id),
  CONSTRAINT ck_tax_registration__status CHECK (status IN ('ACTIVE', 'INACTIVE', 'PENDING_REVIEW')),
  CONSTRAINT fk_tax_registration__company
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_tax_registration__jurisdiction
    FOREIGN KEY (jurisdiction_id) REFERENCES biz.tax_jurisdiction (jurisdiction_id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS biz.tax_classification (
  tax_classification_id UUID NOT NULL,
  company_id UUID NOT NULL,
  jurisdiction_id UUID NOT NULL,
  code TEXT NOT NULL,
  display_name TEXT NOT NULL,
  components_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  effective_from DATE NOT NULL,
  effective_to DATE NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_tax_classification PRIMARY KEY (tax_classification_id),
  CONSTRAINT fk_tax_classification__company
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_tax_classification__jurisdiction
    FOREIGN KEY (jurisdiction_id) REFERENCES biz.tax_jurisdiction (jurisdiction_id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS biz.tax_snapshot (
  tax_snapshot_id UUID NOT NULL,
  company_id UUID NOT NULL,
  source_document_type TEXT NOT NULL,
  source_document_id UUID NOT NULL,
  completeness_status TEXT NOT NULL,
  treatment TEXT NOT NULL,
  jurisdiction_id UUID NULL,
  components_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  rule_version TEXT NULL,
  recoverability_status TEXT NOT NULL DEFAULT 'NOT_ESTABLISHED',
  suspense_tax_classification BOOLEAN NOT NULL DEFAULT FALSE,
  unresolved_reason TEXT NULL,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  CONSTRAINT pk_biz_tax_snapshot PRIMARY KEY (tax_snapshot_id),
  CONSTRAINT ck_tax_snapshot__completeness
    CHECK (completeness_status IN ('COMPLETE', 'INCOMPLETE', 'NOT_RECORDED', 'NOT_APPLICABLE')),
  CONSTRAINT ck_tax_snapshot__treatment
    CHECK (treatment IN ('NOT_APPLICABLE', 'TAX_INCLUDED', 'TAX_EXTRA', 'NOT_RECORDED')),
  CONSTRAINT ck_tax_snapshot__recoverability
    CHECK (recoverability_status IN ('NOT_ESTABLISHED', 'EVIDENCE_PENDING', 'ELIGIBLE', 'INELIGIBLE')),
  CONSTRAINT fk_tax_snapshot__company
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_tax_snapshot__jurisdiction
    FOREIGN KEY (jurisdiction_id) REFERENCES biz.tax_jurisdiction (jurisdiction_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS ix_tax_snapshot__company
  ON biz.tax_snapshot (company_id, source_document_type, source_document_id);

CREATE TABLE IF NOT EXISTS biz.tax_rounding_rule (
  rounding_rule_id UUID NOT NULL,
  company_id UUID NULL,
  jurisdiction_id UUID NOT NULL,
  rule_version TEXT NOT NULL,
  algorithm_code TEXT NOT NULL,
  statutory_status TEXT NOT NULL DEFAULT 'STATUTORY_REVIEW_REQUIRED',
  config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  effective_from DATE NOT NULL,
  effective_to DATE NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  CONSTRAINT pk_biz_tax_rounding_rule PRIMARY KEY (rounding_rule_id),
  CONSTRAINT ck_tax_rounding__statutory
    CHECK (statutory_status IN ('STATUTORY_REVIEW_REQUIRED', 'APPROVED_EVIDENCE')),
  CONSTRAINT fk_tax_rounding__jurisdiction
    FOREIGN KEY (jurisdiction_id) REFERENCES biz.tax_jurisdiction (jurisdiction_id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS biz.tax_place_of_supply_rule (
  pos_rule_id UUID NOT NULL,
  company_id UUID NULL,
  jurisdiction_id UUID NOT NULL,
  rule_version TEXT NOT NULL,
  adapter_code TEXT NOT NULL,
  statutory_status TEXT NOT NULL DEFAULT 'STATUTORY_REVIEW_REQUIRED',
  config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  effective_from DATE NOT NULL,
  effective_to DATE NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  CONSTRAINT pk_biz_tax_pos_rule PRIMARY KEY (pos_rule_id),
  CONSTRAINT ck_tax_pos__statutory
    CHECK (statutory_status IN ('STATUTORY_REVIEW_REQUIRED', 'APPROVED_EVIDENCE')),
  CONSTRAINT fk_tax_pos__jurisdiction
    FOREIGN KEY (jurisdiction_id) REFERENCES biz.tax_jurisdiction (jurisdiction_id) ON DELETE RESTRICT
);

REVOKE ALL ON TABLE biz.tax_jurisdiction FROM PUBLIC;
REVOKE ALL ON TABLE biz.tax_registration FROM PUBLIC;
REVOKE ALL ON TABLE biz.tax_classification FROM PUBLIC;
REVOKE ALL ON TABLE biz.tax_snapshot FROM PUBLIC;
REVOKE ALL ON TABLE biz.tax_rounding_rule FROM PUBLIC;
REVOKE ALL ON TABLE biz.tax_place_of_supply_rule FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'momentra_projection_worker') THEN
    EXECUTE 'GRANT SELECT ON TABLE biz.tax_jurisdiction TO momentra_projection_worker';
    EXECUTE 'GRANT SELECT ON TABLE biz.tax_registration TO momentra_projection_worker';
    EXECUTE 'GRANT SELECT ON TABLE biz.tax_classification TO momentra_projection_worker';
    EXECUTE 'GRANT SELECT ON TABLE biz.tax_snapshot TO momentra_projection_worker';
    EXECUTE 'GRANT SELECT ON TABLE biz.tax_rounding_rule TO momentra_projection_worker';
    EXECUTE 'GRANT SELECT ON TABLE biz.tax_place_of_supply_rule TO momentra_projection_worker';
  END IF;
END $$;
