# INV-C changed file inventory

## Migrations

- `frds/migrations/business/V124__biz_cost_layer_and_inventory_accounts.sql` (new)
- `frds/manifest/MIGRATION_ORDER.txt` (append V124)

## Runtime

- `backend/typescript/src/modules/biz/financial-accounts.ts` — `AMD_INV_001_ACCOUNT_CODES`
- `backend/typescript/src/modules/biz/opening-stock-commands.ts` — known + unknown layers / JT_OPENING_STOCK
- `backend/typescript/src/modules/biz/fifo-allocation.ts` (new) — `consumeFifoLayers`

## Tests

- `backend/typescript/tests/biz-inventory-ledger.test.ts`
- `backend/typescript/tests/biz-opening-cash-bank.test.ts`
- `backend/typescript/tests/biz-financial-accounts.test.ts`
- `backend/typescript/tests/biz-foundation-integration.test.ts`
- `backend/typescript/tests/biz-module-isolation.test.ts`

## Evidence

- `docs/business-rebuild/evidence/INV-C-GATE/*`
