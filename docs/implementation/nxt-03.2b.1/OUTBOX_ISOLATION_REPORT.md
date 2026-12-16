# OUTBOX_ISOLATION_REPORT

**Package:** NXT-03.2B.1  
**Original backlog before rehearsal:** 498 PENDING, 0 PROCESSING  
**Workers:** stayed stopped

The original database containing 498 PENDING events was unused for migration rehearsal and API tests. Rehearsal writes landed only on the new disposable instance.

## 1. Original database before rehearsal

Evidence: `evidence/outbox/00_original_identity_before.txt`, `evidence/outbox/00_original_outbox_before.txt`

| Check | Result |
|---|---|
| Database | `momentra_wp_p21_test` |
| Marker | `momentra-local-disposable-wp-p21` |
| PENDING | 498 |

The original container was then stopped. Volume `native-rebuild-nr01r_momentra_wp_p21_test_pgdata` stayed intact.

## 2. Rehearsal isolation

New container: `momentra-nxt032b1-postgres`  
New volume: `momentra_nxt032b1_pgdata`  
Published port: `127.0.0.1:55432`

Before API tests, rehearsal `momentra_wp_p21_test` had zero outbox rows. Evidence: `evidence/api/rehearsal_identity_before_tests.txt`

```
 pending     | 0
 processing  | 0
 published   | 0
```

Upgrade and later fixture databases also had zero outbox rows after migration. They received no API tests.

After rehearsal API and regression tests, rehearsal `momentra_wp_p21_test` held:

Evidence: `evidence/outbox/01_rehearsal_outbox_after_tests.txt`

| Status | Count |
|---|---|
| PENDING | 105 |
| PROCESSING | 0 |
| PUBLISHED | 0 |

Those 105 rows are isolated rehearsal-generated events. Fixture DBs stayed empty:

- `evidence/outbox/01_upgrade_outbox.txt`
- `evidence/outbox/01_later_outbox.txt`

## 3. Original database after restore

Rehearsal container stopped. Original container `momentra-test-postgres` started again on `127.0.0.1:55432` and reported healthy.

Evidence: `evidence/outbox/02_original_identity_after.txt`, `evidence/outbox/02_original_outbox_after.txt`

| Check | After restore |
|---|---|
| Database / user | `momentra_wp_p21_test` / `momentra_test` |
| Marker | `momentra-local-disposable-wp-p21` |
| PENDING | **498** |
| PROCESSING | **0** |
| PUBLISHED | **0** |
| Total outbox rows | **498** |

Workers stayed stopped. Original events were left in place. No replay, purge, acknowledge, or status change ran against the original backlog.

The original ledger tail still lists V128 through V133 from earlier disposable work. This package did not migrate that database.

## 4. Verdict

The 498 PENDING / 0 PROCESSING backlog is unchanged. Rehearsal events stayed on the new disposable database. Workers stayed off.
