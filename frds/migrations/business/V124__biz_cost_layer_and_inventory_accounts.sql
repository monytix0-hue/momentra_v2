-- AMD-INV-001 / WP-P4.3 — FIFO cost_layer + INVENTORY/WIP system accounts.
-- EXPENSE_CLEARING intentionally not seeded (lifecycle incomplete).
-- Additive only. No V103.

INSERT INTO biz.system_account (account_code, display_name, account_class, normal_balance)
VALUES
  ('INVENTORY', 'Inventory', 'ASSET', 'DEBIT'),
  ('WIP', 'Work in Progress', 'ASSET', 'DEBIT')
ON CONFLICT (account_code) DO NOTHING;

CREATE TABLE IF NOT EXISTS biz.cost_layer (
  cost_layer_id UUID NOT NULL,
  company_id UUID NOT NULL,
  product_id UUID NOT NULL,
  location_id UUID NOT NULL,
  owner_kind TEXT NOT NULL DEFAULT 'COMPANY',
  original_qty NUMERIC(18,6) NOT NULL,
  remaining_qty NUMERIC(18,6) NOT NULL,
  unit_cost_base NUMERIC(19,4) NULL,
  currency_code TEXT NULL,
  cost_status TEXT NOT NULL DEFAULT 'KNOWN',
  source_movement_id UUID NOT NULL,
  received_at TIMESTAMPTZ NOT NULL,
  fifo_seq BIGINT NULL,
  consumed_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  source_transfer_id UUID NULL,
  return_of_cost_layer_id UUID NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_cost_layer PRIMARY KEY (cost_layer_id),
  CONSTRAINT fk_cost_layer__company
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_cost_layer__product
    FOREIGN KEY (product_id) REFERENCES biz.product (product_id) ON DELETE RESTRICT,
  CONSTRAINT fk_cost_layer__location
    FOREIGN KEY (location_id) REFERENCES biz.location (location_id) ON DELETE RESTRICT,
  CONSTRAINT fk_cost_layer__source_movement
    FOREIGN KEY (source_movement_id) REFERENCES biz.inventory_movement (movement_id) ON DELETE RESTRICT,
  CONSTRAINT fk_cost_layer__return_of
    FOREIGN KEY (return_of_cost_layer_id) REFERENCES biz.cost_layer (cost_layer_id) ON DELETE RESTRICT,
  CONSTRAINT ck_cost_layer__owner_kind CHECK (owner_kind IN ('COMPANY','CUSTOMER','SUPPLIER','OTHER')),
  CONSTRAINT ck_cost_layer__cost_status CHECK (cost_status IN ('KNOWN','UNKNOWN_COST')),
  CONSTRAINT ck_cost_layer__qty_bounds CHECK (
    original_qty > 0 AND remaining_qty >= 0 AND remaining_qty <= original_qty AND consumed_qty >= 0
  ),
  CONSTRAINT ck_cost_layer__known_has_cost CHECK (
    (cost_status = 'KNOWN' AND unit_cost_base IS NOT NULL AND unit_cost_base >= 0 AND currency_code IS NOT NULL)
    OR (cost_status = 'UNKNOWN_COST' AND unit_cost_base IS NULL)
  ),
  CONSTRAINT ck_cost_layer__company_owned_only CHECK (
    owner_kind = 'COMPANY' OR cost_status = 'UNKNOWN_COST'
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_cost_layer__source_movement
  ON biz.cost_layer (source_movement_id);

CREATE INDEX IF NOT EXISTS ix_cost_layer__fifo
  ON biz.cost_layer (company_id, product_id, location_id, owner_kind, received_at, fifo_seq, cost_layer_id)
  WHERE remaining_qty > 0 AND owner_kind = 'COMPANY';

CREATE TABLE IF NOT EXISTS biz.cost_consumption (
  cost_consumption_id UUID NOT NULL,
  company_id UUID NOT NULL,
  cost_layer_id UUID NOT NULL,
  movement_id UUID NOT NULL,
  quantity NUMERIC(18,6) NOT NULL,
  cost_base NUMERIC(19,4) NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT pk_biz_cost_consumption PRIMARY KEY (cost_consumption_id),
  CONSTRAINT fk_cost_consumption__company
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_cost_consumption__layer
    FOREIGN KEY (cost_layer_id) REFERENCES biz.cost_layer (cost_layer_id) ON DELETE RESTRICT,
  CONSTRAINT fk_cost_consumption__movement
    FOREIGN KEY (movement_id) REFERENCES biz.inventory_movement (movement_id) ON DELETE RESTRICT,
  CONSTRAINT ck_cost_consumption__qty CHECK (quantity > 0)
);

CREATE INDEX IF NOT EXISTS ix_cost_consumption__layer
  ON biz.cost_consumption (cost_layer_id);

REVOKE ALL ON TABLE biz.cost_layer FROM PUBLIC;
REVOKE ALL ON TABLE biz.cost_consumption FROM PUBLIC;
