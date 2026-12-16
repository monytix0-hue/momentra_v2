# BUDGET_IMPLEMENTATION_REPORT

**Package:** NXT-03.2E  
**HEAD:** `93ad8b0e`  
**Schema:** V007 `finance.budget` + `finance.budget_revision`. No category columns. No new migration.

## What already existed

`GET/POST /v1/personal/budgets` and `GET /v1/personal/budgets/:budgetId` were already mounted. Create already stored USER-scoped name, amount, currency and period. `actualSpend` previously summed POSTED PERSONAL EXPENSE only.

## What this package completed

`backend/api/src/modules/finance/personal-budget.ts`:

- `actualSpend` nets POSTED REFUND rows in the same currency and period, then floors at 0.
- VOIDED expenses drop out because status is no longer POSTED.
- DTO now returns `remainingAmount`, `utilizationPercent` and `overspent`.
- PATCH edit/archive writes `budget_revision` on create, amount change, archive and close.
- Currency change is rejected while posted spend exists in the current currency.
- Cross-user GET returns 404.

Mounted routes:

- `GET /v1/personal/budgets/:budgetId/history`
- `PATCH /v1/personal/budgets/:budgetId`

Pulse GET attaches `planningBudgets` at read time from persisted USER DRAFT/ACTIVE budgets.

## Authoritative calculation

Dump after expense `80.00` and refund `30.00`:

```text
actualSpend        50.0000
remainingAmount   950.0000
utilizationPercent  5.0000
overspent         false
```

After the same user's later bill payment `42.00`, Pulse `planningBudgets[0]` reported:

```text
actualSpend        92.0000
remainingAmount   908.0000
overspent         false
```

USD spend `9.00` did not change the INR budget. Isolated suite also voided a later `20.00` expense and kept `actualSpend` at `50`.

Evidence: `evidence/api/live-planning-responses.json`, `evidence/api/nxt-03.2e-planning-acceptance.log`.

## Unsupported / deferred

| Item | Classification |
|---|---|
| Category / subcategory on the budget row | MISSING_SCHEMA |
| Cross-currency aggregation | DEFERRED_BY_APPROVED_CONTRACT |
| Life-expense amount correction | DEFERRED_BY_APPROVED_CONTRACT |
| Dedicated V4.5 budget history chrome | No approved screen; API history exists |

## Native

Android MyMoney Budgets tile opens the existing master4 sheet. Device capture `55_budgets.png` showed `No spending plan` because production HTTPS still returns planning 404. Save was not posted from the device. Preview fixtures stay isolated.
