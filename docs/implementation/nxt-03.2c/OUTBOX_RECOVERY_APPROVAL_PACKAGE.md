# OUTBOX_RECOVERY_APPROVAL_PACKAGE

**Status: WAITING FOR APPROVAL. Do not process the original backlog.**  
**Package:** NXT-03.2C  
**Backlog recovery executed:** no

## Protected original census

Database: original `momentra-test-postgres` / `momentra_wp_p21_test`  
Volume: `native-rebuild-nr01r_momentra_wp_p21_test_pgdata`

Before isolation, evidence `evidence/outbox/00_original_*`:

| Check | Before |
|---|---|
| PENDING | 498 |
| PROCESSING | 0 |
| Total | 498 |
| attempt_sum | 0 |
| min created_at | 2026-12-15 14:14:28.853282+00 |
| max created_at | 2026-12-16 07:28:04.747595+00 |
| id/status/attempt hash | `40489f42212fcb4e17f5809956b979aa` |

The original container was stopped without deleting its volume. Recovered workers ran only against `momentra-nxt032c-postgres`. After restore, the same hash and 498 PENDING / 0 PROCESSING census returned. Evidence: `evidence/outbox/04_original_*`

No original event was replayed, purged, acknowledged, modified, requeued, or manually status-updated.

## Isolated processing already proven

Synthetic and newly generated Personal financial events were dispatched only on the isolated pair. Isolated Redis was `127.0.0.1:56380`. Isolated leftover PENDING after regression: 89. Those rows are isolated test writes.

## Proposed later recovery, not executed

A separately approved plan would still need to decide:

1. Which of the 498 PENDING rows are safe to dispatch
2. Topic filter, especially Group topics mixed into the backlog
3. Whether ACK-only projection is sufficient for historical Personal events whose Activity rows may already exist
4. Idempotency, retry, and poison limits
5. Notification worker exclusion, because FCM replay is user-visible
6. Clone rehearsal before any original drain
7. Explicit exclusion of production databases and production Redis

## Stop

Do not start recovered workers against the 498 PENDING rows until this package is approved. NXT-03.2C did not process them.
