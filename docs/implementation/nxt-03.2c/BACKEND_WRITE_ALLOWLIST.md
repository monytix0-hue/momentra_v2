# BACKEND_WRITE_ALLOWLIST

**Package:** NXT-03.2C Worker Runtime Recovery  
**Published:** 2026-12-16, before NXT-03.2C source edits  
**Checkpoint:** `eb0fc76f`  
**Stop rule:** if recovery needs writes outside this list, stop for review. Do not copy a backend tree. Do not replace repaired Personal services. Do not modify Business implementation files. Do not commit worker changes until reviewed. Do not start NXT-03.2D or NXT-04.

## 1. Authorized writes

| File | Intended change |
|---|---|
| `backend/workers/shared/runtime.ts` | New fail-closed worker env, disposable DB identity, isolated Redis checks, redacted health identity |
| `backend/workers/outbox-dispatcher/src/index.ts` | Use shared runtime, skip production `.env` in test mode, health log, graceful shutdown |
| `backend/workers/projection-worker/src/index.ts` | Use shared runtime, fail closed without Redis, close BullMQ worker on shutdown |
| `backend/workers/notification-worker/src/index.ts` | Shared runtime env load only, so a mistaken start cannot silently use production `.env` |
| `backend/workers/analytics-worker/src/index.ts` | Shared runtime env load only |
| `backend/workers/scheduler/src/index.ts` | Shared runtime env load only |
| `backend/workers/memory-worker/src/index.ts` | Shared runtime env load only |
| `backend/api/tests/nxt-03.2c-worker-runtime.test.ts` | Isolated worker acceptance tests |
| `docs/implementation/nxt-03.2c/**` | Reports and evidence |

## 2. Read-only closure

- `backend/api/src/platform/database/pool.ts`
- `backend/api/src/platform/database/test-database-safety.ts`
- `backend/api/src/platform/config.ts`
- `backend/api/src/platform/queue/outbox-dispatch.ts`
- `backend/api/src/platform/queue/outbox-queue.ts`
- `backend/api/src/platform/queue/analytics-queue.ts`
- `backend/api/src/platform/queue/notification-queue.ts`
- `backend/api/src/platform/redis/client.ts`
- `backend/api/src/platform/events/outbox.ts`
- `backend/api/src/modules/personal/life-expense.ts`
- `backend/api/src/modules/finance/financial-account.ts`
- Existing Personal / Group / Business regression tests

## 3. Forbidden writes

- `frds/migrations/**` and `frds/manifest/MIGRATION_ORDER.txt`
- Dirty V133, V131, V132
- `backend/api/src/modules/personal/life-expense.ts`
- `backend/api/src/modules/finance/financial-account.ts`
- Business modules and `/v1/biz` flags
- Projection Activity handler implementation
- Original database containing 498 PENDING events
- Production / remote databases and Redis
- `.env`, credentials
- Native apps
- Test assertion weakening

## 4. Isolated environment plan

1. Record original outbox census.
2. Stop original Postgres without deleting its volume.
3. Start a new disposable Postgres on `127.0.0.1:55432` with a fresh volume, approved DB name, marker, and checkpoint migration chain.
4. Hold dirty V133 off disk during that install so the approved chain stays V001–V130.
5. Start a new Redis container on a dedicated loopback port. Do not use `omniroute-redis:6379` or leftover `momentra-nxt032-redis:56379`.
6. Start recovered workers only against that isolated pair.
7. After evidence, stop recovered workers, stop the isolated pair, restart the original Postgres, and reconfirm 498 PENDING / 0 PROCESSING.

## 5. Proceed

The allowlist matches authorized NXT-03.2C scope. Worker runtime recovery may proceed on the files in section 1 only.
