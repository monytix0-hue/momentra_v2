-- AMD-INV-001 / WP-P4.4 — stock_reservation lifecycle (availability only; no COGS/revenue).
-- Additive only. No V103.

CREATE TABLE IF NOT EXISTS biz.stock_reservation (
  reservation_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  product_id UUID NOT NULL,
  location_id UUID NOT NULL,
  uom_id UUID NOT NULL,
  owner_kind TEXT NOT NULL DEFAULT 'COMPANY',
  owner_party_id UUID NULL,
  condition_code TEXT NOT NULL DEFAULT 'USABLE',
  quantity NUMERIC(18,6) NOT NULL,
  consumed_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  released_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  source_document_type TEXT NOT NULL,
  source_document_id UUID NOT NULL,
  expires_at TIMESTAMPTZ NULL,
  idempotency_key TEXT NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_stock_reservation PRIMARY KEY (reservation_id),
  CONSTRAINT fk_stock_res__company
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_stock_res__moment
    FOREIGN KEY (moment_id) REFERENCES biz.business_moment (moment_id) ON DELETE RESTRICT,
  CONSTRAINT fk_stock_res__product
    FOREIGN KEY (product_id) REFERENCES biz.product (product_id) ON DELETE RESTRICT,
  CONSTRAINT fk_stock_res__location
    FOREIGN KEY (location_id) REFERENCES biz.location (location_id) ON DELETE RESTRICT,
  CONSTRAINT fk_stock_res__uom
    FOREIGN KEY (uom_id) REFERENCES biz.unit_of_measure (uom_id) ON DELETE RESTRICT,
  CONSTRAINT ck_stock_res__owner_kind CHECK (owner_kind IN ('COMPANY','CUSTOMER','SUPPLIER','OTHER')),
  CONSTRAINT ck_stock_res__condition CHECK (condition_code IN ('USABLE','DAMAGED','REJECTED')),
  CONSTRAINT ck_stock_res__status CHECK (status IN ('ACTIVE','CONSUMED','RELEASED')),
  CONSTRAINT ck_stock_res__qty CHECK (
    quantity > 0
    AND consumed_qty >= 0
    AND released_qty >= 0
    AND (consumed_qty + released_qty) <= quantity
  ),
  CONSTRAINT ck_stock_res__usable_only CHECK (condition_code = 'USABLE'),
  CONSTRAINT ck_stock_res__company_owned CHECK (owner_kind = 'COMPANY')
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_stock_res__idempotency
  ON biz.stock_reservation (company_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS ix_stock_res__balance
  ON biz.stock_reservation (company_id, product_id, location_id, status)
  WHERE status = 'ACTIVE';

CREATE INDEX IF NOT EXISTS ix_stock_res__source
  ON biz.stock_reservation (company_id, source_document_type, source_document_id);

REVOKE ALL ON TABLE biz.stock_reservation FROM PUBLIC;
