-- WP-P3.4 — Collections, payments and allocations (settlement foundation).
-- Canonical source: docs/business-rebuild/p1/registries/p13/tables.json
-- Additive only. No V103. No FX auto-conversion.

CREATE TABLE IF NOT EXISTS biz.settlement (
  settlement_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  settlement_kind TEXT NOT NULL,
  party_id UUID NULL,
  currency_code CHAR(3) NOT NULL,
  amount NUMERIC(19,4) NOT NULL,
  business_effective_on DATE NOT NULL,
  fx_snapshot_id UUID NULL,
  journal_entry_id UUID NULL,
  tender_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'POSTED',
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  invoice_fx_snapshot_id UUID NULL,
  settlement_fx_snapshot_id UUID NULL,
  fx_reconciliation_status TEXT NULL,
  CONSTRAINT pk_biz_settlement PRIMARY KEY (settlement_id),
  CONSTRAINT ck_settlement__kind CHECK (settlement_kind IN ('COLLECTION', 'PAYMENT')),
  CONSTRAINT ck_settlement__status CHECK (status IN ('POSTED', 'REVERSED', 'VOID')),
  CONSTRAINT ck_settlement__amount CHECK (amount > 0),
  CONSTRAINT fk_settlement__company
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_settlement__moment
    FOREIGN KEY (company_id, moment_id)
    REFERENCES biz.business_moment (company_id, moment_id) ON DELETE RESTRICT,
  CONSTRAINT fk_settlement__journal
    FOREIGN KEY (journal_entry_id) REFERENCES biz.journal_entry (journal_entry_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS ix_settlement__company_status
  ON biz.settlement (company_id, status);

CREATE INDEX IF NOT EXISTS ix_settlement__moment_created
  ON biz.settlement (moment_id, created_at);

CREATE TABLE IF NOT EXISTS biz.settlement_allocation (
  allocation_id UUID NOT NULL,
  company_id UUID NOT NULL,
  settlement_id UUID NOT NULL,
  obligation_id UUID NOT NULL,
  allocated_amount NUMERIC(19,4) NOT NULL,
  currency_code CHAR(3) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  CONSTRAINT pk_biz_settlement_allocation PRIMARY KEY (allocation_id),
  CONSTRAINT ck_settlement_allocation__amount CHECK (allocated_amount > 0),
  CONSTRAINT fk_settlement_allocation__company
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_settlement_allocation__settlement
    FOREIGN KEY (settlement_id) REFERENCES biz.settlement (settlement_id) ON DELETE RESTRICT,
  CONSTRAINT fk_settlement_allocation__obligation
    FOREIGN KEY (obligation_id) REFERENCES biz.obligation (obligation_id) ON DELETE RESTRICT,
  CONSTRAINT uq_settlement_allocation__settlement_obligation
    UNIQUE (settlement_id, obligation_id)
);

CREATE INDEX IF NOT EXISTS ix_settlement_allocation__obligation
  ON biz.settlement_allocation (company_id, obligation_id);

REVOKE ALL ON TABLE biz.settlement FROM PUBLIC;
REVOKE ALL ON TABLE biz.settlement_allocation FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'momentra_projection_worker') THEN
    EXECUTE 'GRANT SELECT ON TABLE biz.settlement TO momentra_projection_worker';
    EXECUTE 'GRANT SELECT ON TABLE biz.settlement_allocation TO momentra_projection_worker';
  END IF;
END $$;
