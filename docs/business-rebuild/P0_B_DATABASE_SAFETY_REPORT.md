# P0-B Database Safety Report

**Date:** 2026-12-09  
**Policy source:** `P0_1_DATABASE_PRESERVATION_PLAN.md`

## Mandatory constraints — verified

| Constraint | Result |
|---|---|
| Do not execute V103 | **Honored** — not run |
| Do not `DROP SCHEMA business CASCADE` | **Honored** |
| Do not drop/truncate/rename Business tables | **Honored** |
| Do not remove inbound FKs | **Honored** |
| Do not rewrite applied migrations | **Honored** |
| Do not create new Business schema (P1) | **Honored** |

## V103 execution prevention

**File:** `frds/migrations/business/V103__drop_business_v4_teardown.sql` (remains on disk)  
**Gate:** `backend/typescript/scripts/migrate.ts`

- `isV103TeardownBlocked(file)` returns true unless `ALLOW_DESTRUCTIVE_V103=1`
- Skip messages: `SKIP (V103 destructive teardown blocked — set ALLOW_DESTRUCTIVE_V103=1 only on confirmed throwaway DBs)`
- Process env at verification: `ALLOW_DESTRUCTIVE_V103` **unset**
- Migration order check:

```bash
cd backend/typescript && npm run migrate:check-order
# Order OK: 105 entries cover all on-disk migrations.
```

**Release blocker?** No — tooling safely skips V103 by default. Still forbid setting `ALLOW_DESTRUCTIVE_V103=1` on shared/prod DBs.

## Application startup / deploy

- Dokploy/`docker compose` invoke normal migrator (`migrate:install` / compose migrate) which uses the same gated `migrate.ts`.
- No alternate migrator found that applies V103 without the env gate.

## Backup / restoration readiness

Documented in `docs/security/BACKUPS_CHECKLIST.md` (P0.1).  
P0-B did **not** run a restore drill. Operators must confirm PITR/backups before any future destructive experiment (still not V103 on prod).

## Legacy data

~37 `business.*` tables and projection Business tables remain in place. Application isolation stops new writes; existing rows are preserved for future rebuild/migration strategy (P1+).
