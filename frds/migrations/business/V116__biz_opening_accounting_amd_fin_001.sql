-- AMD-FIN-001 — Opening balance accounting cutover + obligation journal linkage.
-- Additive only. No V103. Does not backfill journals for existing obligations.

-- Explicit company accounting cutover date (not inferred from created_at).
ALTER TABLE biz.company
  ADD COLUMN IF NOT EXISTS accounting_cutover_on DATE NULL;

COMMENT ON COLUMN biz.company.accounting_cutover_on IS
  'AMD-FIN-001: explicit accounting cutover date; required for opening AR/AP journal posting';

-- Opening obligation source evidence + durable journal link.
ALTER TABLE biz.obligation
  ADD COLUMN IF NOT EXISTS original_obligation_on DATE NULL;

ALTER TABLE biz.obligation
  ADD COLUMN IF NOT EXISTS opening_classification TEXT NULL;

ALTER TABLE biz.obligation
  ADD COLUMN IF NOT EXISTS journal_entry_id UUID NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ck_obligation__opening_classification'
  ) THEN
    ALTER TABLE biz.obligation
      ADD CONSTRAINT ck_obligation__opening_classification
      CHECK (
        opening_classification IS NULL
        OR opening_classification = 'OPENING_BALANCE'
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_obligation__journal_entry'
  ) THEN
    ALTER TABLE biz.obligation
      ADD CONSTRAINT fk_obligation__journal_entry
      FOREIGN KEY (journal_entry_id)
      REFERENCES biz.journal_entry (journal_entry_id)
      ON DELETE RESTRICT;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_obligation__journal_entry
  ON biz.obligation (journal_entry_id)
  WHERE journal_entry_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS ix_obligation__opening_classification
  ON biz.obligation (company_id, opening_classification)
  WHERE opening_classification IS NOT NULL;
