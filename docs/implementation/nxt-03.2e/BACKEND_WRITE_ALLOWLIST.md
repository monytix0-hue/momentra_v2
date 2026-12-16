# BACKEND_WRITE_ALLOWLIST

**Package:** NXT-03.2E Personal budgets, bills and goals  
**Published:** 2026-12-16, before any NXT-03.2E source edit  
**HEAD / checkpoint preserved:** `93ad8b0e` (`fix(account): remove device tokens safely during transactional account deletion`)  
**Previous preserved HEAD:** `cd444dee`  
**Stop rule:** do not restore V131, V132 or V133. Do not author new migrations. If a required field has no schema, stop and submit a migration approval package. Do not start NXT-03.2F or NXT-04. Do not commit NXT-03.2E until review. Do not push.

Backend and native write authorization is limited to the files in sections 2–5. Everything else is read-only.

---

## 1. Verified baseline (read-only facts)

| Fact | Evidence |
|---|---|
| Live budget routes are mounted | `GET/POST /v1/personal/budgets`, `GET /v1/personal/budgets/:budgetId` in `router.ts` |
| Live bill routes are mounted | `GET/POST /v1/personal/bills`, `GET/PATCH /v1/personal/bills/:billId`, `POST .../mark-paid` |
| Budget schema | V007 `finance.budget` + `finance.budget_revision`. No category columns |
| Bill schema | V130 `personal.bill`. No recurrence or reminder columns |
| Goal schema | V006 `work.goal` + V130 `target_amount` / `currency_code` |
| Budget `actualSpend` currently sums POSTED PERSONAL EXPENSE only | `personal-budget.ts` `actualSpend` |
| Life-expense PATCH does not accept amount | `updatePersonalLifeExpenseSchema` |
| Refunds persist POSTED REFUND rows | `refundPersonalLifeExpense` |
| Voids set `status = 'VOIDED'` | `voidPersonalLifeExpense` |
| Mark-paid requires a selected or stored account and calls life-expense | `markPersonalBillPaid` |
| Goal create is `POST /v1/moments/:momentId/goals` and does not persist V130 target columns | `work/service.ts` `createGoal` |
| PERSONAL milestone create writes `MILESTONE_RECORDED` in the command transaction | `createMilestone` |
| Pulse GET returns `widget_payload` spend maps | `getPersonalPulse` |
| NXT native still fail-closes Pay bill / master4 Budgets-Bills on stale 404 copy | `PersonalHost.kt` / `PersonalHost.swift` / `PersonalOverlays.kt` |
| V4.5 Coming Up is Plan / Important date, not a bill list | Personal V4.5 HTML |
| V4.5 Pay bill counts as spending and reduces `budgetLeft` | Personal V4.5 HTML |
| Recurring schedules exist for EXPENSE/INCOME templates, not `personal.bill` | `recurring-schedule.ts` |
| V129 SHA-256 | `45381d31f5ad0de4c6a7de2d201b81ef427fe59a99492c6b960c7d82135cd31f` |
| V130 SHA-256 | `7d72e71f552c4bdfc5d09c1cb32da385f8a76afb89f2592b9c1e69ca56591977` |

Authorized functional gaps that can be closed without new schema:

- Budget remaining / utilization / overspend DTO from persisted transactions
- Refund and void adjustment of budget utilization
- Budget edit, archive, revision history
- Bill overdue derived read
- Bill payment history from existing `payment_expense_id` / `last_paid_at`
- Goal list / get / edit / archive
- Persist V130 goal `target_amount` / `currency_code` / `target_date`
- Goal progress from milestone check-ins and stored `progress_percent`
- Pulse read-time attachment of persisted budget, bill and goal records
- Native ungate of verified budget, bill and goal routes using existing V4.5 compositions

Unsupported without new schema or a new approved product rule:

- Budget category / subcategory columns
- Bill recurrence columns
- Bill reminder configuration
- Personal financial goal-contribution ledger
- Amount correction on life-expense PATCH (not on the approved 03.2A schema)

---

## 2. Backend source

| File | Allowed change |
|---|---|
| `backend/api/src/modules/finance/personal-budget.ts` | Net refunds and exclude voided spend. Add remaining / utilization / overspend. PATCH edit and archive. Write and list `budget_revision`. Keep owner-scoped USER budgets. Do not add category fields. |
| `backend/api/src/modules/finance/personal-bill.ts` | Derive `overdue` and `upcoming` on reads. Expose payment history from existing payment columns. Keep mark-paid idempotent and account-required. Do not invent recurrence or reminder fields. |
| `backend/api/src/modules/personal/personal-goal.ts` | New Personal goal read/write service: list, get, patch/archive, V130 target fields, milestone-derived progress. No financial transfers. |
| `backend/api/src/modules/work/service.ts` | Persist optional V130 `target_amount` / `currency_code` on create. Keep existing Group create path. |
| `backend/api/src/modules/projection/service.ts` | Attach persisted planning records to Pulse `widgetPayload` at read time. Do not make Pulse a second Activity writer. |
| `backend/api/src/api/v1/router.ts` | Mount PATCH budget, GET budget history, Personal goal list/get/patch. Keep existing budget/bill routes. Do not change `DELETE /v1/me` deletion behavior. |

---

## 3. Tests

| File | Allowed change |
|---|---|
| `backend/api/tests/nxt-03.2e-personal-planning.test.ts` | New isolated acceptance suite for budget, bill, goal, Pulse, isolation, deletion protection and Business fail-closed. Does not weaken S1/S2 or 03.2A/03.2D/03.2B.2 assertions. |

---

## 4. Native API integration

Preserve V4.5 layouts. Bind existing compositions to live routes. Keep preview fixtures isolated. Do not ungate Investment, Adjust balance, Habit, Plan, Challenge, Important date, Memory, Gift, Travel or Hobby.

| File | Allowed change |
|---|---|
| `Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/data/api/PersonalApi.kt` | Add verified budget, bill and goal HTTP methods. |
| `Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/data/repository/PersonalRepository.kt` | Load and write live planning records. Map Pulse remaining from persisted budget remaining when present. Keep preview fixture mapping separate. |
| `Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/ui/personal/PersonalHost.kt` | Ungate Pay bill, Budgets and Bills against verified routes. Keep fail-closed unsupported actions. |
| `Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/ui/personal/PersonalOverlays.kt` | Bind existing master4 Budgets/Bills sheet to live lists and Save. |
| `Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/ui/personal/PersonalPages.kt` | Bind existing MyMoney Budgets/Bills tiles to live lists. Do not invent balances. |
| `Mobile apps/Momentra_next/Momentra_next/Data/PersonalAPI.swift` | Include `budgetId` / `billId` in resource id parsing if needed. |
| `Mobile apps/Momentra_next/Momentra_next/Personal/PersonalRepository.swift` | Parity with Android planning load/write and Pulse remaining mapping. |
| `Mobile apps/Momentra_next/Momentra_next/Personal/PersonalHost.swift` | Parity ungate for Pay bill and master4 Budgets/Bills. |

---

## 5. Documentation and evidence

| Path | Allowed change |
|---|---|
| `docs/implementation/nxt-03.2e/**` | Package reports and evidence only. |

---

## 6. Explicitly not writable

- `frds/migrations/**` including V129, V130, dirty V133/V134
- `frds/manifest/MIGRATION_ORDER.txt`
- `backend/api/src/modules/personal/life-expense.ts`
- `backend/api/src/modules/finance/financial-account.ts`
- Account deletion modules, auth middleware deletion tombstone behavior
- Projection / notification / scheduler workers
- Business modules, Business routers, Business isolation helpers
- Live production apps `Mobile apps/apk` and `Mobile apps/momentra` except if a later review expands scope
- Original protected Postgres volume and the 498-event backlog
- Credentials, `.env`, local configuration, generated binaries, OpenAPI codegen outputs
- Historical S1 / S2 assertions
