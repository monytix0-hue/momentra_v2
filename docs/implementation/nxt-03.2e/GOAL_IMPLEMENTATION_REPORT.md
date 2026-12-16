# GOAL_IMPLEMENTATION_REPORT

**Package:** NXT-03.2E  
**HEAD:** `93ad8b0e`  
**Schema:** V006 `work.goal` + V130 `target_amount` / `currency_code` / `target_date`. No contribution ledger. No new migration.

## Create

`POST /v1/moments/:momentId/goals` already existed. `createGoal` now persists optional V130 `targetAmount` and `currencyCode`. Isolated suite used `FUTURE_GOAL` because `GOAL_CREATE` is enabled for FUTURE_GOAL / FUTURE_OPPORTUNITY / FUTURE_PIVOT. LIFE_* Personal types return 403 `GOVERNANCE_DENIED`.

## Personal reads and writes added

New `backend/api/src/modules/personal/personal-goal.ts`:

- `GET /v1/personal/goals`
- `GET /v1/personal/goals/:goalId`
- `PATCH /v1/personal/goals/:goalId`

Progress is milestone-derived. `contributionKind` is `INFORMATIONAL_CHECKIN`. No financial transfer is created.

PATCH UPDATE binds `$2` as `owner_user_id`. An earlier unused `$2` produced HTTP 500 `could not determine data type of parameter $2`.

## Isolated results

| Case | Result |
|---|---|
| Create with target `100000.00` INR and date `2027-12-31` | 201; GET returned `targetAmount` `100000.0000` |
| List / get | Owner scoped |
| Milestone check-in COMPLETED | GET `progressPercent` `100.0000`; Activity `MILESTONE_RECORDED` |
| Stored `work.goal.progress_percent` after first check-in | `0.0000` in DB; GET recomputed 100 |
| Edit title | 200 |
| Complete | status COMPLETED, progress 100 |
| Archive | status ARCHIVED |
| Cross-user GET | 404 |

Dump goal row:

```text
target_amount     100000.0000
currency_code     INR
target_date       2027-12-31
progress_percent  0.0000
status            ACTIVE
milestone status  COMPLETED
```

Pulse `planningGoals` attached the same goal with `progressPercent` `100.0000` and `contributionKind` `INFORMATIONAL_CHECKIN`.

## Unsupported / deferred

| Item | Classification |
|---|---|
| Personal financial goal-contribution ledger | DEFERRED_BY_APPROVED_CONTRACT |
| Investment or savings product beyond existing Save money | Not introduced |
| Goal progress invented on the native client | Native reads backend progress; production GET `/v1/personal/goals` returned 404 on the installed APK |

## Native

New goal sheet captured in `69_new_goal.png`. Goal chip selected. Target/duration and target unit fields are present. Save was not posted from the device.
