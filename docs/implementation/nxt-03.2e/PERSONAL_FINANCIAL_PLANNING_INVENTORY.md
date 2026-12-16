# PERSONAL_FINANCIAL_PLANNING_INVENTORY

**Package:** NXT-03.2E  
**HEAD:** `93ad8b0e`  
**Authorities:** Personal V4.5 HTML (visual), Master V1.7 handbook (behavioral), approved Personal backend contracts, NXT-03 / 03.1 / 03.2A / 03.2B / 03.2B.1 / 03.2B.2 / 03.2D packages.  
**Rule:** do not rebuild functionality that already satisfies the approved contract. Classification below is the pre-implementation inventory.

## Binding observations

- NXT-03.1 recorded `/v1/personal/budgets` and `/v1/personal/bills` as 404. That note is stale. Current tree mounts both families.
- V130 restored `personal.bill` and goal target columns. Bills require V130. Budgets do not.
- V4.5 HTML is the visual authority. `budgetLeft` is remaining budget. Pay bill counts as spending. Coming Up is Plan / Important date. MyMoney `finance4` opens Budgets and Bills through `master4`.
- Master V1.7 requires Personal accounts, transactions, bills, budgets and goals; create / edit / archive / progress; typed writes; empty states for no upcoming bills, no spending plan and no personal goals; goal progress from explicit check-ins.
- Native NXT compositions already exist. Production writes for Pay bill and master4 Budgets/Bills remain gated on stale 404 copy.

## A. Budgets

| Operation | Classification | Evidence |
|---|---|---|
| Create budget | IMPLEMENTED_NOT_VERIFIED | `POST /v1/personal/budgets`. 03.2 suite creates a budget. Full 03.2E lifecycle not yet executed. |
| Read budget | IMPLEMENTED_NOT_VERIFIED | List and get exist. Owner scoped. |
| Edit budget | MISSING_API | No PATCH route. Schema supports name, amount, currency, period, status. |
| Archive budget | MISSING_API | `status` allows `ARCHIVED` / `CLOSED`. No command. |
| Budget period | IMPLEMENTED_NOT_VERIFIED | `periodStart` / `periodEnd` on create and `actualSpend` window. |
| Category / subcategory association | MISSING_SCHEMA | `finance.budget` has no category columns. Expense categories exist on `finance.expense`. A new migration would be required. |
| Amount and currency | IMPLEMENTED_NOT_VERIFIED | Create schema. Currency ISO-like 3-letter code. |
| Actual spending | PARTIALLY_IMPLEMENTED | Sums POSTED EXPENSE in the same currency and period. Does not subtract POSTED REFUND rows. Voids drop out because status is no longer POSTED. |
| Remaining / utilization / overspend | PARTIALLY_IMPLEMENTED | Clients can subtract `amount - actualSpend`. DTO does not return remaining, utilization or overspend. |
| Budget history | MISSING_API | `finance.budget_revision` exists. Nothing writes or reads it. |
| Personal Pulse integration | PARTIALLY_IMPLEMENTED | Pulse spend maps exist. Remaining budget is not attached from persisted budgets. Native MyMoney uses Pulse spend, not remaining. |
| Cross-currency aggregation | DEFERRED_BY_APPROVED_CONTRACT | No conversion contract. Current spend is currency-scoped. |
| Amount correction | DEFERRED_BY_APPROVED_CONTRACT | Approved life-expense PATCH does not accept amount. Utilization follows the persisted posted amount. |

## B. Bills

| Operation | Classification | Evidence |
|---|---|---|
| Create bill | IMPLEMENTED_NOT_VERIFIED | `POST /v1/personal/bills`. Create may omit `financialAccountId`. |
| Read bill | IMPLEMENTED_NOT_VERIFIED | List and get owner-scoped. |
| Edit bill | IMPLEMENTED_NOT_VERIFIED | PATCH title, amount, currency, due, account, status. Paid bills cannot be patched. |
| Cancel / archive bill | IMPLEMENTED_NOT_VERIFIED | PATCH `CANCELLED` / `VOIDED`. |
| Due date | IMPLEMENTED_NOT_VERIFIED | `dueAt` optional. |
| Amount and currency | IMPLEMENTED_NOT_VERIFIED | Create and patch. |
| Recurrence | MISSING_SCHEMA | V130 has no recurrence columns. Recurring schedule API is EXPENSE/INCOME templates, not bills. |
| Upcoming bills | PARTIALLY_IMPLEMENTED | List orders by `due_at`. No derived upcoming flag. Native Bills tile is gated. Master empty state exists. |
| Overdue status | MISSING_API | Can be derived from `due_at` and unpaid status. Not currently returned. |
| Mark as paid | IMPLEMENTED_NOT_VERIFIED | Requires selected or stored account. Calls life-expense. Already-PAID returns the existing row. |
| Payment association | IMPLEMENTED_NOT_VERIFIED | Stores `payment_expense_id` and selected account. 03.2 suite asserts the selected account. |
| Payment history | PARTIALLY_IMPLEMENTED | One payment expense id and `lastPaidAt`. No separate history table. |
| Coming Up widget | DEFERRED_BY_APPROVED_CONTRACT | V4.5 Coming Up is Plan / Important date. Bills have their own master4 surface and Master empty state. |
| Reminder configuration | MISSING_SCHEMA | No bill reminder columns. Isolated tests must not send real notifications. |
| Duplicate payment prevention | IMPLEMENTED_NOT_VERIFIED | Already-PAID short-circuit plus `status <> 'PAID'` update. 03.2 suite checks the same `paymentExpenseId`. |

## C. Goals

| Operation | Classification | Evidence |
|---|---|---|
| Create goal | IMPLEMENTED_NOT_VERIFIED | `POST /v1/moments/:momentId/goals`. Native New goal posts this route. |
| Edit goal | MISSING_API | No Personal PATCH. |
| Target amount / milestone | PARTIALLY_IMPLEMENTED | V130 columns exist. Create writes title / description / `target_date` only. Milestones exist on `POST .../milestones`. |
| Target date | IMPLEMENTED_NOT_VERIFIED | `targetAt` on create schema. |
| Contributions | DEFERRED_BY_APPROVED_CONTRACT | No approved Personal financial contribution command. Save money is a savings movement and is not a goal contribution ledger. HTML New goal sample uses an amount as a target, not a transfer. |
| Progress | PARTIALLY_IMPLEMENTED | `progress_percent` exists and defaults to 0. No Personal read recomputes progress from milestones. |
| Completion | MISSING_API | Status allows `COMPLETED`. No Personal command. |
| Archive / cancellation | MISSING_API | Status allows `ARCHIVED` / `CANCELLED`. No Personal command. |
| Personal Pulse integration | MISSING_NATIVE_INTEGRATION | Pulse does not attach persisted goals. Native Moments list uses moments, not goals. |
| MILESTONE_RECORDED Activity | IMPLEMENTED_NOT_VERIFIED | PERSONAL milestone create writes Activity in the command transaction. |
| FUTURE_GOAL | PARTIALLY_IMPLEMENTED | Future items and New goal Quick Add exist. Goal create is moment-scoped. |

## D. Related Personal Pulse widgets

| Widget | Classification | Evidence |
|---|---|---|
| Money / spending plan | PARTIALLY_IMPLEMENTED | Native maps experience total or Pulse spend. HTML money card shows budget remaining and savings allocated. Remaining is not live-bound. |
| Coming up | IMPLEMENTED_NOT_VERIFIED | Native mapper uses Plan / Important date activity. Matches V4.5. Do not replace with bills. |
| Journeys / goals on Pulse | PARTIALLY_IMPLEMENTED | Native shows first moments. Goal progress is not attached. |

## E. Related Quick Adds

| Action | Classification | Evidence |
|---|---|---|
| Pay bill | MISSING_NATIVE_INTEGRATION | V4.5 sheet exists. Android/iOS still fail-close with stale 404 copy. Backend create + mark-paid exist. |
| New goal | IMPLEMENTED_NOT_VERIFIED | Native posts `/moments/:id/goals` when a Personal moment exists. Target amount / date from the sheet are not sent. |
| Save money | IMPLEMENTED_NOT_VERIFIED | Native posts `SAVINGS_DEPOSIT`. HTML: cash unchanged / savings allocated. Not a goal contribution API. |
| Expense / Refund | IMPLEMENTED_AND_VERIFIED on 03.2A account contract | Preserve. Utilization must follow those persisted rows. |
| Investment / Adjust balance | DEFERRED_BY_APPROVED_CONTRACT | No approved command. Stay gated. Do not introduce savings/investment product beyond existing Save money. |

## F. Activity integration

| Behavior | Classification | Evidence |
|---|---|---|
| Expense / refund / void Activity | IMPLEMENTED_AND_VERIFIED in 03.2D / 03.2A | Command-side `EXPENSE_RECORDED` / `REFUND_RECORDED`. Worker verify-then-ACK. |
| Bill paid Activity | PARTIALLY_IMPLEMENTED | Mark-paid creates a life expense, which writes `EXPENSE_RECORDED`. Duplicate pay must not create a second expense. |
| Goal milestone Activity | IMPLEMENTED_NOT_VERIFIED | PERSONAL `MILESTONE_RECORDED` in command transaction. |
| Budget / bill create Activity | DEFERRED_BY_APPROVED_CONTRACT | 03.2D made command-side Activity authoritative for supported Personal commands already writing Activity. This package does not invent new Activity codes for budget or bill create. |

## Native prototype surfaces

| Surface | Classification | Evidence |
|---|---|---|
| master4 Budgets / Bills sheet | MISSING_NATIVE_INTEGRATION | Composition exists and stays fail-closed on stale 404 copy. |
| MyMoney Budgets / Bills tiles | MISSING_NATIVE_INTEGRATION | Tiles open the gated master sheet. |
| Empty / loading / error / confirmation states | PARTIALLY_IMPLEMENTED | Existing Personal sheet chrome. Production planning data not bound. |
| Preview fixtures | IMPLEMENTED_NOT_VERIFIED | `previewFixture` path exists and must stay isolated. |

## Decision for this package

Close only gaps that existing schema and approved contracts already support. Do not author migrations for category budgets, bill recurrence or reminder columns. Publish those as unsupported / carry-forward. Do not restore V131–V133.
