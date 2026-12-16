# FRESH_INSTALL_REHEARSAL_REPORT

**Package:** NXT-03.2B.1  
**Scenario:** A fresh install, then C repeat install  
**Database:** new `momentra_wp_p21_test` on disposable instance `momentra-nxt032b1-postgres`  
**Volume:** `momentra_nxt032b1_pgdata`  
**Host/port:** `127.0.0.1:55432`

The original shared database with 498 PENDING events stayed stopped during this rehearsal. The normal migrator ran. Ledger rows were written by `markApplied` only.

## 1. Isolation

| Check | Result |
|---|---|
| Original container `momentra-test-postgres` | stopped, volume `native-rebuild-nr01r_momentra_wp_p21_test_pgdata` preserved |
| Rehearsal container | new Postgres on `127.0.0.1:55432` |
| Approved DB name / user | `momentra_wp_p21_test` / `momentra_test` |
| Marker | `momentra-local-disposable-wp-p21` |
| Extra fixture DBs | `momentra_nxt032b1_upgrade`, `momentra_nxt032b1_later` |
| Production / remote host | unused |

Identity before API tests: `evidence/api/rehearsal_identity_before_tests.txt`

## 2. Scenario A — fresh approved-chain install

Log: `evidence/migrate/A_fresh_install.log`

The rehearsed chain is the current approved working-tree order: HEAD through V128, restored V129 and V130, then the pre-existing dirty V133 line. V131 and V132 stayed absent.

Tail of the successful install:

```
==> V128__biz_amd_int_001_shared_engine_accounts.sql (business/V128__biz_amd_int_001_shared_engine_accounts.sql)
OK V128__biz_amd_int_001_shared_engine_accounts.sql
==> V129__user_profile_account_fields.sql (shared/V129__user_profile_account_fields.sql)
OK V129__user_profile_account_fields.sql
==> V130__personal_money_goal_target_and_bill.sql (personal/V130__personal_money_goal_target_and_bill.sql)
OK V130__personal_money_goal_target_and_bill.sql
==> V133__planning_item_packing_fields.sql (group/V133__planning_item_packing_fields.sql)
OK V133__planning_item_packing_fields.sql
Schema installation complete (V001–V029 + V031+; V030 skipped)
```

The runner also logged the existing blocked skips for V030 and V103. Fresh install started with the existing `repairPartialPlatform` path because the new empty database had platform objects without audit. That is runner behavior, not a ledger bypass.

Schema after A: `evidence/schema/A_fresh_schema.txt` and `evidence/schema/A_full_schema.txt`

| Check | Result |
|---|---|
| Ledger tail | V128, V129, V130, V133 |
| V129/V130 checksums | MATCH restored PMA bytes |
| `/v1/me` columns | `birth_year`, `location_text`, `location_consent_granted` |
| `personal.bill` | present with 9 constraints and 3 indexes |
| V131 / V132 ledger rows | 0 / 0 |
| `ledger_n` | 128 |

V133 applied because it remains on the dirty working-tree order. This package did not restore V133.

## 3. Scenario C — database already containing V129 and V130

Log: `evidence/migrate/C_repeat_install.log`

Second `--install-only` against the Scenario A database skipped every applied name, including:

```
SKIP (ledger): V128__biz_amd_int_001_shared_engine_accounts.sql
SKIP (ledger): V129__user_profile_account_fields.sql
SKIP (ledger): V130__personal_money_goal_target_and_bill.sql
SKIP (ledger): V133__planning_item_packing_fields.sql
Schema installation complete (V001–V029 + V031+; V030 skipped)
```

`applied_at` values stayed the Scenario A timestamps. Evidence: `evidence/migrate/C_applied_at_after_repeat.txt`

## 4. Ordering, transactions, repeats

| Property | Result |
|---|---|
| Order | V129 after V128, V130 after V129, dirty V133 after V130 |
| `--check-order` | 131 entries cover disk |
| Transaction wrapper | each file runs in `BEGIN` / `COMMIT`; failures `ROLLBACK` |
| Repeat | Scenario C skip-stable |
| Advisory lock | migrator uses `pg_try_advisory_lock(hashtext('momentra_migrations'))` |

## 5. Verdict

Fresh install of the approved working-tree chain passed. Repeat install skipped matching V129 and V130 ledger rows. The original 498 PENDING database was unused.
