-- AMD-INV-001 / WP-P4.5 — Quotation + commercial order commitments (no automatic financial/stock posting).
-- Additive only. No V103.

CREATE TABLE IF NOT EXISTS biz.quotation (
  quotation_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  party_id UUID NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT',
  current_version_no INT NOT NULL DEFAULT 1,
  txn_currency_code CHAR(3) NOT NULL,
  expires_at TIMESTAMPTZ NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_quotation PRIMARY KEY (quotation_id),
  CONSTRAINT fk_quotation__company FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_quotation__moment FOREIGN KEY (moment_id) REFERENCES biz.business_moment (moment_id) ON DELETE RESTRICT,
  CONSTRAINT fk_quotation__party FOREIGN KEY (party_id) REFERENCES biz.party (party_id) ON DELETE RESTRICT,
  CONSTRAINT ck_quotation__status CHECK (status IN (
    'DRAFT','ISSUED','ACCEPTED','PARTIALLY_CONVERTED','FULLY_CONVERTED','EXPIRED','CANCELLED','SUPERSEDED'
  ))
);

CREATE TABLE IF NOT EXISTS biz.quotation_version (
  quotation_version_id UUID NOT NULL,
  quotation_id UUID NOT NULL,
  company_id UUID NOT NULL,
  version_no INT NOT NULL,
  payload_hash TEXT NOT NULL,
  issued_at TIMESTAMPTZ NULL,
  totals_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_quotation_version PRIMARY KEY (quotation_version_id),
  CONSTRAINT fk_qv__quotation FOREIGN KEY (quotation_id) REFERENCES biz.quotation (quotation_id) ON DELETE RESTRICT,
  CONSTRAINT fk_qv__company FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT uq_qv__quotation_version UNIQUE (quotation_id, version_no)
);

CREATE TABLE IF NOT EXISTS biz.quotation_line (
  quotation_line_id UUID NOT NULL,
  quotation_version_id UUID NOT NULL,
  company_id UUID NOT NULL,
  line_no INT NOT NULL,
  product_id UUID NOT NULL,
  quantity NUMERIC(18,6) NOT NULL,
  converted_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  uom_id UUID NOT NULL,
  unit_price_txn NUMERIC(19,4) NULL,
  CONSTRAINT pk_biz_quotation_line PRIMARY KEY (quotation_line_id),
  CONSTRAINT fk_ql__version FOREIGN KEY (quotation_version_id) REFERENCES biz.quotation_version (quotation_version_id) ON DELETE RESTRICT,
  CONSTRAINT fk_ql__company FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_ql__product FOREIGN KEY (product_id) REFERENCES biz.product (product_id) ON DELETE RESTRICT,
  CONSTRAINT fk_ql__uom FOREIGN KEY (uom_id) REFERENCES biz.unit_of_measure (uom_id) ON DELETE RESTRICT,
  CONSTRAINT ck_ql__qty CHECK (quantity > 0 AND converted_qty >= 0 AND converted_qty <= quantity),
  CONSTRAINT uq_ql__line UNIQUE (quotation_version_id, line_no)
);

CREATE TABLE IF NOT EXISTS biz.commercial_order (
  order_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  order_side TEXT NOT NULL,
  party_id UUID NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN',
  txn_currency_code CHAR(3) NOT NULL,
  source_quotation_id UUID NULL,
  source_quotation_version_id UUID NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_commercial_order PRIMARY KEY (order_id),
  CONSTRAINT fk_order__company FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_order__moment FOREIGN KEY (moment_id) REFERENCES biz.business_moment (moment_id) ON DELETE RESTRICT,
  CONSTRAINT fk_order__party FOREIGN KEY (party_id) REFERENCES biz.party (party_id) ON DELETE RESTRICT,
  CONSTRAINT fk_order__quotation FOREIGN KEY (source_quotation_id) REFERENCES biz.quotation (quotation_id) ON DELETE RESTRICT,
  CONSTRAINT ck_order__side CHECK (order_side IN ('CUSTOMER','SUPPLIER')),
  CONSTRAINT ck_order__status CHECK (status IN (
    'OPEN','PARTIALLY_INVOICED','PARTIALLY_FULFILLED','PARTIALLY_RECEIVED','CLOSED','CANCELLED'
  ))
);

CREATE TABLE IF NOT EXISTS biz.order_line (
  order_line_id UUID NOT NULL,
  order_id UUID NOT NULL,
  company_id UUID NOT NULL,
  line_no INT NOT NULL,
  product_id UUID NOT NULL,
  uom_id UUID NOT NULL,
  ordered_qty NUMERIC(18,6) NOT NULL,
  invoiced_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  received_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  dispatched_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  delivered_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  returned_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  cancelled_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  source_quotation_line_id UUID NULL,
  version BIGINT NOT NULL DEFAULT 1,
  CONSTRAINT pk_biz_order_line PRIMARY KEY (order_line_id),
  CONSTRAINT fk_ol__order FOREIGN KEY (order_id) REFERENCES biz.commercial_order (order_id) ON DELETE RESTRICT,
  CONSTRAINT fk_ol__company FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_ol__product FOREIGN KEY (product_id) REFERENCES biz.product (product_id) ON DELETE RESTRICT,
  CONSTRAINT fk_ol__uom FOREIGN KEY (uom_id) REFERENCES biz.unit_of_measure (uom_id) ON DELETE RESTRICT,
  CONSTRAINT ck_ol__qty CHECK (ordered_qty > 0),
  CONSTRAINT uq_ol__line UNIQUE (order_id, line_no)
);

CREATE INDEX IF NOT EXISTS ix_quotation__company_moment ON biz.quotation (company_id, moment_id);
CREATE INDEX IF NOT EXISTS ix_commercial_order__company_moment ON biz.commercial_order (company_id, moment_id);

REVOKE ALL ON TABLE biz.quotation FROM PUBLIC;
REVOKE ALL ON TABLE biz.quotation_version FROM PUBLIC;
REVOKE ALL ON TABLE biz.quotation_line FROM PUBLIC;
REVOKE ALL ON TABLE biz.commercial_order FROM PUBLIC;
REVOKE ALL ON TABLE biz.order_line FROM PUBLIC;
