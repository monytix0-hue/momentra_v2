# NXT-03.2B.1 Exit Report

**Verdict: PASS WITH GAPS. Stop for review.**

NXT-03.2B reconciliation was accepted. This pass restored original PMA V129 and V130 bytes, rehearsed install and upgrade on new disposable databases, and verified schema, `/v1/me`, 03.2A financial correctness, and outbox isolation. The restore remains uncommitted. NXT-03.2C and NXT-04 stayed unstarted. Production databases stayed unused.

## 1. Exit conditions

| Condition | Result |
|---|---|
| V129 and V130 restored with verified original bytes | **PASS** |
| Fresh installation rehearsal | **PASS** |
| Upgrade rehearsal | **PASS** |
| Migration checksum compatibility | **PASS** — source, restored files, and rehearsal ledgers MATCH |
| Personal profile schema | **PASS** |
| Personal bill schema | **PASS** |
| NXT-03.2A financial correctness | **PASS** — 7/7 |
| No new unexplained regression failures | **PASS** on the 03.2A set — 44 pass / 2 historical fails |
| Business fail-closed | **PASS** — `/v1/business` and `/v1/biz` 501 |
| Existing outbox backlog untouched | **PASS** — 498 PENDING / 0 PROCESSING |

## 2. What was restored

Only original PMA SQL:

- `frds/migrations/shared/V129__user_profile_account_fields.sql`  
  SHA-256 `45381d31f5ad0de4c6a7de2d201b81ef427fe59a99492c6b960c7d82135cd31f`
- `frds/migrations/personal/V130__personal_money_goal_target_and_bill.sql`  
  SHA-256 `7d72e71f552c4bdfc5d09c1cb32da385f8a76afb89f2592b9c1e69ca56591977`

Order after restore:

```
V128__biz_amd_int_001_shared_engine_accounts.sql
V129__user_profile_account_fields.sql
V130__personal_money_goal_target_and_bill.sql
V133__planning_item_packing_fields.sql
```

V131 and V132 stayed absent. Dirty V133 stayed as pre-existing uncommitted Group packing. Life-expense and `resolveUserAccount` stayed at HEAD `3c0b3e49` bytes. Business files stayed unchanged.

## 3. V133 discrepancy

Committed HEAD has no V133. Fresh HEAD schema lacking V133 is expected. Dirty-tree V133 was already untracked before this package. Rehearsals that used the current working-tree order applied that existing V133 line after V130. This package did not restore V133.

## 4. Rehearsal summary

| Scenario | Database | Result |
|---|---|---|
| A fresh approved-chain install | rehearsal `momentra_wp_p21_test` | V129 then V130 applied; schema present |
| B V128 then V129/V130 | `momentra_nxt032b1_upgrade` | missing profile and bill objects appeared after upgrade |
| C repeat install | rehearsal `momentra_wp_p21_test` | V129/V130 skipped; checksums and `applied_at` unchanged |
| D later V133 then missing V129/V130 | `momentra_nxt032b1_later` | runner applied V129/V130 after V133 was already ledgered |

Historical restoration is supported by basename skip. A forward-repair proposal is unnecessary.

The original 498 PENDING database was stopped during rehearsal and restored afterwards with the same census.

## 5. API and regression

- GET/PATCH `/v1/me` passed on the restored V129 columns.
- V130 bill schema is present. The 03.2 suite created and marked paid a bill on the selected account. Bills product completeness remains a separate workstream.
- NXT-03.2A acceptance: 7/7.
- Combined Personal/Group/Business regression: 44/2, same historical S1 409 and S2 `null !== 0`.
- Business remained fail-closed.

## 6. Gaps retained for review

1. The migrator records checksums and skips by basename. Repeat execution is skip-stable for matching rows. The skip path does not re-hash an already ledgered file. Independent checksum comparison was used for this package.
2. Dirty V133 remains on the working-tree order and applied during current-chain rehearsal.
3. S7 `DELETE /me` still returns 500 because erasure writes `push_token = NULL` against V033 `NOT NULL`. GET/PATCH `/v1/me` passed. This erase mismatch is independent of V129/V130 and was left unchanged.
4. Bills and budgets product completeness is still a separate application workstream.
5. V131 and V132 remain unrestored.
6. Original disposable database already contained V129–V133 from earlier work. This package did not migrate it.
7. Restore files remain uncommitted pending review.

## 7. Deliverables

- `docs/implementation/nxt-03.2b.1/BACKEND_WRITE_ALLOWLIST.md`
- `docs/implementation/nxt-03.2b.1/MIGRATION_RESTORATION_REPORT.md`
- `docs/implementation/nxt-03.2b.1/MIGRATION_CHECKSUM_VERIFICATION.md`
- `docs/implementation/nxt-03.2b.1/FRESH_INSTALL_REHEARSAL_REPORT.md`
- `docs/implementation/nxt-03.2b.1/UPGRADE_REHEARSAL_REPORT.md`
- `docs/implementation/nxt-03.2b.1/SCHEMA_COMPATIBILITY_REPORT.md`
- `docs/implementation/nxt-03.2b.1/PERSONAL_API_VERIFICATION_REPORT.md`
- `docs/implementation/nxt-03.2b.1/CROSS_CONTEXT_REGRESSION_REPORT.md`
- `docs/implementation/nxt-03.2b.1/OUTBOX_ISOLATION_REPORT.md`
- `docs/implementation/nxt-03.2b.1/NXT_03_2B_1_EXIT_REPORT.md`
- `docs/implementation/nxt-03.2b.1/evidence/**`

## 8. Stop

Review this package before any commit or push of the restored migrations.

Do not start NXT-03.2C or NXT-04 from this stop. Do not start workers against the 498 PENDING backlog. Do not access production databases.
