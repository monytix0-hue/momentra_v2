-- V138: Community money ledger columns on collaboration.group_record.
-- Additive. Tracks reversal lineage (reversed_record_id), minor-unit amounts,
-- currency, and posting/reversal timestamps for Fund/Fee/Claim money records.
-- Reversal keeps the original row (status REVERSED); a new REVERSAL row links
-- back via source_contribution_id / reversed_record_id. Never deletes money rows.

ALTER TABLE collaboration.group_record
  ADD COLUMN IF NOT EXISTS source_contribution_id UUID,
  ADD COLUMN IF NOT EXISTS reversed_record_id UUID
    REFERENCES collaboration.group_record(group_record_id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS minor_unit_amount BIGINT,
  ADD COLUMN IF NOT EXISTS currency_code CHAR(3)
    CHECK (currency_code IS NULL OR currency_code ~ '^[A-Z]{3}$'),
  ADD COLUMN IF NOT EXISTS posted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reversed_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS ix_group_record__reversed_record
  ON collaboration.group_record(reversed_record_id) WHERE reversed_record_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_group_record__source_contribution
  ON collaboration.group_record(source_contribution_id) WHERE source_contribution_id IS NOT NULL;

COMMENT ON COLUMN collaboration.group_record.source_contribution_id IS
  'For a REVERSAL row, the contribution/fund/fee/claim record being reversed.';
COMMENT ON COLUMN collaboration.group_record.reversed_record_id IS
  'Self-referential: the REVERSAL row that reversed this record (reverse-never-delete lineage).';
COMMENT ON COLUMN collaboration.group_record.minor_unit_amount IS
  'Money amount in minor units (e.g. paise for INR), the authoritative ledger value.';
COMMENT ON COLUMN collaboration.group_record.currency_code IS
  'ISO 4217 currency code for money records (funds/fees/claims).';
COMMENT ON COLUMN collaboration.group_record.posted_at IS
  'When a money record moved from PENDING to POSTED.';
COMMENT ON COLUMN collaboration.group_record.reversed_at IS
  'When a money record was reversed (reverse-never-delete).';
