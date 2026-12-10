-- AMD-FIN-002 / F-P37 — Source-linked finance corrections/reversals (append-only).
-- No destructive delete of original journals/settlements. Inventory corrections deferred to P4.

CREATE TABLE IF NOT EXISTS biz.correction_record (
  correction_id UUID NOT NULL,
  company_id UUID NOT NULL,
  target_type TEXT NOT NULL,
  target_id UUID NOT NULL,
  original_journal_entry_id UUID NULL,
  reversal_journal_entry_id UUID NOT NULL,
  reason TEXT NOT NULL,
  inventory_dependent BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'COMMITTED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  CONSTRAINT pk_biz_correction_record PRIMARY KEY (correction_id),
  CONSTRAINT ck_correction__target_type CHECK (
    target_type IN ('SETTLEMENT', 'JOURNAL_ENTRY', 'ADVANCE', 'ADVANCE_ALLOCATION')
  ),
  CONSTRAINT ck_correction__status CHECK (status IN ('COMMITTED')),
  CONSTRAINT ck_correction__inventory_false CHECK (inventory_dependent = false),
  CONSTRAINT fk_correction__company
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_correction__original_journal
    FOREIGN KEY (original_journal_entry_id) REFERENCES biz.journal_entry (journal_entry_id) ON DELETE RESTRICT,
  CONSTRAINT fk_correction__reversal_journal
    FOREIGN KEY (reversal_journal_entry_id) REFERENCES biz.journal_entry (journal_entry_id) ON DELETE RESTRICT,
  CONSTRAINT uq_correction__target UNIQUE (company_id, target_type, target_id)
);

CREATE INDEX IF NOT EXISTS ix_correction__company_created
  ON biz.correction_record (company_id, created_at);

CREATE UNIQUE INDEX IF NOT EXISTS uq_correction__reversal_journal
  ON biz.correction_record (reversal_journal_entry_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_correction__original_journal
  ON biz.correction_record (original_journal_entry_id)
  WHERE original_journal_entry_id IS NOT NULL;

REVOKE ALL ON TABLE biz.correction_record FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'momentra_projection_worker') THEN
    EXECUTE 'GRANT SELECT ON TABLE biz.correction_record TO momentra_projection_worker';
  END IF;
END $$;
