-- AMD-INV-001 / WP-P4.7 — Same-company stock transfer request lifecycle.
-- Additive only. No V103. Statutory transfer treatment remains REL-STAT-01 OPEN.

CREATE TABLE IF NOT EXISTS biz.stock_transfer (
  transfer_id UUID NOT NULL,
  company_id UUID NOT NULL,
  source_moment_id UUID NOT NULL,
  destination_moment_id UUID NOT NULL,
  product_id UUID NOT NULL,
  source_location_id UUID NOT NULL,
  destination_location_id UUID NOT NULL,
  uom_id UUID NOT NULL,
  quantity NUMERIC(18,6) NOT NULL,
  dispatched_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  received_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'REQUESTED',
  approval_request_id UUID NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_stock_transfer PRIMARY KEY (transfer_id),
  CONSTRAINT fk_xfer__company FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_xfer__src_moment FOREIGN KEY (source_moment_id) REFERENCES biz.business_moment (moment_id) ON DELETE RESTRICT,
  CONSTRAINT fk_xfer__dst_moment FOREIGN KEY (destination_moment_id) REFERENCES biz.business_moment (moment_id) ON DELETE RESTRICT,
  CONSTRAINT fk_xfer__product FOREIGN KEY (product_id) REFERENCES biz.product (product_id) ON DELETE RESTRICT,
  CONSTRAINT fk_xfer__src_loc FOREIGN KEY (source_location_id) REFERENCES biz.location (location_id) ON DELETE RESTRICT,
  CONSTRAINT fk_xfer__dst_loc FOREIGN KEY (destination_location_id) REFERENCES biz.location (location_id) ON DELETE RESTRICT,
  CONSTRAINT fk_xfer__uom FOREIGN KEY (uom_id) REFERENCES biz.unit_of_measure (uom_id) ON DELETE RESTRICT,
  CONSTRAINT ck_xfer__status CHECK (status IN (
    'REQUESTED','APPROVED','DISPATCHED','PART_RECEIVED','RECEIVED','CANCELLED'
  )),
  CONSTRAINT ck_xfer__qty CHECK (
    quantity > 0 AND dispatched_qty >= 0 AND received_qty >= 0
    AND received_qty <= dispatched_qty AND dispatched_qty <= quantity
  ),
  CONSTRAINT ck_xfer__same_company_moments CHECK (source_moment_id <> destination_moment_id OR source_location_id <> destination_location_id)
);

CREATE INDEX IF NOT EXISTS ix_stock_transfer__company ON biz.stock_transfer (company_id, status);

REVOKE ALL ON TABLE biz.stock_transfer FROM PUBLIC;
