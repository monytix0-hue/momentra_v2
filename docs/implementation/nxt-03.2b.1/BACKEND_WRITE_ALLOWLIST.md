# BACKEND_WRITE_ALLOWLIST

**Package:** NXT-03.2B.1 Controlled Migration Integration  
**Published:** 2026-12-16, before any NXT-03.2B.1 restore edit  
**HEAD / checkpoint preserved:** `3c0b3e49` (NXT-03.2A). Parent remains NXT-03.1 `e43f39ee`.  
**Approval basis:** `docs/implementation/nxt-03.2b/MIGRATION_INTEGRATION_APPROVAL_PACKAGE.md`  
**Authorized restore:** original PMA V129 and V130 SQL bytes only.  
**Stop rule:** do not restore V131, V132, or V133; do not merge PMA; do not replace the repaired life-expense or `resolveUserAccount` implementations; do not modify Business; do not touch the existing 498 PENDING outbox database; do not commit or push; do not start NXT-03.2C or NXT-04.

Write authorization is limited to the files in section 2. Everything else is read-only unless a later approval expands this list.

---

## 1. Source verification completed before this allowlist

| Fact | Evidence |
|---|---|
| V129 filename | `V129__user_profile_account_fields.sql` |
| V129 PMA path | `shared/V129__user_profile_account_fields.sql` |
| V129 source commits | `65749be5` first add; tip `692a7f75` identical bytes |
| V129 SHA-256 | `45381d31f5ad0de4c6a7de2d201b81ef427fe59a99492c6b960c7d82135cd31f` |
| V129 bytes | 1337 |
| V130 filename | `V130__personal_money_goal_target_and_bill.sql` |
| V130 PMA path | `personal/V130__personal_money_goal_target_and_bill.sql` |
| V130 source commits | `3b7831fe` first add; tip `692a7f75` identical bytes |
| V130 SHA-256 | `7d72e71f552c4bdfc5d09c1cb32da385f8a76afb89f2592b9c1e69ca56591977` |
| V130 bytes | 2209 |
| V129 depends on | V002 `core.user_profile` |
| V130 depends on | V002 `core.user_profile` / `core.moment`, V006 `work.goal`, V007 `finance.financial_account` and `finance.expense` |
| V129/V130 require V131, V132, or V133 | no |
| Classification vs 03.2B | unchanged: V129 REQUIRED; V130 REQUIRED for bills |

### V133 discrepancy resolved before execution

The accepted 03.2B reports did **not** claim that committed HEAD contains V133. Re-verified now:

| Surface | V133 |
|---|---|
| HEAD `3c0b3e49` `MIGRATION_ORDER.txt` | ends `V128__biz_amd_int_001_shared_engine_accounts.sql`; **no V133** |
| HEAD SQL | **no** `frds/migrations/group/V133__planning_item_packing_fields.sql` |
| Dirty working tree | untracked V133 SQL and a dirty order line after V128 |
| Fresh HEAD schema | lacks V133 because HEAD never listed or shipped V133 |
| Existing shared disposable DB | already applied V133 on 2026-12-16; that database is out of this rehearsal |

There is no contradiction with the 03.2B classification. Committed HEAD has no V133. Fresh HEAD schema lacking V133 is the expected HEAD install. Dirty-tree V133 is uncommitted Group packing and is **not restored by this package**.

Verified source does **not** contradict the reported classification. Restoration may proceed after this allowlist.

---

## 2. Write allowlist

### 2.1 Authorized restoration

| File | Intended change |
|---|---|
| `frds/migrations/shared/V129__user_profile_account_fields.sql` | Restore original PMA bytes unchanged |
| `frds/migrations/personal/V130__personal_money_goal_target_and_bill.sql` | Restore original PMA bytes unchanged |
| `frds/manifest/MIGRATION_ORDER.txt` | Insert the two restored filenames after V128 and before the existing dirty V133 line. Do not add V131 or V132. Do not remove or rewrite V133. |
| `docs/implementation/nxt-03.2b.1/**` | Allowlist, restoration/checksum/rehearsal/schema/API/regression/outbox reports, evidence logs |

### 2.2 Explicitly forbidden writes

- `frds/migrations/personal/V131__personal_movement_metrics_and_observation_void.sql`
- `frds/migrations/shared/V132__attention_capture_duration_minutes.sql`
- Restoring, rewriting, or deleting `frds/migrations/group/V133__planning_item_packing_fields.sql`
- Any historical SQL rewrite or version renumber
- `backend/api/src/modules/personal/life-expense.ts`
- `backend/api/src/modules/finance/financial-account.ts`
- Business modules, `/v1/biz` runtime flags, `backend/api/src/modules/biz/**`
- `backend/api/src/platform/database/test-database-safety.ts` — do not widen or bypass the disposable identity gate
- Worker start, outbox claim/replay/purge/ack
- Existing shared DB `momentra_wp_p21_test` on the original volume
- Production / remote databases, `.env`, credentials
- Native apps
- Weakening S1 / S2 assertions

If a compile or rehearsal later shows a required write outside this list, stop and republish the allowlist before editing that file.

---

## 3. Isolated rehearsal plan (no source writes)

The official test harness and `MOMENTRA_REQUIRE_TEST_DB=1` accept only `momentra_wp_p21_test` on `127.0.0.1:55432`. The existing database of that name holds 498 PENDING events and must not receive rehearsal writes.

Plan:

1. Record original container, volume, and outbox census.
2. Stop the original Postgres container **without** deleting its volume.
3. Start a new disposable Postgres container on `127.0.0.1:55432` with a fresh volume, approved DB name, extensions, and marker.
4. Create additional isolated databases on that new instance for upgrade / skip / later-migration fixtures.
5. Run the normal migrator. Do not insert ledger rows by hand.
6. Extra fixture databases cannot use test-mode URL identity. Those migrator runs use explicit local `DATABASE_URL` / `DATABASE_URL_DIRECT` on `127.0.0.1:55432` only. Production `.env` must not be the target. This is not a ledger bypass.
7. API and regression tests run only against the new approved-name database on the rehearsal instance.
8. After evidence capture, stop the rehearsal container and restart the original container. Reconfirm the original 498 PENDING census.

Temporary movement of on-disk V129/V130/V133 files during a V128-only or V133-before-V129 fixture is allowed only as rehearsal mechanics. File bytes must be restored unchanged before the approved-chain runs.

---

## 4. Dependency files (read-only)

- `backend/api/scripts/migrate.ts`
- `backend/api/src/platform/database/test-database-safety.ts`
- `backend/api/src/modules/account/service.ts`, `device/bootstrap.ts`
- `backend/api/src/modules/finance/personal-bill.ts`, `personal-budget.ts`
- `backend/api/tests/nxt-03.2a-personal-account.test.ts` and the 03.2A regression set
- PMA worktree SQL used only as the byte source

---

## 5. Proceed / stop

The allowlist matches the authorized 03.2B.1 scope. Restoration of V129 and V130 may proceed on the files in section 2 only.
