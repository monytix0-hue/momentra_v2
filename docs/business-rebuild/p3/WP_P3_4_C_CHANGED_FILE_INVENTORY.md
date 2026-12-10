# WP-P3.4-C — Changed File Inventory

## Risk correction (separate commit)

- `backend/typescript/src/modules/biz/risk-classification.ts`
- `backend/typescript/tests/biz-opening-accounting.test.ts`
- `docs/business-rebuild/p3/WP_P3_4_C_RISK_AUTHORITY_REVIEW.md`

## P3.4 settlement checkpoint

### Runtime / schema

- `frds/migrations/business/V117__biz_settlement_foundation.sql`
- `frds/manifest/MIGRATION_ORDER.txt`
- `backend/typescript/src/modules/biz/settlement-commands.ts`
- `backend/typescript/src/modules/biz/settlement-eligibility.ts`
- `backend/typescript/src/modules/biz/command-registry.ts`
- `backend/typescript/src/modules/biz/command-executor.ts`
- `backend/typescript/src/modules/biz/schemas.ts`
- `backend/typescript/src/modules/biz/events/registry.ts`

### Tests

- `backend/typescript/tests/biz-settlement-foundation.test.ts`
- Count/drift updates: approval-checkpoint, approval-foundation, module-isolation, moment-lifecycle, financial-accounts, foundation-integration, command-infrastructure, events-outbox*, obligation-foundation

### Evidence

- `docs/business-rebuild/p3/WP_P3_4_*.md` (prior + C_* + consolidated Finance review set)

## Excluded

APK, iOS, web, Trail, design, credentials, dumps, generated artifacts, unrelated working-tree noise.
