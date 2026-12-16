# ACTIVITY_IDEMPOTENCY_REPORT

**Package:** NXT-03.2D  
**Canonical identity:** `uq_recent_activity__user_event (user_id, source_event_id)`  
**Insert contract:** `ON CONFLICT (user_id, source_event_id) DO NOTHING`  
**Dedup keys invented:** none

## Identity and constraints

Isolated schema still has:

- `recent_activity_pkey`
- `uq_recent_activity__user_event (user_id, source_event_id)`
- `ix_recent_activity__user_time`

Evidence: `evidence/sql/01_recent_activity_indexes.txt`, `evidence/sql/02_recent_activity_indexes.txt`.

Command inserts use the command `domain_event_id` as `source_event_id`. Corrections UPDATE the existing row and keep the original `recent_activity_id` and original `source_event_id`. Refunds INSERT a new `REFUND_RECORDED` row keyed by the refund domain event.

## Cases

| Case | Mechanism | Executed evidence |
|---|---|---|
| Command retry, same Idempotency-Key | `runCommand` returns the first expense; Activity count stays 1 | 03.2D test `1-7` |
| Repeated event delivery | Unique `(user_id, source_event_id)`; worker verification succeeds on the existing row | 03.2D test `1-7` duplicate enqueue; Activity rowCount 1 |
| Multi-worker / helper claim | Outbox `FOR UPDATE SKIP LOCKED`; consumer unique `(consumer_code, domain_event_id)` | 03.2D tests `1-7` and `16-17` claimed then published |
| Worker restart | Projection restarted; Activity count stayed 1; consumer `SUCCEEDED` count stayed 1 | 03.2D test `12-14`; `evidence/runtime/08_projection_restart.log` |
| Fail / retry | Verification throws before `SUCCEEDED` if the required row is missing | Code path `verifyRequiredActivity` / `markConsumerProcessed`. Isolated suite did not force a missing-row poison case beyond unsupported topics. |
| Existing Activity row | Create verification passes; no second insert | `08_projection.log` `PERSONALEXPENSECREATED` `activityVerified:true` |
| Transactional write overlapping event processing | Worker reads the command row; it does not insert | Isolated worker logs show verify-then-ACK only |
| Duplicate `(user_id, source_event_id)` | Query returns 0 rows | `evidence/sql/02_duplicate_user_event.txt`, `evidence/sql/05_duplicate_user_event_after_regression.txt` |

## Worker completion

`consumer_ack_bounded` remains transport. For required Personal Activity topics, completion now requires verification first.

Observed isolated capture:

```
MOMENTCREATED                    activityVerified:false   transport
PERSONALEXPENSECREATED           activity_projection_verified
PERSONALEXPENSECREATED           consumer_ack_bounded activityVerified:true
```

Evidence: `evidence/runtime/08_projection.log`, seed `evidence/runtime/08_worker_seed.json`.

After that worker capture, isolated outbox was `106 PUBLISHED` and `PROJECTION_WORKER SUCCEEDED 106` (`evidence/outbox/04_isolated_outbox_after_worker_logs.txt`, `evidence/outbox/04_isolated_consumer_state.txt`). Title `NXT032D Worker Verify Expense` counted 4 Activity rows because the seed helper ran more than once across interrupted captures. Each row is a distinct `(user_id, source_event_id)`. The unique-pair query remained empty.

## Helper claim leftovers

03.2D tests claim outbox batches with `nxt032d-dup` and `nxt032d-unsup`. After the passing Activity suite, isolated PROCESSING locks remained under those helper worker ids (`evidence/outbox/02_isolated_processing_locks.txt`). The later isolated worker log capture dispatched remaining isolated PENDING rows to `PUBLISHED`. After Personal/Group regression, with workers stopped, isolated census was `82 PENDING / 106 PUBLISHED` (`evidence/outbox/05_isolated_outbox_after_regression.txt`). Those 82 rows are isolated test writes, not the original 498 backlog. Topics are listed in `evidence/outbox/05_isolated_pending_topics_after_regression.txt`.

## What is not claimed

- Worker ACK alone is still not Activity correctness.
- Historical 498 rows were not replayed, so this package does not claim those events already have Activity rows.
- Income correction/void HTTP was not re-executed as a separate 03.2D acceptance case. The command writers and worker verification contract exist.
