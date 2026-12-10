# WP-P2.9-C Concurrent Claim + Crash Verification

Infrastructure: disposable PG `127.0.0.1:55432` / `momentra_wp_p21_test` / instance `momentra-local-disposable-wp-p21`; isolated Redis `127.0.0.1:56379/15` (`momentra-wp-p29-redis`). Queue: `momentra-outbox`.

Test file: `backend/typescript/tests/biz-events-outbox-checkpoint.test.ts` (+ foundation suite).

## Correction: claim-scoped acknowledgement

`markOutboxPublished` / `markOutboxFailed` / `releaseOutboxToPendingNoRedis` now require `status='PROCESSING' AND locked_by=<workerId>`. Stale claimants after reclaim cannot finalize another dispatcher's ownership. `dispatchOneOutboxEvent` requires `workerId`; supports `skipPublishAck` for crash-after-publish injection.

## Concurrent dispatcher claims

- Two independent `claimOutboxBatch` calls with distinct worker IDs
- Result: **no overlapping outbox_event_id ownership** (SKIP LOCKED)
- Status: PASS

## Stale claimant acknowledgement

1. Claim as `stale-worker`, age lock, reclaim → PENDING
2. Live worker claims row
3. `markOutboxPublished(..., 'stale-worker')` → `acknowledged=false`
4. Live worker publish+ack → PUBLISHED
- Status: PASS

## Crash-after-publish (mandatory)

1. Commit Business CreateCompany → domain_event + outbox
2. Claim as `crash-worker`
3. Publish to isolated Redis with `skipPublishAck=true` (enqueue succeeds; DB remains PROCESSING)
4. Force stale lock + reclaim
5. Recovery worker claims same `outbox_event_id` / stable `domain_event_id`
6. Stale ack rejected; recovery ack → PUBLISHED
7. Domain event identity count remains 1
- Status: PASS (real Redis enqueue; not mocked publish)

## Consumer crash A

- Claim in TX then throw before commit → rollback, **no orphan** `event_consumer_state`
- Retry `processBizBoundedEvent` → `processed` once; redelivery → `duplicate_skip`
- Status: PASS

## Consumer crash B

- Commit success marker; simulate queue redelivery → `duplicate_skip`
- Independent consumer code still claims/succeeds (no cross-consumer suppression)
- Status: PASS

## Durable dedupe scope

Table: `events.event_consumer_state` (not Redis-only). Survives process restart via DB. Primary key `(consumer_code, domain_event_id)`.
