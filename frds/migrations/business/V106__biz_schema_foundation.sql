-- WP-P2.2 / migration stage M1 — additive biz schema foundation.
-- Creates isolated schema `biz` only. Does not mutate legacy business.*.
-- V103 remains forbidden. RLS not enabled (SEC-P16-03 deferred).

CREATE SCHEMA IF NOT EXISTS biz;

COMMENT ON SCHEMA biz IS
  'Momentra Business V1 rebuild namespace (WP-P2.2). Additive; legacy business.* preserved.';

-- Fail closed for PUBLIC; runtime role receives USAGE when present.
REVOKE ALL ON SCHEMA biz FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'momentra_app') THEN
    EXECUTE 'GRANT USAGE ON SCHEMA biz TO momentra_app';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'momentra_projection_worker') THEN
    EXECUTE 'GRANT USAGE ON SCHEMA biz TO momentra_projection_worker';
  END IF;
END $$;

-- Extensions required by UUID/crypto defaults (idempotent; already present on hosted/local test).
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
