-- AMD-FIN-002 / F-P32-OPEN — Account catalog + multi-bank + opening account evidence.
-- Additive only. No V103. No OVERDRAFT_LIABILITY.

-- ---------------------------------------------------------------------------
-- System account seed (+4 → catalog 13)
-- ---------------------------------------------------------------------------
INSERT INTO biz.system_account (account_code, display_name, account_class, normal_balance)
VALUES
  ('CUSTOMER_ADVANCE', 'Customer Advance', 'LIABILITY', 'CREDIT'),
  ('SUPPLIER_ADVANCE', 'Supplier Advance', 'ASSET', 'DEBIT'),
  ('TAX_PAYABLE', 'Tax Payable', 'LIABILITY', 'CREDIT'),
  ('TAX_RECOVERABLE', 'Tax Recoverable', 'ASSET', 'DEBIT')
ON CONFLICT (account_code) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Multi-bank / multi-instance company accounts
-- ---------------------------------------------------------------------------
ALTER TABLE biz.company_account
  ADD COLUMN IF NOT EXISTS account_instance_key TEXT NOT NULL DEFAULT 'DEFAULT';

ALTER TABLE biz.company_account
  ADD COLUMN IF NOT EXISTS display_name TEXT NULL;

UPDATE biz.company_account
SET account_instance_key = COALESCE(NULLIF(account_instance_key, ''), 'DEFAULT')
WHERE account_instance_key IS NULL OR account_instance_key = '';

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'uq_company_account__company_id_account_code'
  ) THEN
    ALTER TABLE biz.company_account
      DROP CONSTRAINT uq_company_account__company_id_account_code;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'uq_company_account__company_code_instance'
  ) THEN
    ALTER TABLE biz.company_account
      ADD CONSTRAINT uq_company_account__company_code_instance
      UNIQUE (company_id, account_code, account_instance_key);
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- Opening account evidence (UNKNOWN | VERIFIED_ZERO | AMOUNT)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz.opening_account_evidence (
  evidence_id UUID NOT NULL,
  company_id UUID NOT NULL,
  company_account_id UUID NOT NULL,
  cutover_on DATE NOT NULL,
  status TEXT NOT NULL,
  amount NUMERIC(19,4) NULL,
  currency_code CHAR(3) NULL,
  journal_entry_id UUID NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_opening_account_evidence PRIMARY KEY (evidence_id),
  CONSTRAINT ck_opening_account_evidence__status
    CHECK (status IN ('UNKNOWN', 'VERIFIED_ZERO', 'AMOUNT')),
  CONSTRAINT ck_opening_account_evidence__shape
    CHECK (
      (status = 'AMOUNT' AND amount IS NOT NULL AND amount > 0 AND journal_entry_id IS NOT NULL AND currency_code IS NOT NULL)
      OR (status = 'VERIFIED_ZERO' AND amount IS NULL AND journal_entry_id IS NULL)
      OR (status = 'UNKNOWN' AND amount IS NULL AND journal_entry_id IS NULL)
    ),
  CONSTRAINT fk_opening_account_evidence__company
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_opening_account_evidence__company_account
    FOREIGN KEY (company_account_id) REFERENCES biz.company_account (company_account_id) ON DELETE RESTRICT,
  CONSTRAINT fk_opening_account_evidence__journal
    FOREIGN KEY (journal_entry_id) REFERENCES biz.journal_entry (journal_entry_id) ON DELETE RESTRICT,
  CONSTRAINT uq_opening_account_evidence__account_cutover
    UNIQUE (company_account_id, cutover_on)
);

CREATE INDEX IF NOT EXISTS ix_opening_account_evidence__company
  ON biz.opening_account_evidence (company_id, cutover_on);

REVOKE ALL ON TABLE biz.opening_account_evidence FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'momentra_projection_worker') THEN
    EXECUTE 'GRANT SELECT ON TABLE biz.opening_account_evidence TO momentra_projection_worker';
  END IF;
END $$;
