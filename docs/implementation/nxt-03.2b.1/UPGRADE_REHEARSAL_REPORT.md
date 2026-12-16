# UPGRADE_REHEARSAL_REPORT

**Package:** NXT-03.2B.1  
**Scenarios:** B upgrade through V128 then V129/V130; D later-migration fixture  
**Instance:** `momentra-nxt032b1-postgres` on `127.0.0.1:55432`  
**Fixture databases:** `momentra_nxt032b1_upgrade`, `momentra_nxt032b1_later`

The normal migrator applied missing files. Ledger rows were not inserted by hand. Historical-version restoration is supported by the current runner: skip is by basename, so a later ledgered name does not block a newly listed earlier name.

## 1. Scenario B — migrate through V128, then apply V129 and V130

Fixture mechanics held V129, V130, and dirty V133 off disk and used the HEAD order. `--check-order` reported 128 entries. Evidence: `evidence/migrate/B_head_order_check.txt`

The first V128 install failed at V038 because a newly created database does not inherit `uuid-ossp`:

```
==> V038__moment_create_capability.sql (shared/V038__moment_create_capability.sql)
error: function uuid_generate_v5(uuid, text) does not exist
```

Log: `evidence/migrate/B_through_v128.log`

The failed file rolled back. After `uuid-ossp` and `pgcrypto` were created on the fixture database, the same migrator resumed, skipped ledgered files, applied V038 onward, and stopped at V128.

Log: `evidence/migrate/B_through_v128_resume.log`

```
OK V128__biz_amd_int_001_shared_engine_accounts.sql
Schema installation complete (V001–V029 + V031+; V030 skipped)
```

Before V129/V130: `evidence/schema/B_before_v129_v130.txt`

| Check | Before |
|---|---|
| Ledger tail | V128 only |
| `birth_year` | absent |
| `personal.bill` | absent |
| packing columns | 0 |
| `ledger_n` | 125 |

Approved files and order were restored. The migrator then applied the missing tail:

Log: `evidence/migrate/B_upgrade_v129_v130.log`

```
SKIP (ledger): V128__biz_amd_int_001_shared_engine_accounts.sql
==> V129__user_profile_account_fields.sql (shared/V129__user_profile_account_fields.sql)
OK V129__user_profile_account_fields.sql
==> V130__personal_money_goal_target_and_bill.sql (personal/V130__personal_money_goal_target_and_bill.sql)
OK V130__personal_money_goal_target_and_bill.sql
==> V133__planning_item_packing_fields.sql (group/V133__planning_item_packing_fields.sql)
OK V133__planning_item_packing_fields.sql
Schema installation complete (V001–V029 + V031+; V030 skipped)
```

After: `evidence/schema/B_after_v129_v130.txt`

| Check | After |
|---|---|
| Ledger tail | V128, V129, V130, dirty V133 |
| V129 columns | present |
| `personal.bill` | present, 9 constraints |
| packing columns | 3, from dirty V133 already on the working-tree order |
| V131 columns | 0 |
| V129/V130 checksums | MATCH restored PMA bytes |
| `ledger_n` | 128 |

Dirty V133 applied on this upgrade because it is already on the working-tree order. This package did not restore V133.

## 2. Scenario D — later migration already present

Fixture mechanics held V129 and V130, listed dirty V133 after V128, and installed `momentra_nxt032b1_later`.

Order check: `Order OK: 129 entries cover all on-disk migrations.`  
Evidence: `evidence/migrate/D_v133_first_order_check.txt`

First install log: `evidence/migrate/D_v133_before_v129.log`

```
OK V128__biz_amd_int_001_shared_engine_accounts.sql
==> V133__planning_item_packing_fields.sql (group/V133__planning_item_packing_fields.sql)
OK V133__planning_item_packing_fields.sql
```

Before late V129/V130: `evidence/schema/D_before_late_v129_v130.txt`

| Check | Before |
|---|---|
| Ledger | V128 then V133 |
| `birth_year` | absent |
| `personal.bill` | absent |
| packing columns | 3 |
| `ledger_n` | 126 |

Approved files and order were restored. The runner then applied the missing earlier names even though V133 was already ledgered:

Log: `evidence/migrate/D_late_v129_v130.log`

```
SKIP (ledger): V128__biz_amd_int_001_shared_engine_accounts.sql
==> V129__user_profile_account_fields.sql (shared/V129__user_profile_account_fields.sql)
OK V129__user_profile_account_fields.sql
==> V130__personal_money_goal_target_and_bill.sql (personal/V130__personal_money_goal_target_and_bill.sql)
OK V130__personal_money_goal_target_and_bill.sql
SKIP (ledger): V133__planning_item_packing_fields.sql
```

After: `evidence/schema/D_after_late_v129_v130.txt`

| Check | After |
|---|---|
| `applied_at` order | V128, V133, then V129, V130 |
| V129 columns | present |
| `personal.bill` | present |
| packing columns | 3 |
| V131 columns | 0 |
| checksums | MATCH |
| `ledger_n` | 128 |

The runner applies missing names in current manifest order and skips names already present. That is verified migrator behavior. A forward-repair proposal is unnecessary for this restore.

## 3. Transaction safety

Scenario B first attempt failed inside V038. The migrator rolled that file back. Resume skipped already ledgered names and completed V128. V038 is present on the upgrade ledger after resume. Evidence: `evidence/migrate/B_v038_after_resume.txt`

Each successful apply used the migrator `BEGIN` / `COMMIT` path. No ledger row was written by hand.

## 4. Verdict

Upgrade from a V128 database through restored V129 and V130 passed. A database that already contained later dirty V133 accepted missing V129 and V130 through the normal runner. Historical restoration is supported. Original PMA bytes stayed unchanged after fixture holds.
