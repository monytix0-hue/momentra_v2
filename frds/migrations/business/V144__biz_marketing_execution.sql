-- NXT-B08.2 APPROVED additive migration (A–D). Do not apply to production without ops gate.
-- Dependency D: Marketing creative / calendar / activity / observed results.
-- Client vs Own eligibility enforced in commands (moment_type), not separate tables.
-- Results NEVER post journals, obligations, inventory, or settlements.

CREATE TABLE IF NOT EXISTS biz.campaign_creative (
  creative_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  title TEXT NOT NULL,
  channel_code TEXT NULL,
  deliverable_status TEXT NOT NULL DEFAULT 'DRAFT',
  media_upload_id UUID NULL,
  approval_request_id UUID NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_campaign_creative PRIMARY KEY (creative_id),
  CONSTRAINT fk_campaign_creative__company_moment
    FOREIGN KEY (company_id, moment_id) REFERENCES biz.business_moment (company_id, moment_id) ON DELETE RESTRICT,
  CONSTRAINT ck_campaign_creative__status CHECK (
    deliverable_status IN ('DRAFT', 'IN_REVIEW', 'APPROVED', 'REJECTED', 'ARCHIVED')
  )
);

CREATE INDEX IF NOT EXISTS ix_campaign_creative__moment
  ON biz.campaign_creative (company_id, moment_id, deliverable_status);

CREATE TABLE IF NOT EXISTS biz.campaign_calendar_entry (
  calendar_entry_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  title TEXT NOT NULL,
  entry_date DATE NOT NULL,
  channel_code TEXT NULL,
  creative_id UUID NULL,
  status TEXT NOT NULL DEFAULT 'PLANNED',
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_campaign_calendar_entry PRIMARY KEY (calendar_entry_id),
  CONSTRAINT fk_campaign_calendar__company_moment
    FOREIGN KEY (company_id, moment_id) REFERENCES biz.business_moment (company_id, moment_id) ON DELETE RESTRICT,
  CONSTRAINT fk_campaign_calendar__creative
    FOREIGN KEY (creative_id) REFERENCES biz.campaign_creative (creative_id) ON DELETE RESTRICT,
  CONSTRAINT ck_campaign_calendar__status CHECK (
    status IN ('PLANNED', 'SCHEDULED', 'DELIVERED', 'CANCELLED')
  )
);

CREATE INDEX IF NOT EXISTS ix_campaign_calendar__moment_date
  ON biz.campaign_calendar_entry (company_id, moment_id, entry_date);

CREATE TABLE IF NOT EXISTS biz.campaign_activity (
  activity_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  activity_type TEXT NOT NULL,
  title TEXT NOT NULL,
  notes TEXT NULL,
  occurred_on DATE NOT NULL,
  creative_id UUID NULL,
  calendar_entry_id UUID NULL,
  status TEXT NOT NULL DEFAULT 'RECORDED',
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_campaign_activity PRIMARY KEY (activity_id),
  CONSTRAINT fk_campaign_activity__company_moment
    FOREIGN KEY (company_id, moment_id) REFERENCES biz.business_moment (company_id, moment_id) ON DELETE RESTRICT,
  CONSTRAINT ck_campaign_activity__status CHECK (status IN ('RECORDED', 'CORRECTED', 'ARCHIVED'))
);

CREATE INDEX IF NOT EXISTS ix_campaign_activity__moment_date
  ON biz.campaign_activity (company_id, moment_id, occurred_on);

CREATE TABLE IF NOT EXISTS biz.campaign_result (
  result_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  metric_code TEXT NOT NULL,
  metric_unit TEXT NOT NULL,
  observed_value NUMERIC(19, 4) NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  channel_code TEXT NULL,
  evidence_document_id UUID NULL,
  evidence_media_upload_id UUID NULL,
  status TEXT NOT NULL DEFAULT 'RECORDED',
  version BIGINT NOT NULL DEFAULT 1,
  supersedes_result_id UUID NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_campaign_result PRIMARY KEY (result_id),
  CONSTRAINT fk_campaign_result__company_moment
    FOREIGN KEY (company_id, moment_id) REFERENCES biz.business_moment (company_id, moment_id) ON DELETE RESTRICT,
  CONSTRAINT fk_campaign_result__supersedes
    FOREIGN KEY (supersedes_result_id) REFERENCES biz.campaign_result (result_id) ON DELETE RESTRICT,
  CONSTRAINT ck_campaign_result__status CHECK (status IN ('RECORDED', 'SUPERSEDED', 'VOID')),
  CONSTRAINT ck_campaign_result__period CHECK (period_end >= period_start)
);

CREATE INDEX IF NOT EXISTS ix_campaign_result__moment_period
  ON biz.campaign_result (company_id, moment_id, period_start, status);

-- Hard invariant (enforced in command layer + optional trigger later):
-- INSERT/UPDATE on campaign_result MUST NOT create biz.journal_entry / obligation / inventory rows.
