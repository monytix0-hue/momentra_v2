# CARRY_FORWARD_DEFECT_REGISTER

**Package:** NXT-03.2E  
**Original backlog processed:** no

## Deferred from earlier packages

| Item | Status |
|---|---|
| Original 498 PENDING / 0 PROCESSING / hash `40489f42212fcb4e17f5809956b979aa` | Preserved after restore. Drain still unapproved. |
| 434 unsupported event routing decisions | Carry forward. |
| 8 historical Activity gaps | Carry forward. |
| 314 GRANT/POLICY restore errors | Carry forward. |
| Analytics enqueue failure | Carry forward. |
| Notification worker verification | Carry forward. |
| S1 409 | Historical. Assertion unchanged. |
| S2 `null !== 0` | Historical. Assertion unchanged. |
| iOS Mac compile / device | `NOT_EXECUTED` |

## NXT-03.2E unsupported or incomplete items

| Item | Classification |
|---|---|
| Budget category / subcategory columns | MISSING_SCHEMA. No migration submitted as implementation; a later package would need a migration approval package. |
| Bill recurrence columns | MISSING_SCHEMA |
| Bill reminder configuration | MISSING_SCHEMA |
| Personal financial goal-contribution ledger | DEFERRED_BY_APPROVED_CONTRACT |
| Life-expense amount correction | DEFERRED_BY_APPROVED_CONTRACT |
| Coming Up as a bill list | DEFERRED_BY_APPROVED_CONTRACT |
| Production planning routes on the installed APK | HTTP 404. Full native backend E2E remains NXT-03.2F |
| Dirty V133 / V134 | Present in the dirty worktree and applied by isolated `migrate:install` because the dirty order listed them. Not authored by this package. V131 / V132 remain absent. |

## Operational notes

- Isolated remigrate used `public.momentra_migration_ledger`.
- Isolated outbox after later regressions: 275 PENDING / 4 PROCESSING / 157 PUBLISHED on the disposable volume.
- `claimOutboxBatch(50)` can hide a new expense row when isolated leftover PENDING/PROCESSING is large.
- PERSONAL `GOAL_CREATE` is enabled for FUTURE_GOAL, FUTURE_OPPORTUNITY and FUTURE_PIVOT.
