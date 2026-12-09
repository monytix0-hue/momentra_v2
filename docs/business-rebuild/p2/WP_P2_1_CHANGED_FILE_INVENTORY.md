# WP-P2.1 / WP-P2.1A Changed-File Inventory

## WP-P2.1 runtime

### Added
- `backend/typescript/src/modules/biz/module.ts`
- `backend/typescript/src/modules/biz/feature-gate.ts`
- `backend/typescript/src/modules/biz/fail-closed.ts`
- `backend/typescript/src/modules/biz/router.ts`
- `backend/typescript/src/modules/biz/index.ts`
- `backend/typescript/tests/biz-module-isolation.test.ts`

### Modified
- `backend/typescript/src/api/v1/router.ts` — `/biz` mount

## WP-P2.1A verification infrastructure

### Added
- `docker-compose.test-db.yml`
- `backend/typescript/src/platform/database/test-database-safety.ts`
- `backend/typescript/tests/test-database-safety.test.ts`
- `backend/typescript/scripts/wp-p21a-local-db.sh`
- `backend/typescript/scripts/wp-p21a-test-db-init.sql`
- `docs/business-rebuild/p2/WP_P2_1A_*.md` (+ updated WP_P2_1_* evidence)

### Modified
- `backend/typescript/src/platform/config.ts` — prefer guarded test URL when required
- `backend/typescript/scripts/migrate.ts` — test-mode URL + refuse V103 opt-in
- `backend/typescript/scripts/reset-database.ts` — test-mode URL when required

## Excluded from proposed commit
- `.env` / secrets
- APK / unrelated working tree
- `reference/.../BASELINE_MANIFEST.md`
- Docker volumes / DB dumps
