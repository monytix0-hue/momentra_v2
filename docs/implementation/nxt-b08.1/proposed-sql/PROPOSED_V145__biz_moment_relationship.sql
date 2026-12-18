-- PROPOSAL ONLY — NXT-B08.1 — DO NOT APPLY
-- Dependency E: generic Connected Moments links (OPTIONAL Phase 1).
-- Operational STOCK_TRANSFER edges already live via biz.stock_transfer (V127) — reuse; do not duplicate.
-- This table is for approved non-financial relationships only (e.g. OBSERVATION_LINK, CATALOGUE_SHARE).

CREATE TABLE IF NOT EXISTS biz.moment_relationship (
  relationship_id UUID NOT NULL,
  company_id UUID NOT NULL,
  source_moment_id UUID NOT NULL,
  destination_moment_id UUID NOT NULL,
  relationship_type TEXT NOT NULL,
  related_record_type TEXT NULL,
  related_record_id UUID NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  archived_at TIMESTAMPTZ NULL,
  CONSTRAINT pk_biz_moment_relationship PRIMARY KEY (relationship_id),
  CONSTRAINT fk_moment_relationship__company
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_moment_relationship__source
    FOREIGN KEY (company_id, source_moment_id)
      REFERENCES biz.business_moment (company_id, moment_id) ON DELETE RESTRICT,
  CONSTRAINT fk_moment_relationship__destination
    FOREIGN KEY (company_id, destination_moment_id)
      REFERENCES biz.business_moment (company_id, moment_id) ON DELETE RESTRICT,
  CONSTRAINT ck_moment_relationship__distinct CHECK (source_moment_id <> destination_moment_id),
  CONSTRAINT ck_moment_relationship__status CHECK (status IN ('ACTIVE', 'ARCHIVED')),
  CONSTRAINT ck_moment_relationship__type CHECK (
    relationship_type IN ('OBSERVATION_LINK', 'CATALOGUE_SHARE', 'OPERATIONAL_REFERENCE')
  ),
  CONSTRAINT uq_moment_relationship__edge UNIQUE (
    company_id, source_moment_id, destination_moment_id, relationship_type, related_record_id
  )
);

CREATE INDEX IF NOT EXISTS ix_moment_relationship__source
  ON biz.moment_relationship (company_id, source_moment_id, status);
CREATE INDEX IF NOT EXISTS ix_moment_relationship__destination
  ON biz.moment_relationship (company_id, destination_moment_id, status);

-- Invariant: creating a row MUST NOT invent journal/inventory/settlement posts.
