-- WP-P2.6 / migration stage M3 — Shared master data foundation in schema biz.
-- Canonical source: docs/business-rebuild/p1/registries/p13/{tables,columns,relationships,constraints,indexes}.json
-- Additive only. No legacy business.* FKs. No DROP/TRUNCATE. No RLS. No V103.
-- Does not create finance/inventory/tax snapshot tables (M4+).
-- Optional entity-map tables unit_conversion + party_relationship included for CreateUnitConversion / multi-party links.

-- ---------------------------------------------------------------------------
-- biz.unit_of_measure (company_id NULL = system catalogue)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz.unit_of_measure (
  uom_id UUID NOT NULL,
  company_id UUID NULL,
  code TEXT NOT NULL,
  display_name TEXT NOT NULL,
  decimal_scale INT NOT NULL DEFAULT 6,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_unit_of_measure PRIMARY KEY (uom_id),
  CONSTRAINT fk_unit_of_measure__company_id
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT ck_unit_of_measure__scale CHECK (decimal_scale >= 0 AND decimal_scale <= 8)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_unit_of_measure__company_code
  ON biz.unit_of_measure (COALESCE(company_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(code));

CREATE INDEX IF NOT EXISTS ix_unit_of_measure__company ON biz.unit_of_measure (company_id);

-- ---------------------------------------------------------------------------
-- biz.unit_conversion (entity-table-map; CreateUnitConversion)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz.unit_conversion (
  conversion_id UUID NOT NULL,
  company_id UUID NOT NULL,
  from_uom_id UUID NOT NULL,
  to_uom_id UUID NOT NULL,
  factor NUMERIC(18, 8) NOT NULL,
  effective_from DATE NOT NULL,
  effective_to DATE NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_unit_conversion PRIMARY KEY (conversion_id),
  CONSTRAINT fk_unit_conversion__company_id
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_unit_conversion__from_uom
    FOREIGN KEY (from_uom_id) REFERENCES biz.unit_of_measure (uom_id) ON DELETE RESTRICT,
  CONSTRAINT fk_unit_conversion__to_uom
    FOREIGN KEY (to_uom_id) REFERENCES biz.unit_of_measure (uom_id) ON DELETE RESTRICT,
  CONSTRAINT ck_unit_conversion__factor CHECK (factor > 0),
  CONSTRAINT ck_unit_conversion__distinct CHECK (from_uom_id <> to_uom_id)
);

CREATE INDEX IF NOT EXISTS ix_unit_conversion__company ON biz.unit_conversion (company_id);

-- One active conversion per company pair (overlapping effective windows handled in app for P2.6).
CREATE UNIQUE INDEX IF NOT EXISTS uq_unit_conversion__company_pair
  ON biz.unit_conversion (company_id, from_uom_id, to_uom_id);

-- ---------------------------------------------------------------------------
-- biz.category
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz.category (
  category_id UUID NOT NULL,
  company_id UUID NOT NULL,
  parent_category_id UUID NULL,
  display_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_category PRIMARY KEY (category_id),
  CONSTRAINT fk_category__company_id
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT uq_category__company_category UNIQUE (company_id, category_id),
  CONSTRAINT fk_category__parent
    FOREIGN KEY (company_id, parent_category_id)
    REFERENCES biz.category (company_id, category_id) ON DELETE RESTRICT,
  CONSTRAINT ck_category__status CHECK (status IN ('ACTIVE', 'ARCHIVED')),
  CONSTRAINT ck_category__not_self CHECK (parent_category_id IS NULL OR parent_category_id <> category_id)
);

CREATE INDEX IF NOT EXISTS ix_category__company ON biz.category (company_id);
CREATE INDEX IF NOT EXISTS ix_category__company_status ON biz.category (company_id, status);
CREATE INDEX IF NOT EXISTS ix_category__parent ON biz.category (company_id, parent_category_id);

-- ---------------------------------------------------------------------------
-- biz.party
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz.party (
  party_id UUID NOT NULL,
  company_id UUID NOT NULL,
  party_kind TEXT NOT NULL,
  display_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  tax_ids_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_party PRIMARY KEY (party_id),
  CONSTRAINT fk_party__company_id
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT uq_party__company_party UNIQUE (company_id, party_id),
  CONSTRAINT ck_party__status CHECK (status IN ('ACTIVE', 'ARCHIVED')),
  CONSTRAINT ck_party__kind CHECK (
    party_kind IN (
      'CUSTOMER',
      'SUPPLIER',
      'BUYER',
      'VENDOR',
      'CLIENT',
      'AGENCY',
      'PRINCIPAL',
      'JOB_WORKER',
      'OTHER'
    )
  )
);

CREATE INDEX IF NOT EXISTS ix_party__company_kind ON biz.party (company_id, party_kind, status);
CREATE INDEX IF NOT EXISTS ix_party__company ON biz.party (company_id);
CREATE INDEX IF NOT EXISTS ix_party__company_status ON biz.party (company_id, status);

-- ---------------------------------------------------------------------------
-- biz.party_relationship (entity-table-map; multi-party / agency links)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz.party_relationship (
  relationship_id UUID NOT NULL,
  company_id UUID NOT NULL,
  from_party_id UUID NOT NULL,
  to_party_id UUID NOT NULL,
  relationship_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  is_agency_or_consignment BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_party_relationship PRIMARY KEY (relationship_id),
  CONSTRAINT fk_party_relationship__company_id
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_party_relationship__from
    FOREIGN KEY (company_id, from_party_id)
    REFERENCES biz.party (company_id, party_id) ON DELETE RESTRICT,
  CONSTRAINT fk_party_relationship__to
    FOREIGN KEY (company_id, to_party_id)
    REFERENCES biz.party (company_id, party_id) ON DELETE RESTRICT,
  CONSTRAINT ck_party_relationship__status CHECK (status IN ('ACTIVE', 'ARCHIVED')),
  CONSTRAINT ck_party_relationship__distinct CHECK (from_party_id <> to_party_id),
  CONSTRAINT uq_party_relationship__pair_type UNIQUE (company_id, from_party_id, to_party_id, relationship_type)
);

CREATE INDEX IF NOT EXISTS ix_party_relationship__company ON biz.party_relationship (company_id);
CREATE INDEX IF NOT EXISTS ix_party_relationship__company_status ON biz.party_relationship (company_id, status);

-- ---------------------------------------------------------------------------
-- biz.location
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz.location (
  location_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NULL,
  display_name TEXT NOT NULL,
  location_kind TEXT NOT NULL,
  tax_registration_id UUID NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_location PRIMARY KEY (location_id),
  CONSTRAINT fk_location__company_id
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT uq_location__company_location UNIQUE (company_id, location_id),
  CONSTRAINT fk_location__moment
    FOREIGN KEY (company_id, moment_id)
    REFERENCES biz.business_moment (company_id, moment_id) ON DELETE RESTRICT,
  CONSTRAINT ck_location__status CHECK (status IN ('ACTIVE', 'ARCHIVED')),
  CONSTRAINT ck_location__kind CHECK (
    location_kind IN ('STORE', 'WAREHOUSE', 'FACTORY', 'OFFICE', 'YARD', 'OTHER')
  )
);

CREATE INDEX IF NOT EXISTS ix_location__company ON biz.location (company_id, status);
CREATE INDEX IF NOT EXISTS ix_location__company_status ON biz.location (company_id, status);
CREATE INDEX IF NOT EXISTS ix_location__moment_created ON biz.location (moment_id, created_at);

-- ---------------------------------------------------------------------------
-- biz.channel
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz.channel (
  channel_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NULL,
  display_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_channel PRIMARY KEY (channel_id),
  CONSTRAINT fk_channel__company_id
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT uq_channel__company_channel UNIQUE (company_id, channel_id),
  CONSTRAINT fk_channel__moment
    FOREIGN KEY (company_id, moment_id)
    REFERENCES biz.business_moment (company_id, moment_id) ON DELETE RESTRICT,
  CONSTRAINT ck_channel__status CHECK (status IN ('ACTIVE', 'ARCHIVED'))
);

CREATE INDEX IF NOT EXISTS ix_channel__company ON biz.channel (company_id);
CREATE INDEX IF NOT EXISTS ix_channel__company_status ON biz.channel (company_id, status);
CREATE INDEX IF NOT EXISTS ix_channel__moment_created ON biz.channel (moment_id, created_at);

-- ---------------------------------------------------------------------------
-- biz.product
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz.product (
  product_id UUID NOT NULL,
  company_id UUID NOT NULL,
  sku_code TEXT NULL,
  display_name TEXT NOT NULL,
  product_kind TEXT NOT NULL,
  category_id UUID NULL,
  base_uom_id UUID NOT NULL,
  tax_classification_id UUID NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  attributes_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_product PRIMARY KEY (product_id),
  CONSTRAINT fk_product__company_id
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT uq_product__company_product UNIQUE (company_id, product_id),
  CONSTRAINT fk_product__category
    FOREIGN KEY (company_id, category_id)
    REFERENCES biz.category (company_id, category_id) ON DELETE RESTRICT,
  CONSTRAINT fk_product__base_uom
    FOREIGN KEY (base_uom_id) REFERENCES biz.unit_of_measure (uom_id) ON DELETE RESTRICT,
  CONSTRAINT ck_product__kind CHECK (
    product_kind IN ('FINISHED', 'MATERIAL', 'SERVICE', 'SEMI_FINISHED', 'OTHER')
  ),
  CONSTRAINT ck_product__status CHECK (status IN ('ACTIVE', 'ARCHIVED'))
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_product__company_sku_active
  ON biz.product (company_id, lower(sku_code))
  WHERE sku_code IS NOT NULL AND status = 'ACTIVE';

CREATE INDEX IF NOT EXISTS ix_product__company_name ON biz.product (company_id, display_name);
CREATE INDEX IF NOT EXISTS ix_product__sku ON biz.product (company_id, sku_code);
CREATE INDEX IF NOT EXISTS ix_product__company ON biz.product (company_id);
CREATE INDEX IF NOT EXISTS ix_product__company_status ON biz.product (company_id, status);

-- ---------------------------------------------------------------------------
-- System UOM seed (idempotent) — PCS/KG/G/L/ML/M/CM/BOX/HR
-- ---------------------------------------------------------------------------
INSERT INTO biz.unit_of_measure (uom_id, company_id, code, display_name, decimal_scale)
VALUES
  ('11111111-1111-4111-8111-111111111101', NULL, 'PCS', 'Piece', 0),
  ('11111111-1111-4111-8111-111111111102', NULL, 'KG', 'Kilogram', 6),
  ('11111111-1111-4111-8111-111111111103', NULL, 'G', 'Gram', 6),
  ('11111111-1111-4111-8111-111111111104', NULL, 'L', 'Litre', 6),
  ('11111111-1111-4111-8111-111111111105', NULL, 'ML', 'Millilitre', 6),
  ('11111111-1111-4111-8111-111111111106', NULL, 'M', 'Metre', 6),
  ('11111111-1111-4111-8111-111111111107', NULL, 'CM', 'Centimetre', 6),
  ('11111111-1111-4111-8111-111111111108', NULL, 'BOX', 'Box', 0),
  ('11111111-1111-4111-8111-111111111109', NULL, 'HR', 'Hour', 4)
ON CONFLICT (uom_id) DO NOTHING;

-- Privilege posture consistent with V106/V107 (no PUBLIC table access).
REVOKE ALL ON TABLE
  biz.unit_of_measure,
  biz.unit_conversion,
  biz.category,
  biz.party,
  biz.party_relationship,
  biz.location,
  biz.channel,
  biz.product
FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'momentra_projection_worker') THEN
    EXECUTE 'GRANT SELECT ON TABLE
      biz.unit_of_measure,
      biz.unit_conversion,
      biz.category,
      biz.party,
      biz.party_relationship,
      biz.location,
      biz.channel,
      biz.product
    TO momentra_projection_worker';
  END IF;
END $$;
