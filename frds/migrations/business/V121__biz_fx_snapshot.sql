-- AMD-FIN-002 / F-P36 — Manual immutable FX snapshots. No automatic FX. No cross-currency settlement.
CREATE TABLE IF NOT EXISTS biz.fx_snapshot (
  fx_snapshot_id UUID NOT NULL,
  company_id UUID NOT NULL,
  from_currency CHAR(3) NOT NULL,
  to_currency CHAR(3) NOT NULL,
  rate NUMERIC(18,8) NOT NULL,
  rate_direction TEXT NOT NULL DEFAULT 'FROM_TO',
  effective_at TIMESTAMPTZ NOT NULL,
  source TEXT NOT NULL,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  CONSTRAINT pk_biz_fx_snapshot PRIMARY KEY (fx_snapshot_id),
  CONSTRAINT ck_fx_snapshot__rate CHECK (rate > 0),
  CONSTRAINT ck_fx_snapshot__direction CHECK (rate_direction IN ('FROM_TO', 'TO_FROM')),
  CONSTRAINT fk_fx_snapshot__company
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS ix_fx_snapshot__company_pair
  ON biz.fx_snapshot (company_id, from_currency, to_currency, effective_at);

REVOKE ALL ON TABLE biz.fx_snapshot FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'momentra_projection_worker') THEN
    EXECUTE 'GRANT SELECT ON TABLE biz.fx_snapshot TO momentra_projection_worker';
  END IF;
END $$;
