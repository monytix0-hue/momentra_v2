# OUTBOX_WORKER_RECOVERY_PLAN

**Workstream verdict: NOT READY**

No worker was started. No PENDING event was purged, acknowledged, replayed or modified.

## Current disposable outbox

Investigation baseline for the NXT-03.1 brief was **163 PENDING**, 27 topics, created `2026-12-15 14:14:28+00` through `2026-12-16 04:51:21+00`, all `attempt_count = 0`, `last_error_*` null.

A later read-only recount on the same disposable DB (`momentra_wp_p21_test`) found **243 PENDING**. New rows after `2026-12-16 06:14:32+00` include Group topics (`MOMENTCREATED` 77, `GROUPINVITEMINTED` 17, `GROUPBUDGETSEEDED` 8, `PLANNINGITEMCREATED` 8, and others). All PENDING rows still have `attempt_count = 0` and no error code/message. `event_consumer_state`, `event_delivery_attempt` and `dead_letter_event` remain 0.

The increase is additional never-claimed events on a shared disposable instance. It does not change the failure mode: dispatch never claimed the queue.

NXT-03 owner Personal expense topics from the first census remain `PERSONALEXPENSECREATED` 14 and related Personal expense topics. Those rows are still PENDING.

## Why `backend/typescript` contains only `scripts/`

Working tree `backend/typescript/` is:

```
backend/typescript/scripts/
```

HEAD still tracks **445** `backend/typescript` files, including `src/platform/database/pool.ts` and `src/platform/queue/outbox-dispatch.ts`. The dirty tree deleted those tracked files. Live API code lives in untracked `backend/api/` (`git ls-files backend/api` = 0 on this tree).

Workers still import the deleted layout:

| Worker | First missing import |
|---|---|
| outbox-dispatcher | `../../../typescript/src/platform/database/pool` |
| projection-worker | same pool + `outbox-queue` |
| notification-worker | `../../../typescript/src/platform/notifications/*` |
| scheduler | `../../../typescript/src/modules/notifications/reminders` |
| analytics-worker | pool + analytics queue/engine |
| memory-worker | uses `pg` + `DATABASE_URL` directly; not the missing-import failure |

Expected npm entry points remain in `backend/api/package.json`:

- `npm run worker:outbox`
- `npm run worker:projection`
- `npm run worker:notification`
- `npm run worker:scheduler`
- `npm run worker:analytics`
- `npm run worker:memory`

Live modules already exist under `backend/api/src/platform/database/pool.ts` and `backend/api/src/platform/queue/outbox-dispatch.ts`. Worktrees `native-rebuild-on-pma01`, `nr01r` and `r01` still have `backend/typescript/src/modules/personal/life-expense.ts`. Copying an entire PMA backend tree is out of scope.

## Redis dependency

Disposable API process has `REDIS_URL` **unset**. Outbox dispatch, once able to import, still cannot publish to BullMQ. `releaseOutboxToPendingNoRedis` leaves the row PENDING with `last_error_code = REDIS_UNSET` (`outbox-dispatch.ts` L153–173). Current rows have never been claimed, so they do not yet show `REDIS_UNSET`.

`omniroute-redis` is unrelated and must not be used as the Momentra queue.

## Failed dependency chain

1. Worker process import of missing `backend/typescript` → cannot start.
2. `REDIS_URL` unset on the disposable API/worker env → even a retargeted dispatcher would skip enqueue.
3. Projection worker is ACK-only → would not write Activity.
4. HEAD life-expense does not write Activity in-transaction → worker start is not an Activity fix.

## Minimum coherent recovery proposal (approval required)

Do not copy a whole backend tree. Do not start workers until the import retarget and Redis plan are approved.

1. Retarget worker imports from `../../../typescript/src/...` to `../../../api/src/...` for pool, outbox-dispatch, outbox-queue, notification and analytics modules that already exist under `backend/api/src`.
2. Confirm each target file exists before the first worker start. If a module exists only on HEAD `backend/typescript` git objects, restore **that file** from git or HEAD, not a PMA tree dump.
3. Configure disposable Redis and set `REDIS_URL` on the worker environment only. Never production Redis.
4. Add in-transaction Activity writes on life-expense **before** any replay. Projection worker ACK is not Activity.
5. Start `worker:outbox` then `worker:projection` on disposable only, after a dry claim of a **single** event in a throwaway copy of the DB if replay is later approved.
6. Leave the current PENDING set untouched until that recovery plan is approved.

## Duplicate, idempotency and replay risk

- Outbox claim uses locks and `attempt_count`. Replaying after a successful publish can double-dispatch unless consumers are idempotent.
- `projection.recent_activity` unique key `(user_id, source_event_id)` plus `ON CONFLICT DO NOTHING` is the Activity idempotency contract. A replay that inserts with a new `source_event_id` would duplicate Activity.
- Life-expense currently has domain events without Activity. A naive replay of `PERSONALEXPENSECREATED` will not create Activity unless a new projector is written and keyed by the existing `domain_event_id`.
- Notification worker, if started, can send FCM for old events. That is a user-visible duplicate risk. Do not start notification recovery with this Personal package.
- Group topics now in the 243 PENDING set are outside Personal closure. Replaying the whole queue would process unrelated Group work.
- Dead-letter and delivery-attempt tables are empty; there is no failed-attempt trail to replay from.

**Recommendation:** fix imports + Redis + life-expense Activity write first. Keep the PENDING set frozen. Approve a later, topic-filtered replay only after idempotent handlers exist. Do not replay Group topics as part of Personal closure.

## Expected startup after approval (disposable only)

```text
# from backend/api, after import retarget + REDIS_URL
npm run worker:outbox
npm run worker:projection
```

Do not run these commands until the approval package is accepted.
