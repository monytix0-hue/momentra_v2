-- NXT-B08.2 APPROVED additive migration (A–D). Do not apply to production without ops gate.
-- Dependency C: Document Center index over existing platform.media_upload.
-- Does not invent statutory invoices; no unrestricted public URLs.

CREATE TABLE IF NOT EXISTS biz.document_registry (
  document_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  category_code TEXT NOT NULL,
  title TEXT NOT NULL,
  media_upload_id UUID NOT NULL,
  source_record_type TEXT NULL,
  source_record_id UUID NULL,
  content_type TEXT NULL,
  size_bytes BIGINT NULL,
  checksum_sha256 TEXT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  retention_until DATE NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  archived_at TIMESTAMPTZ NULL,
  CONSTRAINT pk_biz_document_registry PRIMARY KEY (document_id),
  CONSTRAINT fk_document_registry__company
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_document_registry__company_moment
    FOREIGN KEY (company_id, moment_id) REFERENCES biz.business_moment (company_id, moment_id) ON DELETE RESTRICT,
  CONSTRAINT uq_document_registry__media UNIQUE (media_upload_id),
  CONSTRAINT ck_document_registry__status CHECK (status IN ('ACTIVE', 'ARCHIVED', 'DELETED')),
  CONSTRAINT ck_document_registry__category CHECK (
    category_code IN (
      'TRANSACTION', 'INVOICE_SUPPORT', 'PURCHASE', 'RECEIPT', 'TAX',
      'PRODUCTION', 'CAMPAIGN_CREATIVE', 'APPROVAL_EVIDENCE', 'OTHER'
    )
  )
);

CREATE INDEX IF NOT EXISTS ix_document_registry__company_moment_category
  ON biz.document_registry (company_id, moment_id, category_code, status);
CREATE INDEX IF NOT EXISTS ix_document_registry__source
  ON biz.document_registry (source_record_type, source_record_id)
  WHERE source_record_id IS NOT NULL;

-- Storage bytes remain in platform.media_upload (bucket + object_key). Registry never stores raw URLs.
-- Backfill: optional later from known expense attachments — not required for Phase 1.
