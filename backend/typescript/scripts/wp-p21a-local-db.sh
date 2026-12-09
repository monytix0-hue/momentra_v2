#!/usr/bin/env bash
# WP-P2.1A — start/reset/migrate the disposable local test database.
# Never prints credentials. Never targets remote Supabase.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
COMPOSE="$ROOT/docker-compose.test-db.yml"
export MOMENTRA_REQUIRE_TEST_DB=1
export MOMENTRA_TEST_DATABASE_URL="${MOMENTRA_TEST_DATABASE_URL:-postgresql://momentra_test:momentra_test_only@127.0.0.1:55432/momentra_wp_p21_test}"
# Ensure migrator/reset use the test URL even if dotenv would prefer DATABASE_URL.
export DATABASE_URL="$MOMENTRA_TEST_DATABASE_URL"
export DATABASE_URL_DIRECT="$MOMENTRA_TEST_DATABASE_URL"
unset ALLOW_DESTRUCTIVE_V103 || true

cmd="${1:-}"
case "$cmd" in
  up)
    docker compose -f "$COMPOSE" up -d
    echo "Waiting for postgres health..."
    for i in $(seq 1 60); do
      if docker compose -f "$COMPOSE" exec -T momentra-test-postgres pg_isready -U momentra_test -d momentra_wp_p21_test >/dev/null 2>&1; then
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
    cd "$ROOT/backend/typescript"
    npx tsx scripts/reset-database.ts --confirm
    ;;
  migrate)
    cd "$ROOT/backend/typescript"
    npx tsx scripts/migrate.ts --install-only
    ;;
  init)
    "$0" up
    "$0" reset
    "$0" migrate
    ;;
  *)
    echo "Usage: $0 {up|down|reset|migrate|init}" >&2
    exit 2
    ;;
esac
