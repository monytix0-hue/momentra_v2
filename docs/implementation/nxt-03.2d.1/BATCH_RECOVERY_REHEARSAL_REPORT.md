# BATCH_RECOVERY_REHEARSAL_REPORT

**Package:** NXT-03.2D.1  
**Database:** isolated clone `momentra-nxt032d1-postgres`  
**Redis:** `127.0.0.1:56382`  
**Contracts:** actual outbox dispatcher and projection worker  
**Manual completion:** none  
**Original backlog:** untouched

Worker logs:

- `evidence/logs/01_wave1_dispatcher.log`
- `evidence/logs/01_wave1_projection.log`
- `evidence/logs/02_expand_dispatcher.log`
- `evidence/logs/02_expand_projection.log`

Health identity for every worker start: clone `127.0.0.1:55432`, Redis `56382`, queue `momentra-outbox`.

## Wave 1 — initial batch

Dispatcher started with `OUTBOX_BATCH_SIZE=10`. The first FIFO claim included two eligible `PERSONALEXPENSECREATED` rows plus unsupported Group/Personal transport topics. The dispatcher loop continued until SIGTERM, so the first wave published more than 10 events. That is the actual dispatcher contract, not a manual drain.

At wave-1 stop:

| Status | Count |
|---|---|
| PUBLISHED | 41 |
| PROCESSING | 9 |
| PENDING | 448 |

Consumer `SUCCEEDED`: 39. Two published missing-Activity events were not acknowledged:

- `d097e8b1-15e8-4821-aa76-5b1e043542c8` `PERSONALEXPENSECONTEXTCHANGED`
- `b07f4f8e-b19b-4ae1-b26a-65a880d60f49` `PERSONALEXPENSECREATED`

Projection verified 8 eligible events in that wave. Finance and Activity hashes were unchanged.

The 9 `PROCESSING` rows were an interrupted dispatcher claim after SIGTERM. Evidence: `evidence/outbox/03_wave1_*`.

Wave 1 passed the stop checks: no extra expenses, no Activity mutation, missing Activity not ACKed.

## Wave 2 — expand remaining clone backlog

After wave 1 passed, workers were restarted on the clone only. Dispatcher used `OUTBOX_LOCK_TIMEOUT_SEC=5` so the actual reclaim path could recover the interrupted `PROCESSING` claims. Log: `outbox_reclaim_stale_processing count=9`.

Remaining PENDING rows were dispatched with the same batch size 10 until the clone had:

| Status | Count |
|---|---|
| PUBLISHED | 498 |
| PENDING | 0 |
| PROCESSING | 0 |

No event was marked completed by hand.

## Rehearsal totals

| Measure | Count |
|---|---|
| Claimed / published on clone | 498 |
| Successfully verified Activity | 56 |
| Consumer completed (`SUCCEEDED`) | 490 |
| Transport ACK without Activity verification | 434 |
| Failed / retried missing Activity | 8 |
| Unsupported topics identified | 434 |
| Manual review | 0 |
| Remaining clone PENDING | 0 |
| False acknowledgements | 0 |

490 = 56 eligible + 434 unsupported. The 8 missing-Activity events remain consumer `NONE`. Redis failed set contained those 8 outbox ids.

Eligible verified topics matched classification: 56/56 `activity_projection_verified`. No unsupported event was verified as Activity. No missing-Activity event was acked.

## Dispatcher / notification notes

Analytics enqueue failed on finance-adjacent topics, matching earlier isolated worker logs. Outbox publish still succeeded. Notification worker was not started. Isolated Redis received analytics/notification queue keys from the dispatcher contract; no notification worker consumed them.

## Stop conditions

Rehearsal stopped workers after clone drain and retry evidence. No unexpected financial effect, ownership violation, duplicate Activity, or invented Activity occurred.

Clone after rehearsal:

- Expenses 74, refunds 8, accounts 71
- Account / expense / Activity / movement hashes unchanged
- Duplicate Activity pairs 0

Original database was not connected.
