# WP-P2.9-C Changed File Inventory (authorized)

## Platform

- `backend/typescript/src/platform/events/outbox.ts`
- `backend/typescript/src/platform/events/consumer-state.ts` (new)
- `backend/typescript/src/platform/events/ordering.ts` (new)
- `backend/typescript/src/platform/events/failure-classification.ts` (new)
- `backend/typescript/src/platform/queue/outbox-dispatch.ts` (**claim-scoped ack**)
- `backend/typescript/src/platform/queue/outbox-queue.ts`
- `backend/workers/outbox-dispatcher/src/index.ts` (pass `workerId`)

## Business events bridge + producers

- `backend/typescript/src/modules/biz/events/**` (new)
- `backend/typescript/src/modules/biz/module.ts` (WP-P2.9)
- `backend/typescript/src/modules/biz/index.ts`
- `backend/typescript/src/modules/biz/company-commands.ts`
- `backend/typescript/src/modules/biz/moment-commands.ts`
- `backend/typescript/src/modules/biz/master-commands.ts`
- `backend/typescript/src/modules/biz/approval-commands.ts`
- `backend/typescript/src/modules/biz/authz/moment-access.ts`

## Tests

- `backend/typescript/tests/biz-events-outbox.test.ts` (new)
- `backend/typescript/tests/biz-events-outbox-checkpoint.test.ts` (new)
- Prior biz tests: workPackage / MaterialUpserted / command expectations
- `backend/typescript/tests/s9-e-outbox-delivery.test.ts` (workerId wiring)

## Evidence

- `docs/business-rebuild/p2/WP_P2_9_*.md` (implementation pack)
- `docs/business-rebuild/p2/WP_P2_9_C_*.md` (checkpoint pack)

## Excluded from commit

apk/*, iOS, web, Trail, design assets, credentials, dumps, generated build artifacts, unrelated dirty paths.
