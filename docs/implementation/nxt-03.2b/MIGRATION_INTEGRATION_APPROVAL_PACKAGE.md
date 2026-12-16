# MIGRATION_INTEGRATION_APPROVAL_PACKAGE

**Status: WAITING FOR APPROVAL. Do not restore. Do not execute.**

NXT-03.2B produced a minimum-scope decision. Candidate SQL was inspected on PMA tip `692a7f75` and left off this tree. No migrator install ran. PMA was not merged. Workers were not started. The 498 PENDING outbox rows were not touched. Business functionality was not modified. Production databases were not accessed. Nothing was pushed.

## Requested decision

Approve or reject a **later** pass that restores only the approved SQL files, lists them in a coherent order, and rehearses install/upgrade on a **new throwaway** database. This package does not perform that restore.

## Recommendation (minimum coherent Personal schema)

For the **current** live `backend/api` contract, restore:

1. `frds/migrations/shared/V129__user_profile_account_fields.sql`  
   SHA-256 `45381d31f5ad0de4c6a7de2d201b81ef427fe59a99492c6b960c7d82135cd31f`  
   Source: PMA `65749be5` / tip `692a7f75`
2. `frds/migrations/personal/V130__personal_money_goal_target_and_bill.sql`  
   SHA-256 `7d72e71f552c4bdfc5d09c1cb32da385f8a76afb89f2592b9c1e69ca56591977`  
   Source: PMA `3b7831fe` / tip `692a7f75`

Defer unless separately approved:

3. `frds/migrations/personal/V131__personal_movement_metrics_and_observation_void.sql`  
   SHA-256 `94217f44f2d91726560fff4920264bedf3e425b5db91d91efcecc08e2ae40c6c`  
   **OPTIONAL** for current observation API
4. `frds/migrations/shared/V132__attention_capture_duration_minutes.sql`  
   SHA-256 `813da442afe225356bd31ba84e2ea4474f557bdf2ecaebfa051edcab37406c40`  
   **OPTIONAL** for current attention API

Keep V133 as a **separate Group packing** decision. If V133 remains on the dirty tree, list Personal restores **after V128 and before V133**.

Copy source bytes unchanged. Do not renumber. Do not rewrite disposable ledger rows.

## Why not restore all four automatically

Current `backend/api` already requires V129 columns and V130 `personal.bill`. It does **not** write V131 steps/distance/WALK or V132 attention duration. Restoring unused optional schema is allowed later, but it is not required to make the current Personal account and bills contract installable on a fresh HEAD database.

Restoring V131/V132 without the matching PMA service changes would leave unused columns. Copying those PMA services is a larger application decision and is **not** part of the minimum schema restore.

## Files that must not be overwritten

Protect the NXT-03.2A checkpoint `3c0b3e49`:

- `backend/api/src/modules/finance/financial-account.ts`
- `backend/api/src/modules/personal/life-expense.ts`

PMA life-expense still has optional `financialAccountId` and Cash fallback. PMA refund uses `row.financial_account_id ?? null`. PMA `resolveUserAccount` still uses `if (accountId)`. Those implementations must not replace the repaired Personal contracts.

## Associated service changes

| Restore set | Required associated service change for current API |
|---|---|
| V129 | **none** — account/bootstrap already select the columns |
| V130 | **none** — bill routes/services already query `personal.bill`; budgets already use V007 |
| V131 | current API needs none; PMA movement wiring is a later optional service package |
| V132 | current API needs none; PMA duration wiring is a later optional service package |

Do not import PMA `backend/typescript` services as part of the SQL restore.

## Proposed migration ordering

If the minimum set is approved, and dirty V133 listing is kept:

```
V128__biz_amd_int_001_shared_engine_accounts.sql
V129__user_profile_account_fields.sql
V130__personal_money_goal_target_and_bill.sql
V133__planning_item_packing_fields.sql
```

If V131 and/or V132 are also approved, insert them in filename order after V130 and before V133.

Do **not** append V129–V132 after V133.

Do **not** leave restored SQL on disk without adding the names to `MIGRATION_ORDER.txt`. `--check-order` would fail.

## Fresh-install compatibility

A fresh database from current HEAD stops at V128. Current `/v1/me` and bill routes would fail on missing columns/table.

After an approved restore of V129+V130, a fresh install through the repaired order would provide those objects. V131/V132 remain optional. V133 remains Group packing.

Fresh install rehearsal belongs to the **later approved pass**, on a new throwaway database. This phase did not create that database.

## Existing database upgrade compatibility

| Database | After approved restore, later migrator run |
|---|---|
| Disposable `momentra_wp_p21_test` | V129–V133 already ledgered with matching checksums. Runner would SKIP those names. No re-apply. Do not rewrite ledger. |
| Fresh HEAD through V128 | would apply missing approved names in manifest order |
| Dirty-order DB that applied V133 without V129–V132 | would apply newly listed V129/V130 even though V133 is already present, because skip is by basename. Additive SQL should succeed. Prefer never creating this shape. |

Upgrade on the current disposable DB is not required for schema objects already present. It **is** required later to prove the runner skip path and checksum identity.

## Schema validation queries (for the later approved pass)

Read-only after any later apply:

```sql
SELECT migration_file, checksum, applied_at
FROM public.momentra_migration_ledger
WHERE migration_file >= 'V128'
ORDER BY applied_at, migration_file;

SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'core' AND table_name = 'user_profile'
  AND column_name IN ('birth_year','location_text','location_consent_granted');

SELECT to_regclass('personal.bill') AS personal_bill;

SELECT conname, pg_get_constraintdef(oid)
FROM pg_constraint
WHERE conname IN (
  'ck_user_profile__birth_year',
  'fk_bill__account',
  'fk_bill__payment_expense',
  'ck_bill__status'
);

SELECT indexname FROM pg_indexes
WHERE schemaname = 'personal' AND tablename = 'bill';
```

If V131/V132 are also approved, add checks for `steps_count`, `distance_meters`, widened activity CHECK, and `analytics.attention_capture.duration_minutes`.

Checksums of restored files must equal the SHA-256 values in this package and the disposable ledger.

## Backup strategy (later pass only)

Before any throwaway apply:

1. Confirm disposable identity: host `127.0.0.1`/`localhost`, port `55432`, db `momentra_wp_p21_test`, user `momentra_test`, marker `momentra-local-disposable-wp-p21`, `MOMENTRA_REQUIRE_TEST_DB=1`.
2. `pg_dump` the disposable database to a local file outside git.
3. Rehearse fresh install on a **new** throwaway database name, not by resetting the shared disposable DB that holds the 498 PENDING rows.
4. Never dump, migrate, or restore production / remote Supabase.

This phase did not take a dump and did not reset any database.

## Rollback / forward-repair

FRDS has no down migrations.

| Situation | Strategy |
|---|---|
| Throwaway rehearsal DB | drop/recreate the throwaway database |
| Shared disposable with 498 PENDING | restore from the pre-apply dump; do not delete outbox rows as a migration rollback |
| Additive column already present | leave columns; unmount is unnecessary because current services already expect V129/V130 |
| Checksum mismatch after a rewritten SQL file | stop; do not skip blindly; restore original PMA bytes |
| Production | out of scope; do not run |

Forward-repair for a DB that somehow received V133 without V129/V130: apply the missing additive files in a later approved migrator run. Do not delete the V133 ledger row.

## Regression tests for the later approved pass

Use isolated throwaway writes. Do not start workers. Do not drain the existing 498 PENDING rows.

**Personal**

- GET `/v1/me` 200 on a fresh throwaway DB after V129
- PATCH `/me` birth year / location on that DB
- NXT-03.2A account suite: selected account, omitted/blank fail closed, refund original account, idempotency, cross-user 404
- GET/POST budgets 200 (V007)
- GET/POST bills 200 and mark-paid on selected account after V130
- GET Pulse / Activity / Life / Memory 200
- Retain S1 409 and S2 `null !== 0` as historical fails unless a later test-contract approval changes them

**Group**

- Existing S3 finance foundations
- If V133 is in the rehearsed order, packing columns exist; Group writes remain Group-scoped

**Business isolation**

- GET `/v1/business/companies` 501
- POST `/v1/biz/commands` 501
- `BIZ_V1_RUNTIME` stays off
- No Business module edits

## Worker compatibility implications

V129–V132 do not require workers. Current workers already import `backend/api`. Starting them against the shared 498 PENDING backlog is **NXT-03.2C**, not this restore.

A later migration rehearsal must not point workers at `momentra_wp_p21_test`. If any worker probe is needed, use the existing clone database and dedicated Redis, still only after 03.2C approval.

## Decisions requiring explicit approval

1. Restore V129 SQL bytes onto this tree?
2. Restore V130 SQL bytes onto this tree?
3. Also restore optional V131?
4. Also restore optional V132?
5. Insert approved names after V128 and before V133 in `MIGRATION_ORDER.txt`?
6. Keep untracked V133 on the dirty order, or treat V133 as a separate Group approval first?
7. Authorise a later throwaway fresh-install and upgrade rehearsal?
8. Confirm PMA life-expense / `financial-account.ts` copies remain rejected?

Until those answers exist: **do not restore, do not execute, do not merge PMA.**

## Explicitly not requested in this package

- Production migration
- Ledger rewrite or checksum rewrite
- Worker start or outbox replay
- NXT-03.2C / NXT-03.2D / NXT-04
- Overwriting NXT-03.2A Personal contracts
- Weakening S1 / S2 assertions
