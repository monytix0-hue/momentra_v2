# OUTBOX_RECOVERY_APPROVAL_PACKAGE

**Status: WAITING FOR APPROVAL. Do not process the original backlog.**  
**Package:** NXT-03.2D update of the NXT-03.2C recovery package  
**Backlog recovery executed:** no

## Protected original census

Database: original `momentra-test-postgres` / `momentra_wp_p21_test`  
Volume: `native-rebuild-nr01r_momentra_wp_p21_test_pgdata`  
Identity: `momentra_test` / marker `momentra-local-disposable-wp-p21`

Hash method: `md5(string_agg(outbox_event_id::text || ':' || status || ':' || attempt_count::text, ',' ORDER BY outbox_event_id))`.

| Check | Before isolation | After restore |
|---|---|---|
| PENDING | 498 | 498 |
| PROCESSING | 0 | 0 |
| Total | 498 | 498 |
| attempt_sum | 0 | 0 |
| min created_at | 2026-12-15 14:14:28.853282+00 | same |
| max created_at | 2026-12-16 07:28:04.747595+00 | same |
| id/status/attempt hash | `40489f42212fcb4e17f5809956b979aa` | `40489f42212fcb4e17f5809956b979aa` |

Before: `evidence/outbox/00_original_*`  
After: `evidence/outbox/06_original_*` and `evidence/outbox/07_original_hash_after_api_restart.txt`

Original postmaster start before isolation: `2026-12-16 07:58:42.73803+00`.  
After later stop/start restore: `2026-12-16 08:49:50.642682+00`. Volume identity and 498 hash were preserved.

No original event was replayed, purged, acknowledged, modified, requeued, or manually status-updated. Isolated workers never connected to the original volume.

## Isolated processing already proven

Newly generated Personal events were dispatched only on `momentra-nxt032d-postgres` and Redis `127.0.0.1:56381`. Those isolated rows are test writes.

After NXT-03.2D isolated work, leftover isolated PENDING rows are **not** the original 498 backlog. Regression left isolated `82 PENDING / 106 PUBLISHED` because workers were stopped during regression (`evidence/outbox/05_isolated_outbox_after_regression.txt`).

## What NXT-03.2D changes for a later recovery plan

NXT-03.2C asked whether ACK-only projection was sufficient for historical Personal events. NXT-03.2D now verifies required Activity outcomes before consumer success **when those rows already exist**. Historical 498 events whose commands never wrote Activity still have no approved catch-up writer. Worker verification will refuse missing required rows. Replay without a separately approved backfill or command-side historical repair is not authorized.

A separately approved plan would still need to decide:

1. Which of the 498 PENDING rows are safe to dispatch
2. Topic filter, especially Group topics mixed into the backlog
3. Which historical Personal events already have Activity rows versus which need an approved catch-up
4. Idempotency, retry, and poison limits
5. Notification worker exclusion, because FCM replay is user-visible
6. Clone rehearsal before any original drain
7. Explicit exclusion of production databases and production Redis

## Stop

Do not start recovered workers against the 498 PENDING rows until this package is approved. NXT-03.2D did not process them. Stop for review before backlog recovery or NXT-04.
