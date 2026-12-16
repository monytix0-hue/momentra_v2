# ORIGINAL_BACKLOG_PROTECTION_REPORT

**Package:** NXT-03.2D.1  
**Original backlog processed:** no

## Isolation during rehearsal

- Local API on port 3000 was paused before snapshot and remained paused during original re-verification.
- Original `momentra-test-postgres` was stopped with volume `native-rebuild-nr01r_momentra_wp_p21_test_pgdata` preserved.
- Clone workers connected only to `momentra-nxt032d1-postgres` on `127.0.0.1:55432` and Redis `127.0.0.1:56382`.
- Worker health logs never reported the original postmaster identity.

## After rehearsal

Isolated workers were stopped. Isolated Redis was stopped. Clone Postgres was stopped. Original Postgres was started on the preserved volume.

| Check | Expected | After restore |
|---|---|---|
| PENDING | 498 | 498 |
| PROCESSING | 0 | 0 |
| attempt_sum | 0 | 0 |
| Hash | `40489f42212fcb4e17f5809956b979aa` | `40489f42212fcb4e17f5809956b979aa` |
| min/max created_at | original fingerprint | unchanged |
| Consumer state | empty | empty |
| Expense hash | clone/original baseline | `c84aea69189d16310c1ea2c680a25a78` |
| Dump SHA-256 | `39eb9adb49e7bdb632d5abecbd1a547a06cab2c5f17306b37edc0ea4b9abed0a` | unchanged |

Evidence: `evidence/outbox/07_original_*`, `evidence/finance/07_original_*`, `evidence/sql/07_original_activity_census_after.txt`, `evidence/snapshot/02_dump_sha256_after_rehearsal.txt`.

No original event was claimed, published, acknowledged, retried, or manually status-updated.

Workers were not left connected to the original database. Isolated Redis `56382` was stopped. Port 3000 remained free.

## Stop

Do not start recovered workers against the original 498 PENDING rows without separate approval.
