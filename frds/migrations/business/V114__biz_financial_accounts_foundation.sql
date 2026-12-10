-- WP-P3.2 — Money accounts foundation (system_account + company_account).
-- Canonical source: docs/business-rebuild/p1/registries/p13/tables.json
-- Completes P3.1 journal account_code dependency via FK to system_account.
-- No opening-balance posting. No operational finance commands. No V103. Additive only.

-- ---------------------------------------------------------------------------
-- biz.system_account (global chart; not company-scoped)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz.system_account (
  account_code TEXT NOT NULL,
  display_name TEXT NOT NULL,
  account_class TEXT NOT NULL,
  normal_balance TEXT NOT NULL,
  CONSTRAINT pk_biz_system_account PRIMARY KEY (account_code),
  CONSTRAINT ck_system_account__1
    CHECK (account_class IN ('ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE', 'SUSPENSE')),
  CONSTRAINT ck_system_account__2
    CHECK (normal_balance IN ('DEBIT', 'CREDIT'))
);

REVOKE ALL ON TABLE biz.system_account FROM PUBLIC;

-- Deterministic seed (idempotent). Includes codes used by journal scaffolding fixtures.
INSERT INTO biz.system_account (account_code, display_name, account_class, normal_balance)
VALUES
  ('CASH', 'Cash', 'ASSET', 'DEBIT'),
  ('BANK', 'Bank', 'ASSET', 'DEBIT'),
  ('AR', 'Accounts Receivable', 'ASSET', 'DEBIT'),
  ('AP', 'Accounts Payable', 'LIABILITY', 'CREDIT'),
  ('SALES', 'Sales Revenue', 'REVENUE', 'CREDIT'),
  ('COGS', 'Cost of Goods Sold', 'EXPENSE', 'DEBIT'),
  ('EXPENSE', 'Operating Expense', 'EXPENSE', 'DEBIT'),
  ('EQUITY', 'Owner Equity', 'EQUITY', 'CREDIT'),
  ('SUSPENSE', 'Suspense', 'SUSPENSE', 'DEBIT')
ON CONFLICT (account_code) DO NOTHING;

-- ---------------------------------------------------------------------------
-- biz.company_account (company-enabled mappings)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz.company_account (
  company_account_id UUID NOT NULL,
  company_id UUID NOT NULL,
  account_code TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_company_account PRIMARY KEY (company_account_id),
  CONSTRAINT fk_company_account__company_id
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_company_account__account_code
    FOREIGN KEY (account_code) REFERENCES biz.system_account (account_code) ON DELETE RESTRICT,
  CONSTRAINT uq_company_account__company_id_account_code UNIQUE (company_id, account_code)
);

CREATE INDEX IF NOT EXISTS ix_company_account__company
  ON biz.company_account (company_id);

REVOKE ALL ON TABLE biz.company_account FROM PUBLIC;

-- ---------------------------------------------------------------------------
-- Journal line → system account (P3.1 account dependency completion)
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_journal_line__account_code'
  ) THEN
    ALTER TABLE biz.journal_line
      ADD CONSTRAINT fk_journal_line__account_code
      FOREIGN KEY (account_code) REFERENCES biz.system_account (account_code) ON DELETE RESTRICT;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'momentra_projection_worker') THEN
    EXECUTE 'GRANT SELECT ON TABLE biz.system_account TO momentra_projection_worker';
    EXECUTE 'GRANT SELECT ON TABLE biz.company_account TO momentra_projection_worker';
  END IF;
END $$;
