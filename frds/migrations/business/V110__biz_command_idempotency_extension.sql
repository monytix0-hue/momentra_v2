-- WP-P2.7 — Optional biz-scoped idempotency fingerprint mirror.
-- Authoritative store remains platform.idempotency_record (runCommand).
-- No RLS. No dual writes to legacy business.*.

CREATE TABLE IF NOT EXISTS biz.command_idempotency_extension (
  operation_code   TEXT NOT NULL,
  idempotency_key  TEXT NOT NULL,
  company_id       UUID NOT NULL,
  moment_id        UUID NULL,
  request_hash     TEXT NOT NULL,
  resource_type    TEXT NULL,
  resource_id      UUID NULL,
  result_json      JSONB NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT pk_command_idempotency_extension PRIMARY KEY (operation_code, idempotency_key),
  CONSTRAINT uq_command_idempotency_extension__operation_code_idempotency_key
    UNIQUE (operation_code, idempotency_key),
  CONSTRAINT fk_command_idempotency_extension__company_id
    FOREIGN KEY (company_id) REFERENCES biz.company (company_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS ix_command_idempotency_extension__company
  ON biz.command_idempotency_extension (company_id);

CREATE INDEX IF NOT EXISTS ix_command_idempotency_extension__moment_created
  ON biz.command_idempotency_extension (moment_id, created_at);

REVOKE ALL ON TABLE biz.command_idempotency_extension FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'momentra_projection_worker') THEN
    EXECUTE 'GRANT SELECT ON TABLE biz.command_idempotency_extension TO momentra_projection_worker';
  END IF;
END $$;
