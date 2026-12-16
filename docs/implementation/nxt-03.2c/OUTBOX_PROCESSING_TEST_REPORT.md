# OUTBOX_PROCESSING_TEST_REPORT

**Package:** NXT-03.2C  
**Target:** isolated disposable `momentra_wp_p21_test` on `momentra-nxt032c-postgres`  
**Redis:** `127.0.0.1:56380`  
**Original 498 PENDING database:** unused during these tests  
**Log:** `evidence/runtime/02_nxt032c_worker_runtime.log`

Only newly generated isolated events were processed.

## Executed tests

Log result: **14 pass / 0 fail**. Tests 1–14 and 16 ran in this file. Test 15 is the separate Personal/Group regression.

| # | Check | Result | Evidence |
|---|---|---|---|
| 1 | Worker compilation | PASS | API `tsc --noEmit`; esbuild bundle of runtime, dispatcher, projection |
| 2 | Missing configuration rejection | PASS | isolation required; Redis required; process exit non-zero |
| 3 | Database connectivity | PASS | isolated identity + marker |
| 4 | Redis connectivity | PASS | PING on 56380; 6379/56379 refused |
| 5 | Worker startup and shutdown | PASS | health + SIGTERM shutdown |
| 6 | Synthetic event dispatch | PASS | `NXT032CSYNTHETIC` claimed and published |
| 7 | Supported handler processing | PASS | ACK-only `PROJECTION_WORKER` `SUCCEEDED`. This is transport ACK, not Activity rebuild |
| 8 | Duplicate event delivery | PASS | second claim empty; one consumer row |
| 9 | Concurrent event claiming | PASS | two workers, unique owners |
| 10 | Retry behavior | PASS | `FAILED` requeued to `PENDING`, then published |
| 11 | Handler failure | PASS | first handler throw; BullMQ retry; consumer `SUCCEEDED` only after the later success |
| 12 | Worker restart / interrupted recovery | PASS | crash-after-publish left `PROCESSING`; stale reclaim to `PENDING`; restarted workers published it |
| 13 | Unsupported event handling | PASS for verified path | `NXT032CUNSUPPORTED` stayed present, was published, was not deleted |
| 14 | Financial side-effect protection | PASS | see idempotency report |
| 16 | Business fail-closed | PASS | `/v1/business/companies` 501; `/v1/biz/commands` 501 |

## Isolated census

Before tests the isolated outbox was empty. Evidence: `evidence/outbox/01_isolated_outbox_before_tests.txt`

After worker tests: `PUBLISHED 22`. Evidence: `evidence/outbox/02_isolated_outbox_after_worker_tests.txt`

Consumer state: `PROJECTION_WORKER / SUCCEEDED 16`. Evidence: `evidence/outbox/02_isolated_consumer_state.txt`

After later regression writes, isolated outbox held `PENDING 89` / `PUBLISHED 22`. Those PENDING rows are isolated regression-generated events. Workers were stopped before regression. Evidence: `evidence/outbox/03_isolated_outbox_after_regression.txt`

## Verified architecture used

- Claim: `FOR UPDATE SKIP LOCKED`
- Publish: BullMQ `momentra-outbox`, then `PUBLISHED` only while `locked_by` owns the claim
- Retry: `FAILED` with backoff, then `PENDING`
- Interrupted processing: stale `PROCESSING` reclaim
- Duplicate queue publish uses BullMQ `jobId = outboxEventId`

## Unsupported events

Verified projection worker has no topic allowlist and no quarantine branch. It ACKs any delivered job by writing `event_consumer_state`. Test 13 proved the unsupported topic was not silently deleted. It did not prove a product quarantine handler. Dead-letter remains the verified path only for dispatch failures that exhaust `max_attempts`.

## Activity boundary

ACK-only success is not Personal Activity completeness. See `ACTIVITY_PROJECTION_DEPENDENCY_REPORT.md`.

## Proposed, not executed

- Replay of the original 498 PENDING rows
- Notification / scheduler / analytics / memory worker start
- Activity projector implementation
- Production Redis or production database targeting
