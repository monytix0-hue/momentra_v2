# PERSONAL_FINANCIAL_FLOW_REPORT

Scope verified against Personal V4.5 MyMoney / finance4: Accounts, Transactions, Budgets, Bills, Subscriptions, Savings, Investments, Loans, Net worth, Reports, Money Inbox. No SMS ingestion. No Account Aggregator.

## Disposable environment
- API `127.0.0.1:3000`
- Postgres `127.0.0.1:55432` / `momentra_wp_p21_test`
- Marker `momentra-local-disposable-wp-p21` / `disposable-local-regression-only`
- Auth: `ALLOW_DEV_AUTH=1` + `X-Dev-Firebase-Uid`
- `MOMENTRA_REQUIRE_TEST_DB=1` so dotenv cannot bind production `DATABASE_URL`
- Node process connected to 55432 (`pg` + `ss`)
- Continuation: `/health/ready` 200; API still established on 55432

## Verified writes (curl, not the device APK)
| Step | Result | Evidence |
|---|---|---|
| GET accounts | 200, `data` is JsonArray | `get_financial-accounts.json`; continuation `reverify_accounts.json` length 2 |
| POST account | 201 `008e7b98-…` NXT03 Bank | `post_account.json` |
| POST expense missing Idempotency-Key | 400 | `e2e.log` |
| POST expense HTML FOOD codes | 400 P-code validation | `e2e.log` |
| POST expense Coffee P1/P1.2 180 | 201 `3e6a6333-…` | `post_expense.json` |
| Replay same Idempotency-Key | same expenseId | `post_expense_replay.json` |
| PATCH merchant | 200 Coffee corrected, version 2 | `patch_expense.json` |
| POST refund 90 | 201 reversal expense `1c1fe2d8-…` | `post_expense_refund.json` |
| POST void VoidTaxi | 200 VOIDED | `post_expense_void.json` |
| SQL persist | Coffee corrected POSTED; RefundLunch 90 + reversal 90 POSTED; VoidTaxi VOIDED | `e2e_followup.log`; continuation `reverify_expense_sql.txt` |

## Account selection gap (R01)
POST expense accepted `paymentSource`. SQL: `payment_source=008e7b98-…` (created bank) but `financial_account_id=e225295c-…` (Primary Cash). HEAD `createPersonalLifeExpense` still calls `resolveUserAccount(..., null)`. Client sends the selected account; backend defaulting remains.

## Gated
HEAD `GET /v1/personal/budgets` and `/bills` → 404 on continuation. UI gates Pay bill / Budgets / Bills. Disposable DB already has `personal.bill` because V129–V132 were applied on that instance; HEAD API does not mount those routes.

## Production device
MyMoney (`18_production_mymoney.png`) shows 1 account, Income/Spent em dash, recorded net as account count. HTML fixture ₹55,000 / ₹65,000 / ₹12,148 is not used in production.

Device writes were not posted. iOS refund client path is now present in source; Mac compile remains NOT_EXECUTED.
