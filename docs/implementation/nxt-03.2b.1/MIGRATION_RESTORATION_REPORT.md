# MIGRATION_RESTORATION_REPORT

**Package:** NXT-03.2B.1 Controlled Migration Integration  
**HEAD checkpoint:** `3c0b3e49`  
**Allowlist:** `docs/implementation/nxt-03.2b.1/BACKEND_WRITE_ALLOWLIST.md`  
**Approval basis:** `docs/implementation/nxt-03.2b/MIGRATION_INTEGRATION_APPROVAL_PACKAGE.md`

V129 and V130 were restored as original PMA SQL. Filenames, bytes, checksums, and verified order were preserved. V131 and V132 stayed off this tree. Dirty-tree V133 stayed in place as existing uncommitted Group packing. PMA was left unmerged. The repaired life-expense and `resolveUserAccount` implementations stayed at the NXT-03.2A bytes. Business files stayed unchanged. The restore remains uncommitted pending review.

## 1. Source verification

Verified against PMA commits `65749be5`, `3b7831fe`, and tip `692a7f75`. Working-tree copies are byte-identical to those sources.

| File | PMA first add | PMA tip | SHA-256 | Bytes |
|---|---|---|---|---|
| `shared/V129__user_profile_account_fields.sql` | `65749be5` | `692a7f75` | `45381d31f5ad0de4c6a7de2d201b81ef427fe59a99492c6b960c7d82135cd31f` | 1337 |
| `personal/V130__personal_money_goal_target_and_bill.sql` | `3b7831fe` | `692a7f75` | `7d72e71f552c4bdfc5d09c1cb32da385f8a76afb89f2592b9c1e69ca56591977` | 2209 |

Evidence: `evidence/migrate/source_checksums.txt`

```
V129_65749_IDENTICAL
V129_692a7_IDENTICAL
V130_3b783_IDENTICAL
V130_692a7_IDENTICAL
```

### Dependency closure

V129 alters `core.user_profile` only. That table exists from V002.

V130 alters `work.goal` and creates `personal.bill`. It references `core.moment`, `core.user_profile`, `finance.financial_account`, and `finance.expense`. Those objects exist from V002, V006, and V007.

V129 and V130 require none of V131, V132, or V133. Rehearsal ledgers contain zero V131 and V132 rows. V131 observation columns and V132 `duration_minutes` stayed absent.

### V133 discrepancy resolved before execution

| Surface | V133 |
|---|---|
| HEAD `3c0b3e49` order and SQL | absent. HEAD order ends at V128 |
| Fresh HEAD schema | lacks V133 because HEAD never listed or shipped V133 |
| Dirty working tree before this package | untracked V133 SQL plus a dirty order line after V128 |
| This restore | kept the existing dirty V133 line. V133 was not restored, rewritten, or deleted by this package |

Committed HEAD has no V133. A fresh HEAD install lacking V133 is the expected HEAD result. The dirty-tree V133 file is a separate Group packing artifact already present before NXT-03.2B.1. Verified source matched the 03.2B classification, so restoration proceeded.

## 2. Restored files

| File | Action |
|---|---|
| `frds/migrations/shared/V129__user_profile_account_fields.sql` | Restored original PMA bytes |
| `frds/migrations/personal/V130__personal_money_goal_target_and_bill.sql` | Restored original PMA bytes |
| `frds/manifest/MIGRATION_ORDER.txt` | Inserted the two restored names after V128 and before the existing dirty V133 line |

Current order tail:

```
V128__biz_amd_int_001_shared_engine_accounts.sql
V129__user_profile_account_fields.sql
V130__personal_money_goal_target_and_bill.sql
V133__planning_item_packing_fields.sql
```

`npm run migrate:check-order` after restore: `Order OK: 131 entries cover all on-disk migrations.`  
Evidence: `evidence/migrate/final_check_order.txt`

## 3. Protected files

Working-tree SHA-256 matches HEAD `3c0b3e49`:

| File | SHA-256 |
|---|---|
| `backend/api/src/modules/finance/financial-account.ts` | `1a53c0a24bc846977787f431820e1ca178d8882153b5e1e377b2d6c8518d0ff0` |
| `backend/api/src/modules/personal/life-expense.ts` | `7fabcacf5dda156db97dff1e9362ae72d49509c382e9c42039f211b381df31dd` |

V131 and V132 files remain absent from disk.

## 4. Git state

```
 M frds/manifest/MIGRATION_ORDER.txt
?? frds/migrations/personal/V130__personal_money_goal_target_and_bill.sql
?? frds/migrations/shared/V129__user_profile_account_fields.sql
```

Dirty V133 remains untracked. Nothing in this package was committed or pushed.
