# WORKER_SOURCE_INVENTORY

**Package:** NXT-03.2C  
**Checkpoint:** `eb0fc76f`  
**Mode:** investigation before worker edits

## 1. Recovery documents read

- `docs/implementation/nxt-03.1/OUTBOX_WORKER_RECOVERY_PLAN.md`
- `docs/implementation/nxt-03.1/ACTIVITY_PROJECTION_ROOT_CAUSE_REPORT.md`
- `docs/implementation/nxt-03.2/WORKER_DEPENDENCY_RECOVERY_REPORT.md`
- `docs/implementation/nxt-03.2/OUTBOX_RECOVERY_APPROVAL_PACKAGE.md`
- `docs/implementation/nxt-03.2/ACTIVITY_PROJECTION_IMPLEMENTATION_REPORT.md`

NXT-03.1 found workers importing missing `backend/typescript/src`. NXT-03.2 retargeted those imports to live `backend/api/src`. The working tree still holds that retarget as uncommitted diffs. HEAD worker files still import `../../../typescript/src`.

## 2. Worker entry points

| Worker | Entry | npm script | HEAD import root | Working-tree import root |
|---|---|---|---|---|
| outbox-dispatcher | `backend/workers/outbox-dispatcher/src/index.ts` | `worker:outbox` | `backend/typescript` | `backend/api` |
| projection-worker | `backend/workers/projection-worker/src/index.ts` | `worker:projection` | `backend/typescript` | `backend/api` |
| notification-worker | `backend/workers/notification-worker/src/index.ts` | `worker:notification` | `backend/typescript` | `backend/api` |
| scheduler | `backend/workers/scheduler/src/index.ts` | `worker:scheduler` | `backend/typescript` | `backend/api` |
| analytics-worker | `backend/workers/analytics-worker/src/index.ts` | `worker:analytics` | `backend/typescript` | `backend/api` |
| memory-worker | `backend/workers/memory-worker/src/index.ts` | `worker:memory` | direct `pg` + `DATABASE_URL` | unchanged |

NXT-03.2C recovery starts outbox-dispatcher and projection-worker only. Notification, scheduler, analytics, and memory stay inventoried and unstarted. Notification recovery can send FCM for queued events.

## 3. Missing `backend/typescript` tree

Working tree `backend/typescript/` contains only `scripts/`. HEAD still tracks the TypeScript kit, including:

| HEAD path | SHA-256 |
|---|---|
| `backend/typescript/src/platform/database/pool.ts` | `f4ac6153c943090b4ad47537739ad7c61ff0776a761bb980d01fdcc1f0b7d280` |
| `backend/typescript/src/platform/queue/outbox-dispatch.ts` | `5ae01c0a922f0442e25d2453b2ccc0a412f0b2c08b47787707d5fc4746b06cdc` |
| `backend/typescript/src/platform/queue/outbox-queue.ts` | `70cdd35b4e28ab6846f70aecd0d6e6a06cd25f0bf203a4f290ad522051802f99` |
| `backend/typescript/src/platform/redis/client.ts` | `a6c7c16eeba43aad0f096670d9f633b5413567cc88b222df491c200d36ffaeba` |

Live `backend/api` copies of those four files are byte-identical to HEAD `backend/typescript`. PMA worktree `native-rebuild-on-pma01` pool.ts has the same SHA-256. Copying an entire backend tree is unnecessary and out of scope.

## 4. Outbox dispatcher

Verified implementation: `backend/api/src/platform/queue/outbox-dispatch.ts`

- Claim: `FOR UPDATE SKIP LOCKED`, status `PENDING` → `PROCESSING`
- Publish: BullMQ `momentra-outbox`, then `PUBLISHED` only while `locked_by` still owns the claim
- Redis unset: leave `PENDING` with `REDIS_UNSET`
- Failure: `FAILED` with exponential backoff, then `DEAD_LETTER` at `max_attempts`
- Stale `PROCESSING` reclaim after lock timeout

Dispatcher loop: reclaim, requeue, claim, dispatch, poll.

## 5. Projection worker

Verified implementation: ACK-only consumer.

```8:34:backend/workers/projection-worker/src/index.ts
/**
 * Bounded projection consumer — records event_consumer_state only.
 * Full projection rebuild algorithms are deferred past S0.
 */
async function markConsumerProcessed(domainEventId: string, outboxEventId: string): Promise<void> {
  await withTransaction(async (client) => {
    await client.query(
      `INSERT INTO events.event_consumer_state (
         consumer_code, domain_event_id, status, started_at, completed_at, attempt_count
       ) VALUES ('PROJECTION_WORKER', $1, 'SUCCEEDED', now(), now(), 1)
```

Queue: `backend/api/src/platform/queue/outbox-queue.ts`, name `momentra-outbox`, concurrency 5.

## 6. Queue definitions

| Queue | File | Name |
|---|---|---|
| Outbox / projection | `outbox-queue.ts` | `momentra-outbox` |
| Notifications | `notification-queue.ts` | `momentra-notifications` |
| Analytics | `analytics-queue.ts` | `momentra-analytics` |

## 7. Database pool

`backend/api/src/platform/database/pool.ts` uses `config.database.url`. When `MOMENTRA_REQUIRE_TEST_DB=1`, config uses the approved disposable URL and never falls back to ordinary `DATABASE_URL`.

Workers currently call `dotenv.config({ path: ../../../.env })` before pool import. `backend/api/src/platform/config.ts` also loads `backend/.env` with override. Isolated recovery must require test-database mode so production env cannot become the worker target.

## 8. Redis

`backend/api/src/platform/redis/client.ts` reads `REDIS_URL`. Missing Redis makes `enqueueOutboxJob` return false. Projection `startOutboxWorker` returns null when Redis is unset.

Unrelated Redis processes on this machine: `omniroute-redis` on 6379 and leftover `momentra-nxt032-redis` on 56379. Isolated recovery uses a new Redis instance.

## 9. Shared event contracts

`insertDomainEventAndOutbox` writes `events.domain_event` and `events.outbox_event`. Topic CHECK is `^[A-Z][A-Z0-9_.-]*$`. Personal life-expense already writes domain events and in-transaction `projection.recent_activity`. Activity completeness is independent of worker ACK.

## 10. Package dependencies

Live worker runtime uses `backend/api/package.json`: `pg`, `bullmq`, `ioredis`, `dotenv`, `tsx`. Workers have no separate package.json.

## 11. Startup commands

From `backend/api`:

```
npm run worker:outbox
npm run worker:projection
```

## 12. Runtime configuration names

- `DATABASE_URL` / `DATABASE_URL_DIRECT`
- `MOMENTRA_REQUIRE_TEST_DB`
- `MOMENTRA_TEST_DATABASE_URL`
- `MOMENTRA_TEST_DB_INSTANCE_ID`
- `REDIS_URL`
- `OUTBOX_POLL_MS`, `OUTBOX_BATCH_SIZE`, `OUTBOX_LOCK_TIMEOUT_SEC`, `OUTBOX_WORKER_ID`

## 13. HEAD worker checksums versus working tree

| File | HEAD SHA-256 | Working-tree SHA-256 before 03.2C edits |
|---|---|---|
| outbox-dispatcher | `9953ee4103852fc7bc1111f3f67845ac889d84480980c31a89ad66796d41450d` | `d12681a8550f8960387e159a267ea71d12fa9c71449ebd3b635a77a16c383344` |
| projection-worker | `9eef6ab5643c0ad9463de8eedbf991066da077de75c88da045d6bf2341418629` | `4218b1260b7f97e15e7a8f15848da08cc5b21763ca4e8f239de79c6796c8bbd5` |
| notification-worker | `f2e8ccc41feb59feeace0732430863643c38155e34199c8dcdd49dfc8867b6ae` | `580eb19f8586168817df656e2e210593ff0cfc48b5b932ca378bd6f0ee98794a` |
| scheduler | `4df0bcc79d67b3213d347728d6f777f8ff228a1236c10a39ef770e6b870d3b53` | `a544a58711a1a71017e1c2f983d37e2081099e8c022fa4f80df4912be7923531` |
| analytics-worker | `fbca7f12d8dba674b5163c4e5b955893621d01e35678f2858a7ddce660d4617f` | `56c8d88a2e141403120c045c6a7680928d9f7d8bf623faccd2fa73e01839204a` |
| memory-worker | `f87d89a689553d817d39c261dac07310c188ea5ca07a8e5a24d770edb7bafca0` | same |

The working-tree diffs versus HEAD are the NXT-03.2 import retarget from `typescript` to `api`.

## 14. Recovery decision

Verified sources exist. Recovery uses:

1. Live `backend/api` platform modules, byte-identical to HEAD `backend/typescript` for pool, outbox dispatch, outbox queue, and Redis client
2. Existing worker entry points with the already-present `backend/api` import retarget
3. Fail-closed isolated runtime validation so workers cannot silently load production `.env`

No replacement architecture is required.
