# PERSONAL_BACKEND_INTEGRATION_APPROVAL_PACKAGE

**Status:** Approval required. Backend and migration files were not modified. PMA was not merged.

This package reconciles `docs/implementation/nxt-03/V129_V132_INTEGRATION_APPROVAL_PACKAGE.md` with the NXT-03.1 financial-account, Activity and worker gaps.

V129–V132 **do not** by themselves honour selected accounts, write Activity, start workers, or mount budgets/bills. The disposable DB already has V129–V132 in the ledger. HEAD HTTP still fails the Personal money correctness gates.

## Classification

### Mandatory Personal corrections (approve before claiming money-complete)

| Item | Why mandatory | Files (after approval) |
|---|---|---|
| Life-expense required `financialAccountId` | Current native POST is 400; omitted field defaults Primary Cash | `backend/api/src/modules/personal/life-expense.ts` |
| Refund uses original `financial_account_id` | HEAD refund calls `resolveUserAccount(..., null)` | same |
| Same-transaction `EXPENSE_RECORDED` Activity insert | Owner GET Activity is empty while expenses exist | same + optional GET DTO `recentActivityId` |
| Worker import retarget + disposable Redis | 243 PENDING never claimed; workers import missing `backend/typescript` | `backend/workers/*/src/index.ts`; disposable `REDIS_URL` |
| Budgets/bills route+service mount | HEAD 404 unmatched routes | `backend/api` router + personal-budget/bill modules |

### Optional Personal enhancements

- GET accounts current-balance field (DTO today has no balance)
- Native Activity `limit=100` vs API cap 50 (pagination only)
- V129 birth-year / location profile fields if `/v1/me` needs them on this API layout
- V131 movement metric extras
- V132 attention `duration_minutes` chips
- Activity historical backfill of existing owner expenses (only with idempotent `source_event_id` plan)

### Unrelated PMA / other changes

- Business schema V120–V128 already on disposable ledger; Business runtime stays fail-closed
- V133 `planning_item_packing_fields` appears on dirty WT `MIGRATION_ORDER.txt` without V129–V132; unrelated to this Personal money package
- Group outbox topics added on the shared disposable DB
- PMA CASH fallback when `financialAccountId` is omitted — **rejected**
- Whole-tree copy of `.worktrees/native-rebuild-on-pma01/backend/typescript`
- Notification worker start / FCM replay
- V103 / production migrator

## V129–V132 row-by-row

HEAD `MIGRATION_ORDER.txt` ends V128 then jumps to V133. Disposable ledger has V129–V132 applied 2026-12-15 14:14:20+00.

### V129 `user_profile_account_fields`

- Purpose: account profile `birth_year` and related account fields
- Required backend services: account / bootstrap
- Dependent endpoints: `/v1/me`, bootstrap
- Native functionality enabled: profile completeness, not expense correctness
- Schema dependencies: `core.user_profile.birth_year`
- Worker dependencies: none
- Business isolation: none
- Required tests: `/v1/me` 200; bootstrap still fail-closed for Business
- Rollback: drop/ignore new columns only on a throwaway DB; never production

### V130 `personal_money_goal_target_and_bill`

- Purpose: goal targets and `personal.bill`
- Required backend services: personal-budget, personal-bill, goal target reads
- Dependent endpoints: `/v1/personal/budgets`, `/v1/personal/bills` (HEAD still 404)
- Native functionality enabled: ungated budgets/bills **after** routes exist
- Schema dependencies: `personal.bill`, goal target columns
- Worker dependencies: bill due reminders later; not required to list bills
- Business isolation: none if Personal-only routes
- Required tests: GET 200 empty; POST idempotent; mark-paid uses bill `financial_account_id`
- Rollback: leave tables; unmount routes

### V131 `personal_movement_metrics_and_observation_void`

- Purpose: movement metrics and observation void extras
- Required backend services: movement / observation
- Dependent endpoints: observation POST already exists on HEAD; PMA extras are not integrated
- Native functionality enabled: richer movement/void metrics
- Schema dependencies: V131 columns
- Worker dependencies: none for the write path
- Business isolation: none
- Required tests: observation POST still 200; void extras if mounted
- Rollback: unused columns can remain

### V132 `attention_capture_duration_minutes`

- Purpose: attention capture duration
- Required backend services: attention capture
- Dependent endpoints: attention GET/POST
- Native functionality enabled: duration chips
- Schema dependencies: `analytics.attention_capture.duration_minutes`
- Worker dependencies: none
- Business isolation: none
- Required tests: duration persisted when posted
- Rollback: ignore column

PMA commit line historically: R01–R03 / ME → FC01 → P01 → P02 → P03 (+V130) → P04 (+V131) → PMA01 (+V132). Cherry-pick, do not merge the PMA worktree wholesale.

## Minimum-scope backend integration proposal (single package)

Approve a disposable-only worktree from current `backend/api` layout:

1. **Life-expense contract**
   - Required UUID `financialAccountId`
   - No CASH fallback on this route
   - Persist selected id
   - Refund uses original account
   - Insert/void Activity in the same transaction with `ON CONFLICT (user_id, source_event_id)`
2. **Activity DTO** include `recentActivityId`
3. **Budgets/bills** copy only the PMA personal-budget/bill modules + router mounts needed for GET/POST/mark-paid
4. **Migrations** append V129–V132 after V128 on that worktree **if** HEAD sources still lack them. Disposable ledger already has them; do not re-apply blindly; never production.
5. **Workers** retarget imports to `backend/api/src`; set disposable `REDIS_URL`; start outbox + projection only after Activity writes exist. Freeze PENDING. No Group replay. No notification replay.
6. **Keep** `BIZ_V1_RUNTIME` off; `/v1/business` 501; `/v1/biz` 501
7. **Tests** listed in the financial, Activity, worker and budgets reports, plus native account→expense E2E against disposable only

Do not assume this package is already applied. Native continuation remains fail-closed until approval.

## Explicit non-goals

- Production DB
- Worker start without approval
- Fabricated Activity rows
- Silent default account
- NXT-04
