# WP-P3.3-C — Changed File Inventory (authorized stage set)

## Runtime / schema

- `frds/migrations/business/V115__biz_obligation_foundation.sql`
- `frds/manifest/MIGRATION_ORDER.txt`
- `backend/typescript/src/modules/biz/obligation-commands.ts`
- `backend/typescript/src/modules/biz/obligation-queries.ts`
- `backend/typescript/src/modules/biz/command-executor.ts`
- `backend/typescript/src/modules/biz/command-registry.ts`
- `backend/typescript/src/modules/biz/capability-catalog.ts`
- `backend/typescript/src/modules/biz/events/registry.ts`
- `backend/typescript/src/modules/biz/schemas.ts`
- `backend/typescript/src/modules/biz/router.ts`
- `backend/typescript/src/modules/biz/module.ts`

## Tests

- `backend/typescript/tests/biz-obligation-foundation.test.ts`
- `backend/typescript/tests/biz-module-isolation.test.ts`
- `backend/typescript/tests/biz-foundation-integration.test.ts`
- `backend/typescript/tests/biz-command-infrastructure.test.ts`
- `backend/typescript/tests/biz-approval-checkpoint.test.ts`
- `backend/typescript/tests/biz-approval-foundation.test.ts`
- `backend/typescript/tests/biz-events-outbox.test.ts`
- `backend/typescript/tests/biz-events-outbox-checkpoint.test.ts`
- `backend/typescript/tests/biz-financial-accounts.test.ts`
- `backend/typescript/tests/biz-moment-lifecycle.test.ts`

## Evidence (P3.3 + P3.3-C + design review)

- `docs/business-rebuild/p3/WP_P3_3_*.md`
- `docs/business-rebuild/p3/WP_P3_3_C_*.md`
- `docs/business-rebuild/p3/OPENING_BALANCE_*.md`
- `docs/business-rebuild/p3/SYSTEM_ACCOUNT_INVENTORY.md`
- `docs/business-rebuild/p3/FINANCE_*.md`
- `docs/business-rebuild/p3/P3_4_ENTRY_DEPENDENCY_MATRIX.md`
- `docs/business-rebuild/amendments/AMD-FIN-001/PROPOSAL.md`

## Excluded

APK, iOS, web, Trail, design, credentials, dumps, generated artifacts, `backend/typescript/graft/`.
