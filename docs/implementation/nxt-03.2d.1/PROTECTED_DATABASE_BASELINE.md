# PROTECTED_DATABASE_BASELINE

**Package:** NXT-03.2D.1  
**Target:** original disposable `momentra-test-postgres` / `momentra_wp_p21_test`  
**Volume:** `native-rebuild-nr01r_momentra_wp_p21_test_pgdata`  
**Host bind:** `127.0.0.1:55432`  
**Marker:** `momentra-local-disposable-wp-p21`  
**User:** `momentra_test`

Hash method, matching NXT-03.2C / NXT-03.2D:

`md5(string_agg(outbox_event_id::text || ':' || status || ':' || attempt_count::text, ',' ORDER BY outbox_event_id))`

## Pause before snapshot

The local API on port 3000 was paused before identity and hash capture so the snapshot could not race with API writes. Evidence: `evidence/env/00_api_paused.txt`. Workers were already stopped: `evidence/env/00_workers_stopped.txt`.

## Baseline before dump

Evidence: `evidence/outbox/00_original_*`, `evidence/outbox/00_original_identity_before.txt`.

| Check | Value |
|---|---|
| Database | `momentra_wp_p21_test` |
| User | `momentra_test` |
| Marker | `momentra-local-disposable-wp-p21` |
| Postmaster start | `2026-12-16 08:49:50.642682+00` |
| PENDING | 498 |
| PROCESSING | 0 |
| Total | 498 |
| attempt_sum | 0 |
| min created_at | `2026-12-15 14:14:28.853282+00` |
| max created_at | `2026-12-16 07:28:04.747595+00` |
| id/status/attempt hash | `40489f42212fcb4e17f5809956b979aa` |
| Consumer state rows | 0 |

Topic census: 45 topics, 498 events. Evidence: `evidence/outbox/00_original_topic_census.txt`.

Financial census on the original database before isolation:

- Expenses 74, non-refund 66, refund rows 8, voided 13
- Financial accounts 71
- Activity census 25 codes, including `EXPENSE_RECORDED` 39 and `REFUND_RECORDED` 6

Evidence: `evidence/finance/00_original_*`, `evidence/sql/00_original_activity_census.txt`.

## Snapshot

Custom-format dump of the original disposable database:

- File: `/tmp/nxt032d1/nxt032d1_original.dump`
- Size: 1965571 bytes
- SHA-256: `39eb9adb49e7bdb632d5abecbd1a547a06cab2c5f17306b37edc0ea4b9abed0a`

Hash after dump still `40489f42212fcb4e17f5809956b979aa`. Evidence: `evidence/outbox/00_original_outbox_hash_after_dump.txt`, `evidence/snapshot/00_original_dump_sha256.txt`.

Original container was then stopped without deleting the volume. Isolated clone work used a separate container identity. Workers were never connected to the original database during rehearsal.

## After rehearsal restore

Original Postgres was started again on the preserved volume. Evidence: `evidence/outbox/07_original_*`.

| Check | After restore |
|---|---|
| PENDING | 498 |
| PROCESSING | 0 |
| attempt_sum | 0 |
| Hash | `40489f42212fcb4e17f5809956b979aa` |
| Consumer state | empty |
| Expense hash | `c84aea69189d16310c1ea2c680a25a78` |
| Expenses / accounts | 74 / 71 |

Postmaster start after restore: `2026-12-16 09:00:22.806678+00`. Volume identity and 498 hash were preserved. Dump SHA-256 was unchanged after rehearsal.

API port 3000 remained free during original re-verification. No recovered worker was left connected to the original database.
