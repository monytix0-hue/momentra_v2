# AMD-D12-001 — Changed File Inventory (uncommitted)

## Migrations
- `frds/migrations/business/V112__biz_approval_d12_policy_dimensions.sql`
- `frds/migrations/business/V113__biz_journal_foundation.sql`
- `frds/manifest/MIGRATION_ORDER.txt`

## Runtime
- `backend/typescript/src/modules/biz/approval-policy.ts`
- `backend/typescript/src/modules/biz/approval-commands.ts`
- `backend/typescript/src/modules/biz/approved-execution.ts` (new)
- `backend/typescript/src/modules/biz/risk-classification.ts` (new)
- `backend/typescript/src/modules/biz/journal-foundation.ts` (new)
- `backend/typescript/src/modules/biz/command-activation.ts` (new)
- `backend/typescript/src/modules/biz/command-executor.ts`
- `backend/typescript/src/modules/biz/schemas.ts`
- `backend/typescript/src/modules/biz/module.ts` / `router.ts` / `events/registry.ts`

## Tests
- `tests/biz-d12-approval-amendment.test.ts` (new)
- `tests/biz-journal-foundation.test.ts` (new)
- Inventory asserts updated in events/approval-checkpoint/foundation-integration

## Docs
- `docs/business-rebuild/amendments/AMD-D12-001/**`
- `docs/business-rebuild/p3/WP_P3_1_*`
