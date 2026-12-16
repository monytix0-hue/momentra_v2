# FINANCIAL_SIDE_EFFECT_PROTECTION_REPORT

**Package:** NXT-03.2D  
**Rule:** Activity verification and duplicate event delivery must not recreate financial commands or repeat financial side effects.

## Worker finance posture

The projection worker verifies `projection.recent_activity` and writes `events.event_consumer_state`. It does not call expense, refund, void, income, or movement commands. It does not INSERT or UPDATE `finance.expense` or `finance.financial_movement`.

## NXT-03.2A re-run

Suite: `backend/api/tests/nxt-03.2a-personal-account.test.ts`  
Target: isolated `momentra_wp_p21_test`  
Workers: stopped  
Log: `evidence/regression/nxt-03.2a-acceptance.log`

**7 pass / 0 fail.**

Business probes in that suite remain 501.

## 03.2D financial assertions

From `evidence/runtime/04_nxt032d_activity.log` and `backend/api/tests/nxt-03.2d-personal-activity.test.ts`:

| Check | Result |
|---|---|
| Bank expense stores `financial_account_id` | POSTED row matches Bank id |
| Retry with same Idempotency-Key | same `expenseId`; expense count 1; Activity count 1 |
| Duplicate event delivery | Activity count 1; expense count 1 |
| Worker restart | expense count 1; account unchanged |
| Refund | one refund expense; `REFUND_RECORDED`; original Bank id preserved |
| Transfer `TRANSFER` | 201; 0 Activity rows for `movementId` |

Worker-user SQL after Activity tests (`evidence/sql/02_worker_user_finance_counts.txt` and per-user rows in `evidence/sql/02_isolated_finance_by_user.txt`): each `nxt032d-wrk-*` user had 1 expense and 0 refunds.

After regression, worker-user finance remained 1 expense / 0 refunds per `nxt032d-wrk-*` user (`evidence/sql/05_worker_user_finance_after_regression.txt`).

Expense SQL after the Activity suite: `evidence/sql/02_isolated_expenses.txt`. Refunds use `reversed_expense_id`. Voided expenses remain `VOIDED`.

## 03.2A repair preserved

`backend/api/src/modules/finance/financial-account.ts` SHA-256 remains `1a53c0a24bc846977787f431820e1ca178d8882153b5e1e377b2d6c8518d0ff0`. `git diff HEAD` on that file is empty.

## Verdict

Financial command idempotency from NXT-03.2A still holds on the isolated database. Duplicate worker delivery and projection restart did not create a second expense or refund for the worker-test users.
