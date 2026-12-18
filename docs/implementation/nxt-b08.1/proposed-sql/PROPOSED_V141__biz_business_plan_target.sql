-- PROPOSAL ONLY — NXT-B08.1 — DO NOT APPLY
-- Provisional number PROPOSED_V141: assign final V### only after dirty-tree V137/V139/V140
-- settle and human approval. Must not collide with V129/V130 (personal).
-- Additive; no DROP/TRUNCATE; no Personal/Group tables.

-- Dependency A: plans + versioned targets (supersedes B04.3 biz.commercial_target draft).

CREATE TABLE IF NOT EXISTS biz.business_plan (
  plan_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  period_kind TEXT NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NULL,
  owner_user_id UUID NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  archived_at TIMESTAMPTZ NULL,
  CONSTRAINT pk_biz_business_plan PRIMARY KEY (plan_id),
  CONSTRAINT fk_business_plan__company
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_business_plan__company_moment
    FOREIGN KEY (company_id, moment_id) REFERENCES biz.business_moment (company_id, moment_id) ON DELETE RESTRICT,
  CONSTRAINT ck_business_plan__status CHECK (status IN ('DRAFT', 'ACTIVE', 'COMPLETED', 'ARCHIVED')),
  CONSTRAINT ck_business_plan__period_kind CHECK (period_kind IN ('MONTH', 'QUARTER', 'YEAR', 'CUSTOM'))
);

CREATE INDEX IF NOT EXISTS ix_business_plan__company_moment_status
  ON biz.business_plan (company_id, moment_id, status);

CREATE TABLE IF NOT EXISTS biz.business_target (
  target_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  plan_id UUID NULL,
  metric_code TEXT NOT NULL,
  unit_code TEXT NOT NULL,
  target_value NUMERIC(19, 4) NOT NULL,
  currency_code CHAR(3) NULL,
  period_kind TEXT NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NULL,
  owner_user_id UUID NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  version BIGINT NOT NULL DEFAULT 1,
  supersedes_target_id UUID NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  CONSTRAINT pk_biz_business_target PRIMARY KEY (target_id),
  CONSTRAINT fk_business_target__company
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT fk_business_target__company_moment
    FOREIGN KEY (company_id, moment_id) REFERENCES biz.business_moment (company_id, moment_id) ON DELETE RESTRICT,
  CONSTRAINT fk_business_target__plan
    FOREIGN KEY (plan_id) REFERENCES biz.business_plan (plan_id) ON DELETE RESTRICT,
  CONSTRAINT fk_business_target__supersedes
    FOREIGN KEY (supersedes_target_id) REFERENCES biz.business_target (target_id) ON DELETE RESTRICT,
  CONSTRAINT ck_business_target__status CHECK (status IN ('ACTIVE', 'SUPERSEDED', 'COMPLETED', 'ARCHIVED', 'VOID')),
  CONSTRAINT ck_business_target__period_kind CHECK (period_kind IN ('MONTH', 'QUARTER', 'YEAR', 'CUSTOM')),
  CONSTRAINT ck_business_target__value CHECK (target_value >= 0),
  CONSTRAINT ck_business_target__metric CHECK (
    metric_code IN (
      'SALES_REVENUE', 'GROSS_MARGIN', 'EXPENSE_CAP',
      'PRODUCTION_OUTPUT_QTY', 'CAMPAIGN_SPEND_CAP', 'CAMPAIGN_OBSERVED_RESULT'
    )
  )
);

-- At most one ACTIVE target per moment+metric+period_start
CREATE UNIQUE INDEX IF NOT EXISTS uq_business_target__active_key
  ON biz.business_target (company_id, moment_id, metric_code, period_start)
  WHERE status = 'ACTIVE';

CREATE INDEX IF NOT EXISTS ix_business_target__plan ON biz.business_target (plan_id);
CREATE INDEX IF NOT EXISTS ix_business_target__company_moment ON biz.business_target (company_id, moment_id, status);

-- Revision audit (immutable rows; plan/target history without rewriting ops ledgers)
CREATE TABLE IF NOT EXISTS biz.business_plan_revision (
  revision_id UUID NOT NULL,
  company_id UUID NOT NULL,
  plan_id UUID NOT NULL,
  revision_no BIGINT NOT NULL,
  change_summary TEXT NOT NULL,
  snapshot_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  CONSTRAINT pk_biz_business_plan_revision PRIMARY KEY (revision_id),
  CONSTRAINT fk_business_plan_revision__plan
    FOREIGN KEY (plan_id) REFERENCES biz.business_plan (plan_id) ON DELETE RESTRICT,
  CONSTRAINT fk_business_plan_revision__company
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT,
  CONSTRAINT uq_business_plan_revision__plan_no UNIQUE (plan_id, revision_no)
);

-- Backfill: none (do not invent historical targets).
-- Compatibility: additive; trading-pulse targetBudgetSlot reads biz.business_target when present.
