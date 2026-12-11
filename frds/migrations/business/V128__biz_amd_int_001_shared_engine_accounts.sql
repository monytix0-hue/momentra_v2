-- AMD-INT-001 — Shared engine account roles + acquisition/clearing/correction tables.
-- Additive only. No V103. No dual-write. No legacy backfill.
-- Accounts: GRNI, INVENTORY_PENDING_RECEIPT, INVENTORY_LOSS, INVENTORY_GAIN, EXPENSE_CLEARING.

INSERT INTO biz.system_account (account_code, display_name, account_class, normal_balance)
VALUES
  ('GRNI', 'Goods Received Not Invoiced', 'LIABILITY', 'CREDIT'),
  ('INVENTORY_PENDING_RECEIPT', 'Inventory Pending Receipt', 'ASSET', 'DEBIT'),
  ('INVENTORY_LOSS', 'Inventory Loss', 'EXPENSE', 'DEBIT'),
  ('INVENTORY_GAIN', 'Inventory Gain', 'REVENUE', 'CREDIT'),
  ('EXPENSE_CLEARING', 'Expense Clearing (Restricted)', 'ASSET', 'DEBIT')
ON CONFLICT (account_code) DO NOTHING;

-- Open GRNI / pending-receipt recognition layers (source-linked)
CREATE TABLE IF NOT EXISTS biz.acquisition_recognition (
  recognition_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  recognition_kind TEXT NOT NULL,
  supplier_party_id UUID NULL,
  product_id UUID NULL,
  uom_id UUID NULL,
  currency_code TEXT NOT NULL,
  recognized_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  recognized_amount NUMERIC(19,4) NOT NULL DEFAULT 0,
  matched_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  matched_amount NUMERIC(19,4) NOT NULL DEFAULT 0,
  remaining_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  remaining_amount NUMERIC(19,4) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'OPEN',
  source_movement_id UUID NULL,
  source_document_type TEXT NULL,
  source_document_id UUID NULL,
  journal_entry_id UUID NULL,
  cost_layer_id UUID NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_acquisition_recognition PRIMARY KEY (recognition_id),
  CONSTRAINT ck_acq_recog_kind CHECK (recognition_kind IN ('GRNI', 'PENDING_RECEIPT')),
  CONSTRAINT ck_acq_recog_status CHECK (status IN ('OPEN', 'PARTIAL', 'MATCHED', 'CORRECTED', 'VOID')),
  CONSTRAINT fk_acq_recog__company FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS ix_acq_recog__company_status
  ON biz.acquisition_recognition (company_id, recognition_kind, status);

-- Explicit source-line match allocations (no silent oldest-first)
CREATE TABLE IF NOT EXISTS biz.acquisition_match_line (
  match_line_id UUID NOT NULL,
  company_id UUID NOT NULL,
  recognition_id UUID NOT NULL,
  invoice_document_id UUID NOT NULL,
  invoice_line_id UUID NOT NULL,
  matched_qty NUMERIC(18,6) NOT NULL,
  matched_amount NUMERIC(19,4) NOT NULL,
  journal_entry_id UUID NULL,
  status TEXT NOT NULL DEFAULT 'POSTED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  CONSTRAINT pk_biz_acquisition_match_line PRIMARY KEY (match_line_id),
  CONSTRAINT uq_acq_match__recog_invoice_line UNIQUE (recognition_id, invoice_line_id),
  CONSTRAINT fk_acq_match__recog FOREIGN KEY (recognition_id)
    REFERENCES biz.acquisition_recognition (recognition_id) ON DELETE RESTRICT,
  CONSTRAINT fk_acq_match__company FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT
);

-- Price adjustment evidence (immutable; does not rewrite acquisition)
CREATE TABLE IF NOT EXISTS biz.acquisition_price_adjustment (
  price_adjustment_id UUID NOT NULL,
  company_id UUID NOT NULL,
  recognition_id UUID NULL,
  invoice_document_id UUID NOT NULL,
  source_movement_id UUID NULL,
  original_amount NUMERIC(19,4) NOT NULL,
  final_amount NUMERIC(19,4) NOT NULL,
  difference_amount NUMERIC(19,4) NOT NULL,
  held_amount NUMERIC(19,4) NOT NULL DEFAULT 0,
  issued_amount NUMERIC(19,4) NOT NULL DEFAULT 0,
  other_amount NUMERIC(19,4) NOT NULL DEFAULT 0,
  issued_destination TEXT NULL,
  journal_entry_id UUID NULL,
  status TEXT NOT NULL DEFAULT 'POSTED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  CONSTRAINT pk_biz_acq_price_adj PRIMARY KEY (price_adjustment_id),
  CONSTRAINT fk_acq_price_adj__company FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT
);

-- Restricted expense → WIP allocation evidence
CREATE TABLE IF NOT EXISTS biz.expense_cost_allocation (
  allocation_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  source_journal_entry_id UUID NOT NULL,
  source_expense_amount NUMERIC(19,4) NOT NULL,
  previously_allocated_amount NUMERIC(19,4) NOT NULL DEFAULT 0,
  allocation_amount NUMERIC(19,4) NOT NULL,
  remaining_allocatable_amount NUMERIC(19,4) NOT NULL,
  currency_code TEXT NOT NULL,
  clearing_journal_entry_id UUID NOT NULL,
  wip_journal_entry_id UUID NOT NULL,
  status TEXT NOT NULL DEFAULT 'POSTED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  CONSTRAINT pk_biz_expense_cost_allocation PRIMARY KEY (allocation_id),
  CONSTRAINT fk_exp_alloc__company FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS ix_exp_alloc__source_journal
  ON biz.expense_cost_allocation (company_id, source_journal_entry_id);

-- Physical movement correction linkage
CREATE TABLE IF NOT EXISTS biz.physical_movement_correction (
  correction_id UUID NOT NULL,
  company_id UUID NOT NULL,
  original_movement_id UUID NOT NULL,
  reverse_movement_id UUID NOT NULL,
  replacement_movement_id UUID NULL,
  reason_code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'POSTED',
  journal_entry_id UUID NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  CONSTRAINT pk_biz_phys_mov_corr PRIMARY KEY (correction_id),
  CONSTRAINT uq_phys_mov_corr__original UNIQUE (original_movement_id),
  CONSTRAINT fk_phys_mov_corr__company FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT
);
