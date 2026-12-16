# RETRY_RESTART_VERIFICATION

**Package:** NXT-03.2D.1  
**Target:** isolated clone only  
**False acknowledgements:** none

## Duplicate event delivery

Eligible `PERSONALEXPENSECREATED` `58383d1b-6271-4d50-9577-ed45cdd2145b` was already consumer `SUCCEEDED` with `attempt_count=1` after drain.

A duplicate BullMQ job with the same outbox payload was delivered to a running projection worker.

Result:

- `activity_projection_verified`
- `consumer_ack_bounded` with `activityVerified=true`
- consumer remained `SUCCEEDED`
- consumer `attempt_count` became 2
- Activity hash unchanged
- expense hash unchanged

Evidence: `evidence/logs/03_retry_projection_filtered.txt`, `evidence/outbox/05_retry_eligible_consumer_after_dup.txt`.

## Worker restart and interrupted processing

The projection worker was then killed with `SIGKILL`. A replacement projection worker started on the same clone and Redis. Health still showed database port 55432 and Redis 56382.

Interrupted dispatcher processing was covered earlier: wave 1 SIGTERM left 9 rows `PROCESSING`. Restarted dispatcher reclaimed 9 stale claims with `OUTBOX_LOCK_TIMEOUT_SEC=5`, then republished them. No manual status update was used.

Evidence: `evidence/outbox/03_wave1_processing_leftover.txt`, `evidence/logs/02_expand_dispatcher_head.txt`, `evidence/runtime/03_retry_projection_kill.txt`.

## Retry after restart

After restart, three redeliveries were issued:

| Event | Topic | Result |
|---|---|---|
| `58383d1b-...` | PERSONALEXPENSECREATED | verified again; consumer `SUCCEEDED` attempt 3 |
| `b07f4f8e-...` | PERSONALEXPENSECREATED missing Activity | `activity_projection_incomplete`; consumer still `NONE` |
| `aafbca3f-...` | GROUPINVITEMINTED unsupported | transport ACK; `activityVerified=false`; consumer attempt 2 |

Consumer succeeded total remained 490. Missing-Activity retry did not create a consumer success row.

Evidence: `evidence/logs/03_retry_projection_restart_filtered.txt`, `evidence/outbox/05_retry_three_events.txt`, `evidence/outbox/05_retry_consumer_total.txt`.

## Existing consumer state

Redelivery of already succeeded events incremented consumer `attempt_count` through the worker upsert. It did not insert a second consumer row and did not insert Activity.

## Missing authoritative Activity

All 8 missing-Activity events exhausted worker retries during drain and remained unacked. Redis failed set listed exactly those 8 outbox ids. A later explicit retry of `b07f4f8e-...` again failed verification and remained consumer `NONE`.

## Unsupported event types

434 unsupported topics were transport-acked during drain. Redelivery of `GROUPINVITEMINTED` remained transport-only and invented no Activity.

## Incomplete events were not falsely acknowledged

No missing-Activity event reached `SUCCEEDED`. No unsupported event was treated as Activity verification. Verification-only recovery left finance and Activity hashes unchanged.

Logs: `evidence/logs/03_retry_*`.
