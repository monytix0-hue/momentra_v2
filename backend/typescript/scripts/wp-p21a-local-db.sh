#!/usr/bin/env bash
# WP-P2.1A / WP-P2.2 — start/reset/migrate the disposable local test database.
# Never prints credentials. Never targets remote Supabase.
# Marker provisioning is compose-only (not created by migrate/reset on arbitrary URLs).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
COMPOSE="$ROOT/docker-compose.test-db.yml"
export MOMENTRA_REQUIRE_TEST_DB=1
export MOMENTRA_TEST_DATABASE_URL="${MOMENTRA_TEST_DATABASE_URL:-postgresql://momentra_test:momentra_test_only@127.0.0.1:55432/momentra_wp_p21_test}"
export MOMENTRA_TEST_DB_INSTANCE_ID="${MOMENTRA_TEST_DB_INSTANCE_ID:-momentra-local-disposable-wp-p21}"
# Ensure migrator/reset use the test URL even if dotenv would prefer DATABASE_URL.
export DATABASE_URL="$MOMENTRA_TEST_DATABASE_URL"
export DATABASE_URL_DIRECT="$MOMENTRA_TEST_DATABASE_URL"
unset ALLOW_DESTRUCTIVE_V103 || true

ensure_marker() {
  # Provisioning-only: runs against the named compose service, not an arbitrary URL.
  docker compose -f "$COMPOSE" exec -T momentra-test-postgres \
    psql -U momentra_test -d momentra_wp_p21_test -v ON_ERROR_STOP=1 <<'SQL' >/dev/null
CREATE TABLE IF NOT EXISTS public.momentra_disposable_test_marker (
  id TEXT PRIMARY KEY,
  purpose TEXT NOT NULL,
  instance_id TEXT NOT NULL DEFAULT 'momentra-local-disposable-wp-p21'
);
ALTER TABLE public.momentra_disposable_test_marker
  ADD COLUMN IF NOT EXISTS instance_id TEXT NOT NULL DEFAULT 'momentra-local-disposable-wp-p21';
INSERT INTO public.momentra_disposable_test_marker (id, purpose, instance_id)
VALUES (
  'momentra_wp_p21_test',
  'disposable-local-regression-only',
  'momentra-local-disposable-wp-p21'
)
ON CONFLICT (id) DO UPDATE
SET purpose = EXCLUDED.purpose,
    instance_id = EXCLUDED.instance_id;
SQL
}

cmd="${1:-}"
case "$cmd" in
  up)
    docker compose -f "$COMPOSE" up -d
    echo "Waiting for postgres health..."
    for i in $(seq 1 60); do
      if docker compose -f "$COMPOSE" exec -T momentra-test-postgres pg_isready -U momentra_test -d momentra_wp_p21_test >/dev/null 2>&1; then
        ensure_marker
        echo "postgres ready"
        exit 0
      fi
      sleep 1
    done
    echo "postgres failed to become ready" >&2
    exit 1
    ;;
  down)
    docker compose -f "$COMPOSE" down -v
    ;;
  reset)
    ensure_marker
    cd "$ROOT/backend/typescript"
    npx tsx scripts/reset-database.ts --confirm
    # Marker lives in public and survives schema drops; re-assert after reset.
    ensure_marker
    ;;
  migrate)
    ensure_marker
    cd "$ROOT/backend/typescript"
    npx tsx scripts/migrate.ts --install-only
    ;;
  ensure-marker)
    ensure_marker
    echo "disposable marker ensured"
    ;;
  init)
    "$0" up
    "$0" reset
    "$0" migrate
    ;;
  *)
    echo "Usage: $0 {up|down|reset|migrate|ensure-marker|init}" >&2
    exit 2
    ;;
esac
