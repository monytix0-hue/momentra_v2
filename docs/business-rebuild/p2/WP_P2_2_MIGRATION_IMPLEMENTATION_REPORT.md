# WP-P2.2 Migration Implementation Report

## Migrations created

| File | Stage | SHA-256 |
|---|---|---|
| `frds/migrations/business/V106__biz_schema_foundation.sql` | M1 | `ae514023acd93d42c63a142f590b591713b7fc8fd5cd35d090a5c164b3da350c` |
| `frds/migrations/business/V107__biz_tenant_foundation_tables.sql` | M2 | `bad452ac967b5e65d69bf1d8c94710a320b9d3374fee42512fe37bca86847913` |

Registered in `frds/manifest/MIGRATION_ORDER.txt` **before** blocked `V103__drop_business_v4_teardown.sql`.

## Executed locally (disposable only)

- Target: `momentra_wp_p21_test` @ `127.0.0.1:55432` (Postgres 16.16)
- Runner: `npx tsx scripts/migrate.ts --install-only` with `MOMENTRA_REQUIRE_TEST_DB=1`
- Outcome: both migrations **OK**; ledger rows **104** (prior 102 + 2)
- V103 ledger rows: **0**
- Re-run: both **SKIP (ledger)** — idempotent

## Objects

- Schema: `biz`
- Tables: 7 (company, company_membership, company_invite, business_moment, moment_capability, moment_grant, approval_threshold_rule)
- FKs: 8 (2 composite tenant FKs)
- Uniques: 5
- Checks: 4
- Indexes: registry-aligned (incl. PK/UQ)

## Privileges

- `REVOKE ALL ON SCHEMA biz FROM PUBLIC` / tables from PUBLIC
- `GRANT USAGE` + DML to `momentra_app` when role exists
- `GRANT SELECT` to `momentra_projection_worker` when role exists
- RLS: not enabled
