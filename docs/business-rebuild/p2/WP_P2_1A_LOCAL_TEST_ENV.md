# WP-P2.1A Local Test Environment Setup

## Purpose

Disposable PostgreSQL for Personal/Group database regression without using remote Supabase.

## Reused infrastructure

- Existing `backend/typescript/scripts/migrate.ts` (`--install-only`; V030/V103 blocked)
- Existing `backend/typescript/scripts/reset-database.ts` (schemas only; extensions retained)
- Existing `tsx --test` harness and P0 Personal/Group suite file list
- Docker Engine (already available on the host)

## Introduced

| Artifact | Role |
|---|---|
| `docker-compose.test-db.yml` | Postgres 16 Alpine on `127.0.0.1:55432` |
| `backend/typescript/scripts/wp-p21a-test-db-init.sql` | `pgcrypto` + `uuid-ossp` |
| `backend/typescript/scripts/wp-p21a-local-db.sh` | up / reset / migrate helpers |
| `src/platform/database/test-database-safety.ts` | Fail-closed URL guard |
| Config / migrate / reset wiring | `MOMENTRA_REQUIRE_TEST_DB=1` prefers test URL |

## Connection (credentials are disposable test-only)

- Host: `127.0.0.1`
- Port: `55432`
- DB: `momentra_wp_p21_test`
- Env: `MOMENTRA_REQUIRE_TEST_DB=1` + `MOMENTRA_TEST_DATABASE_URL=...`

## Commands

```bash
docker compose -f docker-compose.test-db.yml up -d
# wait healthy, then:
export MOMENTRA_REQUIRE_TEST_DB=1
export MOMENTRA_TEST_DATABASE_URL='postgresql://momentra_test:momentra_test_only@127.0.0.1:55432/momentra_wp_p21_test'
cd backend/typescript
npx tsx scripts/reset-database.ts --confirm
npx tsx scripts/migrate.ts --install-only
```

## Safety

- Guard rejects Supabase / cloud hosts and non-approved DB names.
- Ordinary `DATABASE_URL` is not used when `MOMENTRA_REQUIRE_TEST_DB=1`.
- `ALLOW_DESTRUCTIVE_V103` must remain unset (migrator refuses if set during WP-P2.1A migrate path).
