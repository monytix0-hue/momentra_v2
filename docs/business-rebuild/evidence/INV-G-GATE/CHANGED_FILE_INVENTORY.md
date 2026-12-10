# INV-G changed-file inventory

## Added

- `frds/migrations/business/V127__biz_stock_transfer.sql`
- `backend/typescript/src/modules/biz/transfer-commands.ts`
- `backend/typescript/tests/biz-transfer.test.ts`
- `docs/business-rebuild/evidence/INV-G-GATE/EXIT_GATE.md`
- `docs/business-rebuild/evidence/INV-G-GATE/CHANGED_FILE_INVENTORY.md`

## Modified

- `frds/manifest/MIGRATION_ORDER.txt` — append V127
- `backend/typescript/src/modules/biz/approval-commands.ts` — remove `ApproveStockRequest` from deferred
- `backend/typescript/src/modules/biz/command-registry.ts` — register P47 + offline eligibility
- `backend/typescript/src/modules/biz/command-executor.ts` — dispatch transfer handlers
- `backend/typescript/src/modules/biz/schemas.ts` — transfer payload schemas
- `backend/typescript/src/modules/biz/events/registry.ts` — 4 inventory extension events
- Count/assert bumps across biz regression tests (54→58 commands, 14→18 extension events, 46→47 tables)

## Explicitly excluded

APK, iOS, web, Trail learnings, credentials, generated artifacts.
