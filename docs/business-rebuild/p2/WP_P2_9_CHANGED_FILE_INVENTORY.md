# WP-P2.9 Changed File Inventory

## Platform
- `backend/typescript/src/platform/events/outbox.ts` (envelope columns)
- `backend/typescript/src/platform/events/consumer-state.ts` (new)
- `backend/typescript/src/platform/events/ordering.ts` (new)
- `backend/typescript/src/platform/events/failure-classification.ts` (new)
- `backend/typescript/src/platform/queue/outbox-queue.ts` (honor redisConfigured)

## Biz
- `backend/typescript/src/modules/biz/events/**` (new registry/envelope/emit/activation/bounded-consumer/observability)
- `company-commands.ts`, `moment-commands.ts`, `master-commands.ts`, `approval-commands.ts`, `authz/moment-access.ts` → `recordBizCommandSideEffects`
- `module.ts` workPackage → WP-P2.9; `index.ts` exports

## Tests
- `tests/biz-events-outbox.test.ts` (new)
- workPackage assertion updates in prior biz tests; CreateMaterial MaterialUpserted/audit fix

## Evidence
- `docs/business-rebuild/p2/WP_P2_9_*.md`

## Not modified
- Frozen architecture registries
- APK / iOS / unrelated working-tree changes
- Historical migrations
