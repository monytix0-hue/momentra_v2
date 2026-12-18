-- AMD-INV-001 / WP-P4.2 — Shared inventory movement ledger + balance projection (quantity infrastructure).
-- Additive only. No cost_layer / reservations / valued opening journals in this migration.
-- Valued RecordOpeningStock remains blocked until WP-P4.3 + JT_OPENING_STOCK wiring.

CREATE TABLE IF NOT EXISTS biz.inventory_movement (
  movement_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  movement_type TEXT NOT NULL,
  product_id UUID NOT NULL,
  location_id UUID NOT NULL,
  owner_kind TEXT NOT NULL DEFAULT 'COMPANY',
  owner_party_id UUID NULL,
  custodian_kind TEXT NOT NULL DEFAULT 'COMPANY',
  custodian_party_id UUID NULL,
  condition_code TEXT NOT NULL DEFAULT 'USABLE',
  lot_code TEXT NULL,
  quantity NUMERIC(18,6) NOT NULL,
  uom_id UUID NOT NULL,
  conversion_snapshot_json JSONB NULL,
  source_document_type TEXT NULL,
  source_document_id UUID NULL,
  source_line_id UUID NULL,
  reservation_id UUID NULL,
  correction_of_movement_id UUID NULL,
  valuation_status TEXT NOT NULL DEFAULT 'QUANTITY_ONLY',
  idempotency_key TEXT NULL,
  business_effective_on DATE NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT pk_biz_inventory_movement PRIMARY KEY (movement_id),
  CONSTRAINT fk_inv_move__company
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_inv_move__moment
    FOREIGN KEY (moment_id) REFERENCES biz.business_moment (moment_id) ON DELETE RESTRICT,
  CONSTRAINT fk_inv_move__product
    FOREIGN KEY (product_id) REFERENCES biz.product (product_id) ON DELETE RESTRICT,
  CONSTRAINT fk_inv_move__location
    FOREIGN KEY (location_id) REFERENCES biz.location (location_id) ON DELETE RESTRICT,
  CONSTRAINT fk_inv_move__uom
    FOREIGN KEY (uom_id) REFERENCES biz.unit_of_measure (uom_id) ON DELETE RESTRICT,
  CONSTRAINT fk_inv_move__correction
    FOREIGN KEY (correction_of_movement_id) REFERENCES biz.inventory_movement (movement_id) ON DELETE RESTRICT,
  CONSTRAINT ck_inv_move__quantity_nonzero CHECK (quantity <> 0),
  CONSTRAINT ck_inv_move__owner_kind CHECK (owner_kind IN ('COMPANY','CUSTOMER','SUPPLIER','OTHER')),
  CONSTRAINT ck_inv_move__custodian_kind CHECK (custodian_kind IN ('COMPANY','CUSTOMER','SUPPLIER','OTHER')),
  CONSTRAINT ck_inv_move__condition CHECK (condition_code IN ('USABLE','DAMAGED','REJECTED')),
  CONSTRAINT ck_inv_move__valuation CHECK (
    valuation_status IN ('QUANTITY_ONLY','UNKNOWN_COST','KNOWN_COST_PENDING','JOURNAL_BACKED')
  ),
  CONSTRAINT ck_inv_move__movement_type CHECK (
    movement_type IN (
      'OPENING',
      'PURCHASE_RECEIPT',
      'SALE_ISSUE',
      'PRODUCTION_CONSUME',
      'PRODUCTION_OUTPUT',
      'PACK_CONVERSION_OUT',
      'PACK_CONVERSION_IN',
      'REWORK',
      'RETURN_IN',
      'RETURN_OUT',
      'ADJUSTMENT',
      'TRANSFER_OUT',
      'TRANSFER_IN',
      'IN_TRANSIT',
      'CUSTODY_DISPATCH',
      'CUSTODY_RECEIPT',
      'CORRECTION',
      'UNUSED_RETURN'
    )
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_inv_move__idempotency
  ON biz.inventory_movement (company_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_inv_move__source_line
  ON biz.inventory_movement (company_id, source_document_type, source_document_id, source_line_id)
  WHERE source_document_type IS NOT NULL AND source_document_id IS NOT NULL AND source_line_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS ix_inv_move__balance
  ON biz.inventory_movement (company_id, product_id, location_id, owner_kind, condition_code);

CREATE INDEX IF NOT EXISTS ix_inv_move__source
  ON biz.inventory_movement (source_document_type, source_document_id);

CREATE INDEX IF NOT EXISTS ix_inventory_movement__company
  ON biz.inventory_movement (company_id);

CREATE INDEX IF NOT EXISTS ix_inventory_movement__moment_created
  ON biz.inventory_movement (moment_id, created_at);

CREATE TABLE IF NOT EXISTS biz.inventory_balance (
  balance_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NULL,
  product_id UUID NOT NULL,
  location_id UUID NOT NULL,
  owner_kind TEXT NOT NULL,
  owner_party_id UUID NULL,
  condition_code TEXT NOT NULL DEFAULT 'USABLE',
  lot_code TEXT NULL,
  on_hand_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  reserved_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  held_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  in_transit_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  available_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  version BIGINT NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT pk_biz_inventory_balance PRIMARY KEY (balance_id),
  CONSTRAINT fk_inv_bal__company
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_inv_bal__product
    FOREIGN KEY (product_id) REFERENCES biz.product (product_id) ON DELETE RESTRICT,
  CONSTRAINT fk_inv_bal__location
    FOREIGN KEY (location_id) REFERENCES biz.location (location_id) ON DELETE RESTRICT,
  CONSTRAINT ck_inv_bal__owner_kind CHECK (owner_kind IN ('COMPANY','CUSTOMER','SUPPLIER','OTHER')),
  CONSTRAINT ck_inv_bal__condition CHECK (condition_code IN ('USABLE','DAMAGED','REJECTED')),
  CONSTRAINT ck_inv_bal__on_hand_nonneg CHECK (on_hand_qty >= 0),
  CONSTRAINT ck_inv_bal__reserved_nonneg CHECK (reserved_qty >= 0),
  CONSTRAINT ck_inv_bal__available_nonneg CHECK (available_qty >= 0),
  CONSTRAINT ck_inv_bal__in_transit_nonneg CHECK (in_transit_qty >= 0),
  CONSTRAINT ck_inv_bal__held_nonneg CHECK (held_qty >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_inv_bal__key
  ON biz.inventory_balance (
    company_id,
    product_id,
    location_id,
    owner_kind,
    COALESCE(owner_party_id, '00000000-0000-0000-0000-000000000000'::uuid),
    condition_code,
    COALESCE(lot_code, '')
  );

CREATE INDEX IF NOT EXISTS ix_inventory_balance__company
  ON biz.inventory_balance (company_id);

REVOKE ALL ON TABLE biz.inventory_movement FROM PUBLIC;
REVOKE ALL ON TABLE biz.inventory_balance FROM PUBLIC;
