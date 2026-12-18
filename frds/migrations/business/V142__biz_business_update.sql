-- NXT-B08.2 APPROVED additive migration (A–D). Do not apply to production without ops gate.
-- Dependency B: Share update on biz schema (NXT path).
--
-- Reuse analysis: disposable still has legacy business.business_update (V005) with FKs to
-- business.company / business.business_moment_context. NXT commands use biz.*; dual-writing
-- legacy is rejected. Personal/Group collaboration.activity_* are out of scope.
-- platform notifications remain separate (D15).

CREATE TABLE IF NOT EXISTS biz.business_update (
  update_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  author_user_id UUID NOT NULL,
  body TEXT NOT NULL,
  visibility TEXT NOT NULL DEFAULT 'MOMENT_MEMBERS',
  related_record_type TEXT NULL,
  related_record_id UUID NULL,
  media_upload_id UUID NULL,
  status TEXT NOT NULL DEFAULT 'PUBLISHED',
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT pk_biz_business_update PRIMARY KEY (update_id),
  CONSTRAINT fk_business_update__company
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_business_update__company_moment
    FOREIGN KEY (company_id, moment_id) REFERENCES biz.business_moment (company_id, moment_id) ON DELETE RESTRICT,
  CONSTRAINT ck_business_update__visibility CHECK (
    visibility IN ('MOMENT_MEMBERS', 'COMPANY_MEMBERS')
  ),
  CONSTRAINT ck_business_update__status CHECK (status IN ('PUBLISHED', 'CORRECTED', 'ARCHIVED')),
  CONSTRAINT ck_business_update__body CHECK (char_length(body) BETWEEN 1 AND 8000)
);

CREATE INDEX IF NOT EXISTS ix_business_update__company_moment_created
  ON biz.business_update (company_id, moment_id, created_at DESC);

CREATE TABLE IF NOT EXISTS biz.business_update_correction (
  correction_id UUID NOT NULL,
  update_id UUID NOT NULL,
  company_id UUID NOT NULL,
  prior_body TEXT NOT NULL,
  new_body TEXT NOT NULL,
  reason TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NOT NULL,
  CONSTRAINT pk_biz_business_update_correction PRIMARY KEY (correction_id),
  CONSTRAINT fk_business_update_correction__update
    FOREIGN KEY (update_id) REFERENCES biz.business_update (update_id) ON DELETE RESTRICT,
  CONSTRAINT fk_business_update_correction__company
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT
);

-- Optional FK to platform.media_upload when attachment approved (no public URL column).
-- media_upload_id intentionally unenforced cross-schema FK in proposal; app validates COMPLETED upload ownership.
-- Backfill: none.
