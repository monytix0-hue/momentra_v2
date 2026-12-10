# WP-P2.2 Changed-File Inventory

## Added
- `frds/migrations/business/V106__biz_schema_foundation.sql`
- `frds/migrations/business/V107__biz_tenant_foundation_tables.sql`
- `backend/typescript/tests/biz-database-foundation.test.ts`
- `docs/business-rebuild/p2/WP_P2_2_*.md` (evidence set)

## Modified
- `frds/manifest/MIGRATION_ORDER.txt` — register V106/V107 before V103
- `backend/typescript/scripts/reset-database.ts` — drop `biz`; connected identity check
- `backend/typescript/src/platform/database/test-database-safety.ts` — username + provisioning marker/`instance_id`
- `backend/typescript/tests/test-database-safety.test.ts` — marker/instance rejection suite
- `backend/typescript/scripts/wp-p21a-test-db-init.sql` — disposable marker + instance_id
- `backend/typescript/scripts/wp-p21a-local-db.sh` — compose-only ensure-marker
- `backend/typescript/scripts/migrate.ts` — V103 refuse + test-mode connected identity
- `backend/typescript/tests/biz-module-isolation.test.ts` — authorize V106/V107 only

## Excluded
- `.env` / secrets / APK / unrelated working tree / DB volumes
