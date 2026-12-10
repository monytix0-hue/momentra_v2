# WP-P3.3 — Changed File Inventory (uncommitted; awaiting authorization)

Do **not** stage with `git add -A`. Proposed exact set when authorized:

## Runtime / schema

- `frds/migrations/business/V115__biz_obligation_foundation.sql` (new)
- `frds/manifest/MIGRATION_ORDER.txt`
- `backend/typescript/src/modules/biz/obligation-commands.ts` (new)
- `backend/typescript/src/modules/biz/obligation-queries.ts` (new)
- `backend/typescript/src/modules/biz/command-executor.ts`
- `backend/typescript/src/modules/biz/command-registry.ts`
- `backend/typescript/src/modules/biz/capability-catalog.ts`
- `backend/typescript/src/modules/biz/events/registry.ts`
- `backend/typescript/src/modules/biz/schemas.ts`
- `backend/typescript/src/modules/biz/router.ts`
- `backend/typescript/src/modules/biz/module.ts`

## Tests

- `backend/typescript/tests/biz-obligation-foundation.test.ts` (new)
- `backend/typescript/tests/biz-module-isolation.test.ts`
- `backend/typescript/tests/biz-foundation-integration.test.ts`
- `backend/typescript/tests/biz-command-infrastructure.test.ts`
- `backend/typescript/tests/biz-approval-checkpoint.test.ts`
- `backend/typescript/tests/biz-approval-foundation.test.ts`
- `backend/typescript/tests/biz-events-outbox.test.ts`
- `backend/typescript/tests/biz-events-outbox-checkpoint.test.ts`
- `backend/typescript/tests/biz-financial-accounts.test.ts`
- `backend/typescript/tests/biz-moment-lifecycle.test.ts`

## Evidence

- `docs/business-rebuild/p3/WP_P3_3_*.md` (this pack)

## Explicitly excluded

APK, iOS, web, Trail, design, credentials, dumps, generated artifacts, `backend/typescript/graft/`, unrelated working-tree noise.
