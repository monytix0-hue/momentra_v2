-- WP-P3.3 — Receivables and payables (obligation ledger).
-- Canonical source: docs/business-rebuild/p1/registries/p13/tables.json
-- No settlement/allocation tables (WP-P3.4). No inventory. No invented journal templates.
-- Additive only. No V103.

CREATE TABLE IF NOT EXISTS biz.obligation (
  obligation_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  obligation_kind TEXT NOT NULL,
  party_id UUID NULL,
  source_document_id UUID NULL,
  currency_code CHAR(3) NOT NULL,
  original_amount NUMERIC(19,4) NOT NULL,
  outstanding_amount NUMERIC(19,4) NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN',
  due_on DATE NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_obligation PRIMARY KEY (obligation_id),
  CONSTRAINT ck_obligation__kind
    CHECK (obligation_kind IN ('RECEIVABLE', 'PAYABLE')),
  CONSTRAINT ck_obligation__status
    CHECK (status IN ('OPEN', 'PARTIAL', 'SETTLED', 'VOID')),
  CONSTRAINT ck_obligation__amounts
    CHECK (
      original_amount >= 0
      AND outstanding_amount >= 0
      AND outstanding_amount <= original_amount
    ),
  CONSTRAINT fk_obligation__company_id
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_obligation__moment
    FOREIGN KEY (company_id, moment_id)
    REFERENCES biz.business_moment (company_id, moment_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS ix_obligation__party_status
  ON biz.obligation (company_id, party_id, status);

CREATE INDEX IF NOT EXISTS ix_obligation__company
  ON biz.obligation (company_id);

CREATE INDEX IF NOT EXISTS ix_obligation__moment_created
  ON biz.obligation (moment_id, created_at);

CREATE INDEX IF NOT EXISTS ix_obligation__company_status
  ON biz.obligation (company_id, status);

REVOKE ALL ON TABLE biz.obligation FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'momentra_projection_worker') THEN
    EXECUTE 'GRANT SELECT ON TABLE biz.obligation TO momentra_projection_worker';
  END IF;
END $$;
