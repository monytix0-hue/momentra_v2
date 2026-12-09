-- WP-P2.1A disposable DB bootstrap extensions (parity with hosted/Supabase defaults).
-- Applied via docker-entrypoint-initdb.d on first volume create only.
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
