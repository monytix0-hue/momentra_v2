# PERSONAL_FEATURE_DEPENDENCY_MATRIX

**Package:** NXT-03.2B  
**API under inspection:** working-tree `backend/api` after the NXT-03.2A checkpoint  
**Schema under inspection:** disposable DB with V129–V133 already applied; HEAD SQL reconstructed for a fresh install

Schema presence and application logic are separate. A missing column is not the same defect as a missing route, DTO, or worker.

## Matrix

| Feature | Minimum schema already on HEAD | Extra schema from V129–V132 | Current application status on this tree | Fresh HEAD DB risk | What V129–V132 cannot solve |
|---|---|---|---|---|---|
| Personal profile / `/v1/me` | V002 `core.user_profile` | **V129 REQUIRED** | GET `/v1/me` → bootstrap SELECT `birth_year`/`location_*`; PATCH `/me` updates those columns | missing column → query failure | profile UX, consent product rules |
| Financial accounts | V007 `finance.financial_account` | none | GET/POST accounts; list still bootstraps Primary Cash when no id is passed | none from V129–V132 | GET DTO still has no balance field |
| Expense / refund | V007 `finance.expense` + account FK | none | **03.2A repaired:** required UUID; refund original account; explicit id never Cash | none from V129–V132 | Pulse vs stored account balance; GET balance DTO |
| Budgets | V007 `finance.budget` | none (V130 does not create budgets) | `/v1/personal/budgets` mounted; `personal-budget.ts` | none from missing V130 | native budget UX / remaining product gates |
| Bills | none for `personal.bill` | **V130 REQUIRED** | routes mounted; mark-paid calls life-expense with a required account | missing table | bill reminder worker; optional create-bill account still allowed to omit |
| Goals | V006 `work.goal` | V130 target columns **OPTIONAL** for current create | `createGoal` writes title/description/`target_date` only | none for current create | PMA `targetAmount` progress is not on this API |
| Activity projections | V014 `projection.recent_activity` | none | life-expense create/refund writes `EXPENSE_RECORDED` / `REFUND_RECORDED` in-process | none | remaining Activity implementation / historical backfill = **NXT-03.2D** |
| Outbox processing | events/outbox tables already on HEAD | none | writes insert PENDING; census 498 PENDING, 0 PROCESSING | none | worker recovery = **NXT-03.2C**. Do not start workers here |
| Personal Pulse | V014 `projection.personal_pulse` | none | GET `/v1/personal/pulse`; in-process spend bump/reverse after expense/refund | none | Pulse spend is not account-balance truth |
| Personal Moments | core.moment + personal context; V074 drafts | none | GET `/v1/personal/moments`; create uniqueness by life-system category | none | S1 409 is application/test uniqueness, not V129–V132 |
| Life / Live | projection Life read model | none | GET `/v1/personal/life`; honest empty `score: null` | none | S2 `null !== 0` is DTO honesty vs old test |
| Memory | memory tables already on HEAD | none | GET `/v1/personal/memory` | none | Relive/story product completeness |
| Attention | V043 `analytics.attention_capture` | V132 **OPTIONAL** | POST omits duration | none for current POST | duration chips need API + optional V132 |
| Recovery / workout | V044 recovery detail + duration_minutes | V131 **OPTIONAL** | Zod REST…OTHER; no steps/distance | none for current POST | WALK/steps/distance need API + optional V131 |

## Schema vs missing application logic

**Schema-blocked on a fresh HEAD database, while code already exists:**

1. `/v1/me` and bootstrap — V129 columns
2. Personal bills — V130 `personal.bill`

**Code-complete for current routes on HEAD schema, independent of V129–V132:**

- financial accounts
- life-expense / refund account association (03.2A)
- budgets (V007)
- current goal create
- Pulse tables
- Activity table
- Moments / Life / Memory reads
- attention POST without duration
- recovery POST without WALK/steps

**Application still incomplete even after V129–V132:**

- GET account current-balance DTO
- stored account-balance correctness as a first-class read (03.2A verified posted expense/refund sums and Pulse spend, not a balance field)
- worker dispatch of 498 PENDING events
- remaining Activity work outside the in-process life-expense writes
- PMA movement metrics and attention duration, unless later approved
- native E2E
- S1 / S2 historical tests

## NXT-03.2A protection vs candidate migrations and PMA services

Candidate **SQL** V129–V132 does not alter `finance.expense.financial_account_id`, `resolveUserAccount`, or life-expense schemas. Applying those files later is compatible with the 03.2A contract.

Candidate **PMA service** overwrite would regress 03.2A:

| 03.2A contract | Current tree | PMA tip `692a7f75` |
|---|---|---|
| Create `financialAccountId` | required UUID | optional UUID |
| Omitted create account | 400 | `resolveUserAccount(..., body.financialAccountId ?? null)` → Primary Cash |
| Explicit selected id | non-null id, including blank, fail closed | `if (accountId)` — empty string is omitted → Cash |
| Refund account | missing original → 400; then `requireOwnedActiveAccount` | `row.financial_account_id ?? null` → Cash if original missing |
| Ownership / ACTIVE / currency | selected path | selected path when id is truthy |
| Idempotency | `runCommand` + replay actor check | PMA ME work exists; do not replace 03.2A files wholesale |
| Cross-user isolation | owner load 404 | keep current, do not copy older PMA refund fallback |

**Do not overwrite** `backend/api/src/modules/finance/financial-account.ts` or `backend/api/src/modules/personal/life-expense.ts` with PMA `backend/typescript` copies.

Bill mark-paid on this tree requires an account and then calls the repaired life-expense path. Bill **create** still allows omitted `financialAccountId`; that is a bill-draft field, not the life-expense create contract.

Account balance correctness stays separate from Pulse spend. 03.2A proved Pulse `spendByCurrency` and posted sums. GET `/v1/financial-accounts` still returns no balance.

## Features V129–V132 cannot unlock by themselves

- Worker recovery and PENDING dispatch
- Remaining Activity backfill / projection policy
- S1 uniqueness 409
- S2 honest Life score
- Business runtime
- Native visual / device E2E
- Account balance DTO

## Worker compatibility

Current working-tree workers import `../../../api/src/...`, not `backend/typescript`. V129–V132 add no worker-owned tables. Starting workers is still forbidden in this package. Recovery remains NXT-03.2C. Clone DB `momentra_nxt032_worker` exists locally and was not used as a write target.
