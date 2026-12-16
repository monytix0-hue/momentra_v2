-- WP-P2.1A disposable DB bootstrap extensions (parity with hosted/Supabase defaults).
-- Applied via docker-entrypoint-initdb.d on first volume create only.
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Independent disposable identity marker (outside product schemas that reset drops).
-- Created ONLY by disposable provisioning — never by migrate/reset on arbitrary DBs.
CREATE TABLE IF NOT EXISTS public.momentra_disposable_test_marker (
  id TEXT PRIMARY KEY,
  purpose TEXT NOT NULL,
  instance_id TEXT NOT NULL
);

-- instance_id must match MOMENTRA_TEST_DB_INSTANCE_ID / APPROVED_TEST_INSTANCE_ID.
INSERT INTO public.momentra_disposable_test_marker (id, purpose, instance_id)
VALUES (
  'momentra_wp_p21_test',
  'disposable-local-regression-only',
  'momentra-local-disposable-wp-p21'
)
ON CONFLICT (id) DO UPDATE
SET purpose = EXCLUDED.purpose,
    instance_id = EXCLUDED.instance_id;
