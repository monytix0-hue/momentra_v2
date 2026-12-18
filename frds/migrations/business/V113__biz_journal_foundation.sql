-- WP-P3.1 — Journal infrastructure scaffolding (additive).
-- Canonical source: docs/business-rebuild/p1/registries/p13/{tables,columns,constraints,indexes}.json
-- Conditional parallel with AMD-D12-001. No operational posting commands. No WP-P3.2 accounts table.
-- account_code is TEXT (frozen); no FK to unavailable financial_account.
-- Additive only. No DROP/TRUNCATE. No RLS. No V103. No legacy dual writes.

-- ---------------------------------------------------------------------------
-- biz.journal_entry
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz.journal_entry (
  journal_entry_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NULL,
  business_effective_on DATE NOT NULL,
  base_currency_code CHAR(3) NOT NULL,
  source_command_id TEXT NOT NULL,
  source_document_type TEXT NULL,
  source_document_id UUID NULL,
  fx_snapshot_id UUID NULL,
  status TEXT NOT NULL,
  reversal_of_journal_entry_id UUID NULL,
  memo TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_journal_entry PRIMARY KEY (journal_entry_id),
  CONSTRAINT fk_journal_entry__company_id
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_journal_entry__reversal_of
    FOREIGN KEY (reversal_of_journal_entry_id) REFERENCES biz.journal_entry (journal_entry_id) ON DELETE RESTRICT,
  CONSTRAINT ck_journal_entry__1
    CHECK (status IN ('POSTED', 'REVERSED'))
);

CREATE INDEX IF NOT EXISTS ix_journal_entry__company
  ON biz.journal_entry (company_id);

CREATE INDEX IF NOT EXISTS ix_journal_entry__moment_created
  ON biz.journal_entry (moment_id, created_at);

CREATE INDEX IF NOT EXISTS ix_journal_entry__company_status
  ON biz.journal_entry (company_id, status);

-- Engineering unique for duplicate source rejection (WP-P3.1 acceptance); not listed as freeze unique index.
CREATE UNIQUE INDEX IF NOT EXISTS uq_journal_entry__company_source_command
  ON biz.journal_entry (company_id, source_command_id);

REVOKE ALL ON TABLE biz.journal_entry FROM PUBLIC;

-- ---------------------------------------------------------------------------
-- biz.journal_line
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz.journal_line (
  journal_line_id UUID NOT NULL,
  journal_entry_id UUID NOT NULL,
  company_id UUID NOT NULL,
  account_code TEXT NOT NULL,
  debit_base NUMERIC(19, 4) NOT NULL,
  credit_base NUMERIC(19, 4) NOT NULL,
  txn_currency_code CHAR(3) NULL,
  debit_txn NUMERIC(19, 4) NULL,
  credit_txn NUMERIC(19, 4) NULL,
  party_id UUID NULL,
  line_memo TEXT NULL,
  CONSTRAINT pk_biz_journal_line PRIMARY KEY (journal_line_id),
  CONSTRAINT fk_journal_line__journal_entry_id
    FOREIGN KEY (journal_entry_id) REFERENCES biz.journal_entry (journal_entry_id) ON DELETE RESTRICT,
  CONSTRAINT fk_journal_line__company_id
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT ck_journal_line__1
    CHECK (debit_base >= 0 AND credit_base >= 0),
  CONSTRAINT ck_journal_line__2
    CHECK (NOT (debit_base > 0 AND credit_base > 0))
);

CREATE INDEX IF NOT EXISTS ix_journal_line__entry
  ON biz.journal_line (journal_entry_id);

CREATE INDEX IF NOT EXISTS ix_journal_line__company
  ON biz.journal_line (company_id);

REVOKE ALL ON TABLE biz.journal_line FROM PUBLIC;

-- TX_INV_JOURNAL_BALANCE: sum(debit_base)=sum(credit_base) — app+trigger_preferred
CREATE OR REPLACE FUNCTION biz.tg_journal_entry_balance()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  d NUMERIC(19, 4);
  c NUMERIC(19, 4);
BEGIN
  SELECT COALESCE(SUM(debit_base), 0), COALESCE(SUM(credit_base), 0)
    INTO d, c
  FROM biz.journal_line
  WHERE journal_entry_id = COALESCE(NEW.journal_entry_id, OLD.journal_entry_id);

  IF d <> c THEN
    RAISE EXCEPTION 'JOURNAL_UNBALANCED: debit_base (%) <> credit_base (%)', d, c
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_journal_line_balance ON biz.journal_line;
CREATE CONSTRAINT TRIGGER trg_journal_line_balance
  AFTER INSERT OR UPDATE OR DELETE ON biz.journal_line
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  EXECUTE FUNCTION biz.tg_journal_entry_balance();

-- Reject empty journals and re-check balance at header commit (direct-SQL safety).
CREATE OR REPLACE FUNCTION biz.tg_journal_entry_must_have_balanced_lines()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  line_count INTEGER;
  d NUMERIC(19, 4);
  c NUMERIC(19, 4);
BEGIN
  SELECT COUNT(*), COALESCE(SUM(debit_base), 0), COALESCE(SUM(credit_base), 0)
    INTO line_count, d, c
  FROM biz.journal_line
  WHERE journal_entry_id = NEW.journal_entry_id;

  IF line_count = 0 THEN
    RAISE EXCEPTION 'JOURNAL_EMPTY: journal_entry % has no lines', NEW.journal_entry_id
      USING ERRCODE = 'check_violation';
  END IF;
  IF d <> c THEN
    RAISE EXCEPTION 'JOURNAL_UNBALANCED: debit_base (%) <> credit_base (%)', d, c
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_journal_entry_balanced ON biz.journal_entry;
CREATE CONSTRAINT TRIGGER trg_journal_entry_balanced
  AFTER INSERT ON biz.journal_entry
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  EXECUTE FUNCTION biz.tg_journal_entry_must_have_balanced_lines();

-- Immutability: posted journal history cannot be silently overwritten or deleted.
CREATE OR REPLACE FUNCTION biz.tg_journal_immutable()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'JOURNAL_IMMUTABLE: % on % is not permitted', TG_OP, TG_TABLE_NAME
    USING ERRCODE = 'restrict_violation';
END;
$$;

DROP TRIGGER IF EXISTS trg_journal_entry_immutable ON biz.journal_entry;
CREATE TRIGGER trg_journal_entry_immutable
  BEFORE UPDATE OR DELETE ON biz.journal_entry
  FOR EACH ROW
  EXECUTE FUNCTION biz.tg_journal_immutable();

DROP TRIGGER IF EXISTS trg_journal_line_immutable ON biz.journal_line;
CREATE TRIGGER trg_journal_line_immutable
  BEFORE UPDATE OR DELETE ON biz.journal_line
  FOR EACH ROW
  EXECUTE FUNCTION biz.tg_journal_immutable();

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'momentra_projection_worker') THEN
    EXECUTE 'GRANT SELECT ON TABLE biz.journal_entry TO momentra_projection_worker';
    EXECUTE 'GRANT SELECT ON TABLE biz.journal_line TO momentra_projection_worker';
  END IF;
END $$;
