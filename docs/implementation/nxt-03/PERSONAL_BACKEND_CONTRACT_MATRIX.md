# PERSONAL_BACKEND_CONTRACT_MATRIX

Reverified against current HEAD API (`backend/api`) on the disposable local instance. Prior R01 / ME01 evidence reused as references, then rechecked. Continuation reverify: `evidence/backend/reverify_*.json` / `.txt`.

| Route | Auth | Idempotency | Status on disposable HEAD | Native use |
|---|---|---|---|---|
| GET `/health/ready` | n/a | n/a | 200 `{"status":"ok"}` on continuation | API liveness |
| GET `/v1/me` | dev uid | n/a | 200; birthYear null | bootstrap |
| GET `/v1/personal/pulse` | yes | n/a | 200 | Pulse |
| GET `/v1/personal/activity` | yes | n/a | 200 items empty after writes; continuation still `items: []` | Activity |
| GET `/v1/personal/life` | yes | n/a | 200 | Life |
| GET `/v1/personal/memory` | yes | n/a | 200 | Memory |
| GET `/v1/personal/experience` | yes | n/a | 200 | Pulse mapping |
| GET `/v1/personal/moments` | yes | n/a | 200 | Moments |
| GET `/v1/personal/attention` | yes | n/a | 200 | Inbox / attention |
| GET `/v1/personal/setups` | yes | n/a | 200 | New Moment |
| GET `/v1/financial-accounts` | yes | n/a | 200 JsonArray; continuation `data` is list length 2 | Accounts picker |
| POST `/v1/financial-accounts` | yes | required | 201 | Add account |
| GET `/v1/finance/expense-categories` | yes | n/a | 200 FOOD-* codes | **not used** for POST; native keeps P-codes |
| POST `/v1/personal/expenses` | yes | 8–128 | 201; 400 without key / FOOD codes | Expense QA |
| PATCH `/v1/personal/expenses/:id` | yes | required | 200 | Activity edit when expense |
| POST `.../refund` | yes | required | 201 | Refund QA |
| POST `.../void` | yes | required | 200 | Delete expense |
| POST `/v1/personal/setups/:code/activate` | yes | required | mounted | Moment activate |
| POST `/v1/moments/:id/income` | yes | required | mounted | Income |
| POST `/v1/moments/:id/movements` | yes | required | mounted | Transfer / Save money |
| POST `/v1/moments/:id/observations` | yes | required | mounted | Mood / workout / sleep |
| POST lifestyle / relationship / future / goals / milestones | yes | required | mounted | matching QA |
| GET `/v1/personal/budgets` | yes | n/a | **404** on continuation | gated |
| GET `/v1/personal/bills` | yes | n/a | **404** | gated |
| `/v1/business` `/v1/biz` | — | — | **501** BUSINESS_UNAVAILABLE on continuation | Business panel |

## Write checks executed
Authentication: ALLOW_DEV_AUTH. Authorization / ownership: user A writes; user B activity blob did not contain A's merchant names (feeds empty). Validation: missing idempotency 400; FOOD area 400. Response handling: envelopes with resource ids. Idempotency replay returned the same expenseId. Persistence: SQL rows still present on continuation (`Coffee corrected` POSTED 180; refund reversal 90 POSTED; VoidTaxi VOIDED). Error recovery: 400s recorded. Refresh: activity projection did not update. Isolation: no production database access.

API process remains connected to `127.0.0.1:55432`. Marker `momentra-local-disposable-wp-p21` / `disposable-local-regression-only`.

Missing `X-Dev-Firebase-Uid` still binds default `dev-local-user`.

Selected account: `payment_source=008e7b98-…` (created bank) while `financial_account_id=e225295c-…` (Primary Cash). Client sends the selected account; backend defaulting remains.

Outbox: 163 PENDING on the disposable instance. Workers cannot start because `backend/workers` import `backend/typescript/src/platform/database/pool` and `backend/typescript` currently contains only `scripts/`. Host Redis 6379 is not published.

## Not claimed
Native device E2E writes. Projection refresh. Honouring selected account as `financial_account_id`. Worker-driven Activity feed.
