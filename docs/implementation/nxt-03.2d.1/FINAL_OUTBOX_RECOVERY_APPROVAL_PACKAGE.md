# FINAL_OUTBOX_RECOVERY_APPROVAL_PACKAGE

**Status: WAITING FOR APPROVAL. Do not process the original backlog.**  
**Package:** NXT-03.2D.1 controlled clone rehearsal  
**Original backlog recovery executed:** no  
**Historical Activity repair executed:** no  
**NXT-04:** not started

## Protected original census

Database: original `momentra-test-postgres` / `momentra_wp_p21_test`  
Volume: `native-rebuild-nr01r_momentra_wp_p21_test_pgdata`  
Hash method: `md5(string_agg(outbox_event_id::text || ':' || status || ':' || attempt_count::text, ',' ORDER BY outbox_event_id))`

| Check | Before snapshot | After restore |
|---|---|---|
| PENDING | 498 | 498 |
| PROCESSING | 0 | 0 |
| attempt_sum | 0 | 0 |
| Hash | `40489f42212fcb4e17f5809956b979aa` | `40489f42212fcb4e17f5809956b979aa` |

## Clone rehearsal result

Isolated clone processed all 498 snapshot events with the actual dispatcher and projection worker.

| Class | Count | Clone outcome |
|---|---|---|
| ELIGIBLE_FOR_VERIFICATION | 56 | verified and consumer-acked |
| UNSUPPORTED_EVENT | 434 | transport ACK; no Activity write |
| MISSING_AUTHORITATIVE_ACTIVITY | 8 | published, verification failed, not acked |
| ALREADY_COMPLETED | 0 | none |
| INVALID_OR_INCONSISTENT | 0 | none |
| REQUIRES_MANUAL_REVIEW | 0 | none |

Finance and Activity hashes on the clone were unchanged. Duplicate Activity count remained 0. Missing-Activity events were not falsely acknowledged.

## What original recovery would still require

A separately approved original drain would still need:

1. Explicit approval to process the original 498 PENDING rows
2. A decision on the 8 historical Activity gaps, using the unexecuted proposal in `HISTORICAL_ACTIVITY_GAP_REPORT.md`
3. Acceptance that 434 unsupported topics will transport-ACK without Personal Activity verification
4. Notification-worker exclusion or a notification replay decision, because dispatcher still enqueues notification jobs
5. Analytics enqueue currently fails in this isolated contract and does not block outbox publish
6. Continued exclusion of production databases and production Redis
7. Continued Business fail-closed behavior

Original drain is not authorized by this package.

## Recommended next decision

Approve or reject:

- original backlog dispatch after a separately approved historical Activity repair for the 8 gaps
- or original dispatch of eligible/unsupported events only, leaving the 8 missing-Activity events unacked

Do not repair and do not drain until that decision is recorded.

## Stop

Stop for review. Do not process the original backlog. Do not execute historical Activity repairs. Do not start NXT-04. Do not push.
