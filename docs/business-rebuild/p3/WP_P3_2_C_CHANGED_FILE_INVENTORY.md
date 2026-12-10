# WP-P3.2-C — Changed File Inventory (authorized stage set)

Exact files for the local checkpoint commit (no `git add -A`):

## Runtime / schema

- `frds/migrations/business/V114__biz_financial_accounts_foundation.sql`
- `frds/manifest/MIGRATION_ORDER.txt`
- `backend/typescript/src/modules/biz/financial-accounts.ts`
- `backend/typescript/src/modules/biz/module.ts`

## Tests

- `backend/typescript/tests/biz-financial-accounts.test.ts`
- `backend/typescript/tests/biz-module-isolation.test.ts`
- `backend/typescript/tests/biz-foundation-integration.test.ts`
- `backend/typescript/tests/biz-approval-checkpoint.test.ts`

## Evidence

- `docs/business-rebuild/p3/WP_P3_2_SCOPE_MATRIX.md`
- `docs/business-rebuild/p3/WP_P3_2_ACCOUNT_ARCHITECTURE.md`
- `docs/business-rebuild/p3/WP_P3_2_DATABASE_CATALOG.md`
- `docs/business-rebuild/p3/WP_P3_2_JOURNAL_INTEGRATION.md`
- `docs/business-rebuild/p3/WP_P3_2_COMMAND_VERIFICATION.md`
- `docs/business-rebuild/p3/WP_P3_2_ACCEPTANCE_MATRIX.md`
- `docs/business-rebuild/p3/WP_P3_2_REGRESSION_RECONCILIATION.md`
- `docs/business-rebuild/p3/WP_P3_2_CHANGED_FILE_INVENTORY.md`
- `docs/business-rebuild/p3/WP_P3_2_EXIT_GATE.md`
- `docs/business-rebuild/p3/WP_P3_2_C_EXIT_GATE.md`
- `docs/business-rebuild/p3/WP_P3_2_C_ACCEPTANCE_RECONCILIATION.md`
- `docs/business-rebuild/p3/WP_P3_2_C_DATABASE_VERIFICATION.md`
- `docs/business-rebuild/p3/WP_P3_2_C_CHANGED_FILE_INVENTORY.md`
- `docs/business-rebuild/p3/WP_P3_1_FINAL_CLOSURE_REVIEW.md`
- `docs/business-rebuild/p3/WP_P3_1_C_ACCEPTANCE_RECONCILIATION.md`

## Explicitly excluded

APK, iOS, web, Trail, design, credentials, dumps, generated OpenAPI/Design, `backend/typescript/graft/`, unrelated working-tree noise.
