# CHECKPOINT_REPORT — NXT-03.2B.1 → NXT-03.2C

**Previous checkpoint:** `3c0b3e49` NXT-03.2A  
**This checkpoint:** `eb0fc76f0264d8712cfd48ce25f877fb9fad3ede`  
**Message:** `fix(db): restore verified Personal V129 and V130 migrations`  
**Branch:** `business-v4-clean`  
**Push:** not performed

NXT-03.2B.1 PASS WITH GAPS was accepted. This local checkpoint records the restored Personal migrations and the accepted reconciliation/rehearsal package before worker recovery.

## Staged contents

| Path | Role |
|---|---|
| `frds/migrations/shared/V129__user_profile_account_fields.sql` | Original PMA V129 bytes |
| `frds/migrations/personal/V130__personal_money_goal_target_and_bill.sql` | Original PMA V130 bytes |
| `frds/manifest/MIGRATION_ORDER.txt` | HEAD order plus V129 and V130 |
| `docs/implementation/nxt-03.2b/**` | NXT-03.2B reconciliation documentation and evidence |
| `docs/implementation/nxt-03.2b.1/**` | NXT-03.2B.1 rehearsal documentation and evidence, including force-added migration/API/regression logs |

Staged SQL checksums:

| File | SHA-256 | Bytes |
|---|---|---|
| V129 | `45381d31f5ad0de4c6a7de2d201b81ef427fe59a99492c6b960c7d82135cd31f` | 1337 |
| V130 | `7d72e71f552c4bdfc5d09c1cb32da385f8a76afb89f2592b9c1e69ca56591977` | 2209 |

Checkpoint order tail:

```
V128__biz_amd_int_001_shared_engine_accounts.sql
V129__user_profile_account_fields.sql
V130__personal_money_goal_target_and_bill.sql
```

`npm run migrate:check-order` with dirty V133 held off disk: `Order OK: 130 entries cover all on-disk migrations.`

## Excluded from the checkpoint

- Dirty `frds/migrations/group/V133__planning_item_packing_fields.sql`
- V131 and V132
- Worker source changes
- Unrelated working-tree changes
- Credentials, `.env`, local configuration, generated binaries

V133 remains untracked on disk after the checkpoint. The approved chain for NXT-03.2C isolated install is the checkpoint order.

## Git state after commit

```
eb0fc76f fix(db): restore verified Personal V129 and V130 migrations
```

60 files changed. Worker recovery files stay uncommitted until review.
