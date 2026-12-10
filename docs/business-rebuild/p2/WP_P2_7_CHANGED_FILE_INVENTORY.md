# WP-P2.7 Changed-File Inventory (checkpoint)

## Added
- `frds/migrations/business/V110__biz_command_idempotency_extension.sql`
- `backend/typescript/src/modules/biz/command-registry.ts`
- `backend/typescript/src/modules/biz/command-executor.ts`
- `backend/typescript/src/modules/biz/command-validation.ts`
- `backend/typescript/src/modules/biz/command-idempotency-extension.ts`
- `backend/typescript/src/modules/biz/decimal.ts`
- `backend/typescript/tests/biz-command-infrastructure.test.ts`
- `docs/business-rebuild/p2/WP_P2_7_*.md` (including `WP_P2_7_C_EXIT_GATE.md`)

## Modified
- `frds/manifest/MIGRATION_ORDER.txt`
- `backend/typescript/src/modules/biz/module.ts`
- `backend/typescript/src/modules/biz/router.ts`
- `backend/typescript/src/modules/biz/schemas.ts`
- `backend/typescript/src/modules/biz/index.ts`
- `backend/typescript/src/platform/transaction/run-command.ts` (`onReplay` / `mapReplay`)
- `backend/typescript/tests/biz-module-isolation.test.ts`
- `backend/typescript/tests/biz-moment-lifecycle.test.ts`
- `backend/typescript/tests/biz-master-data.test.ts`

## Excluded from commit
APK, iOS, web, Trail, design assets, credentials, dumps, build artifacts, unrelated dirty paths.
