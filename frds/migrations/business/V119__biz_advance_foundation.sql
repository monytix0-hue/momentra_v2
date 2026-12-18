-- AMD-FIN-002 / F-P34-ADV — Customer/supplier advances + application allocations.
-- Additive only. No V103. No OVERDRAFT. No tax inference.

CREATE TABLE IF NOT EXISTS biz.advance (
  advance_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  advance_kind TEXT NOT NULL,
  party_id UUID NOT NULL,
  company_account_id UUID NOT NULL,
  currency_code CHAR(3) NOT NULL,
  original_amount NUMERIC(19,4) NOT NULL,
  remaining_amount NUMERIC(19,4) NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN',
  journal_entry_id UUID NULL,
  tax_treatment TEXT NOT NULL DEFAULT 'NOT_RECORDED',
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_advance PRIMARY KEY (advance_id),
  CONSTRAINT ck_advance__kind CHECK (advance_kind IN ('CUSTOMER', 'SUPPLIER')),
  CONSTRAINT ck_advance__status CHECK (status IN ('OPEN', 'PARTIAL', 'APPLIED', 'REVERSED')),
  CONSTRAINT ck_advance__amounts CHECK (
    original_amount > 0 AND remaining_amount >= 0 AND remaining_amount <= original_amount
  ),
  CONSTRAINT ck_advance__tax_treatment CHECK (
    tax_treatment IN ('NOT_APPLICABLE', 'NOT_RECORDED', 'TAX_INCLUDED', 'TAX_EXTRA')
  ),
  CONSTRAINT fk_advance__company
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_advance__moment
    FOREIGN KEY (company_id, moment_id)
    REFERENCES biz.business_moment (company_id, moment_id) ON DELETE RESTRICT,
  CONSTRAINT fk_advance__party
    FOREIGN KEY (party_id) REFERENCES biz.party (party_id) ON DELETE RESTRICT,
  CONSTRAINT fk_advance__company_account
    FOREIGN KEY (company_account_id) REFERENCES biz.company_account (company_account_id) ON DELETE RESTRICT,
  CONSTRAINT fk_advance__journal
    FOREIGN KEY (journal_entry_id) REFERENCES biz.journal_entry (journal_entry_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS ix_advance__company_party
  ON biz.advance (company_id, party_id, status);

CREATE TABLE IF NOT EXISTS biz.advance_allocation (
  advance_allocation_id UUID NOT NULL,
  company_id UUID NOT NULL,
  advance_id UUID NOT NULL,
  obligation_id UUID NOT NULL,
  allocated_amount NUMERIC(19,4) NOT NULL,
  currency_code CHAR(3) NOT NULL,
  journal_entry_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  CONSTRAINT pk_biz_advance_allocation PRIMARY KEY (advance_allocation_id),
  CONSTRAINT ck_advance_allocation__amount CHECK (allocated_amount > 0),
  CONSTRAINT fk_advance_allocation__company
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_advance_allocation__advance
    FOREIGN KEY (advance_id) REFERENCES biz.advance (advance_id) ON DELETE RESTRICT,
  CONSTRAINT fk_advance_allocation__obligation
    FOREIGN KEY (obligation_id) REFERENCES biz.obligation (obligation_id) ON DELETE RESTRICT,
  CONSTRAINT fk_advance_allocation__journal
    FOREIGN KEY (journal_entry_id) REFERENCES biz.journal_entry (journal_entry_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS ix_advance_allocation__obligation
  ON biz.advance_allocation (company_id, obligation_id);

REVOKE ALL ON TABLE biz.advance FROM PUBLIC;
REVOKE ALL ON TABLE biz.advance_allocation FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'momentra_projection_worker') THEN
    EXECUTE 'GRANT SELECT ON TABLE biz.advance TO momentra_projection_worker';
    EXECUTE 'GRANT SELECT ON TABLE biz.advance_allocation TO momentra_projection_worker';
  END IF;
END $$;
