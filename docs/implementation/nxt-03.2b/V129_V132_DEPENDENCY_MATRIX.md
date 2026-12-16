# V129_V132_DEPENDENCY_MATRIX

**Package:** NXT-03.2B  
**Rule:** each migration is classified independently. All four need not be restored.

Classifications used: `REQUIRED`, `OPTIONAL`, `SUPERSEDED`, `CONFLICTING`, `UNRELATED`, `REQUIRES_FURTHER_REVIEW`.

Source bytes are PMA tip `692a7f75`. Current live API is working-tree `backend/api`. Disposable DB already applied all four.

## Summary

| Version | File | Classification | Why |
|---|---|---|---|
| V129 | `shared/V129__user_profile_account_fields.sql` | **REQUIRED** | Current `/v1/me`, PATCH `/me`, bootstrap, export/erase SELECT/UPDATE `birth_year` / `location_*`. HEAD schema lacks those columns. |
| V130 | `personal/V130__personal_money_goal_target_and_bill.sql` | **REQUIRED** for bills; goal-target columns **OPTIONAL** for current `work.service` | Current mounted bill routes read/write `personal.bill`. Budgets use V007 `finance.budget`. Current goal create does not write `target_amount`. |
| V131 | `personal/V131__personal_movement_metrics_and_observation_void.sql` | **OPTIONAL** | Current observation schema still accepts only REST…OTHER. VOIDED is already allowed by V003/V074. PMA WALK/steps/distance wiring is not on this API. |
| V132 | `shared/V132__attention_capture_duration_minutes.sql` | **OPTIONAL** | Current attention insert omits `duration_minutes`. Column is unused until attention wiring is approved. |
| V133 | `group/V133__planning_item_packing_fields.sql` | **UNRELATED** to this Personal restore | Group packing. Compatible objects. Separate approval. |

No candidate is `SUPERSEDED` or `CONFLICTING` with V133. V131 void extension is largely `SUPERSEDED` by V074 if the only goal were VOIDED, but the WALK/steps/distance objects are new, so the file is **OPTIONAL**, not superseded as a whole.

## V129 `user_profile_account_fields`

**Original purpose:** add account-profile fields already consumed by GET/PATCH `/v1/me` and account export/erase. Comment in the SQL: columns were referenced by TypeScript without a prior FRDS migration (`column "birth_year" does not exist`).

| Concern | Detail |
|---|---|
| Tables created | none |
| Tables modified | `core.user_profile` (V002) |
| Columns | `birth_year INTEGER` nullable; `location_text TEXT` nullable; `location_consent_granted BOOLEAN NOT NULL DEFAULT false` |
| Constraints | `ck_user_profile__birth_year`: null or 1900..current year |
| Indexes | none |
| Foreign keys | none |
| Data transformations | none; `IF NOT EXISTS`; consent default false only |
| Earlier dependencies | V002 `core.user_profile` |
| V133 / later conflict | none; disjoint table |
| API services | `account/service.ts`, `device/bootstrap.ts` |
| Worker dependencies | none |
| Native functionality | profile completeness on Global/account surfaces; not expense correctness |
| Personal impact | `/v1/me` 500 on a fresh HEAD DB until applied |
| Group impact | none |
| Business impact | none; Business stays fail-closed |
| Current live API already reads the columns | yes |

**Classification: REQUIRED** for any database that must serve the current account/bootstrap contract and was created from HEAD.

The disposable DB already has the columns. Fresh HEAD install does not.

V129 does not implement financial-account selection, refunds, Pulse, or Activity.

## V130 `personal_money_goal_target_and_bill`

**Original purpose:** P03 Personal Money goal target amount/currency and `personal.bill`.

| Concern | Detail |
|---|---|
| Tables created | `personal.bill` |
| Tables modified | `work.goal` |
| Columns on `work.goal` | `target_amount NUMERIC(19,4)`; `currency_code CHAR(3)` |
| Bill columns | `bill_id`, `moment_id`, `user_id`, `title`, `amount`, `currency_code`, `due_at`, `status`, `financial_account_id`, `last_paid_at`, `payment_expense_id`, `version`, `created_at`, `updated_at` |
| Constraints | `ck_goal__target_amount`, `ck_goal__currency_code`; bill amount/currency/status/version CHECKs |
| Indexes | `ix_bill__user_status`, `ix_bill__moment` |
| Foreign keys | bill → `core.moment`, `core.user_profile`, `finance.financial_account`, `finance.expense` |
| Data transformations | none; additive `IF NOT EXISTS` |
| Earlier dependencies | V002 user/moment, V006 `work.goal`, V007 `finance.financial_account` and `finance.expense` |
| V133 / later conflict | none |
| API services | current `personal-bill.ts` **requires** `personal.bill`; `personal-budget.ts` uses V007 `finance.budget`; current `work/service.ts` createGoal does **not** write target columns |
| PMA services | PMA `work/service.ts` writes `target_amount` / `currency_code` — not adopted here |
| Worker dependencies | due-date reminders later; listing bills does not need a worker |
| Native functionality | bills after routes exist; budgets already have schema from V007 |
| Personal impact | `/v1/personal/bills` 500 / missing relation on a HEAD-only DB |
| Group impact | none |
| Business impact | `finance.expense` FK is shared table; no Business runtime enablement |

**Classification:**

- `personal.bill` objects: **REQUIRED** for current live bill routes on this tree
- `work.goal` target columns: **OPTIONAL** for current goal create/list
- Budgets: **OPTIONAL** relative to V130; schema already in V007

Restoring V130 as one file is the coherent way to obtain `personal.bill`. Splitting the SQL would rewrite history and is not proposed.

V130 does not mount routes. Routes already exist on this working tree. Schema without the service would still 404; service without the table 500s.

## V131 `personal_movement_metrics_and_observation_void`

**Original purpose:** P04 movement metrics on recovery observations, and VOIDED on life observations when a narrower check exists.

| Concern | Detail |
|---|---|
| Tables created | none |
| Tables modified | `personal.recovery_observation_detail`, conditionally `personal.life_operation_observation` |
| Columns | `steps_count INTEGER`; `distance_meters NUMERIC(12,2)` |
| Constraints | replace activity-type CHECK to add WALK/RUN/CYCLE/STRETCH; steps ≥ 0; distance ≥ 0; status VOIDED only if missing |
| Indexes | none |
| Foreign keys | none new |
| Data transformations | drops and recreates the activity-type CHECK |
| Earlier dependencies | V003 observation, V044 recovery detail, V074 already CHECK `DRAFT,ACTIVE,CORRECTED,VOIDED` |
| V133 / later conflict | none |
| API services | current `life-ops-precision.ts` enum is still `REST,SLEEP,EXERCISE,MEDITATION,SOCIAL,MUSIC,OTHER`; no `stepsCount` writes |
| PMA services | PMA writes `steps_count` / `distance_meters` and accepts WALK — **not** copied onto this tree |
| Worker dependencies | none |
| Native functionality | richer workout metrics **after** API wiring; current Workout POST can succeed without V131 |
| Personal impact | optional experience completeness |
| Group / Business impact | none |

HEAD V044 already has `duration_minutes` on recovery detail. V131 does not add observation duration.

**Classification: OPTIONAL** for current live API.  
**REQUIRES_FURTHER_REVIEW** only if a later product decision claims WALK/steps/distance as a required Personal surface. That claim is not made by NXT-03.2A or current `backend/api`.

VOIDED support is already present after V074. V131 is not required for void.

## V132 `attention_capture_duration_minutes`

**Original purpose:** optional focus duration on `analytics.attention_capture`.

| Concern | Detail |
|---|---|
| Tables created | none |
| Tables modified | `analytics.attention_capture` (V043) |
| Columns | `duration_minutes INTEGER` nullable |
| Constraints | `ck_attention_capture__duration`: null or 1..1440 |
| Indexes | none |
| Foreign keys | none |
| Data transformations | none |
| Earlier dependencies | V043 |
| V133 / later conflict | none |
| API services | current `attentionCaptureSchema` has no `durationMinutes`; insert omits the column |
| PMA services | PMA insert writes `duration_minutes` — not adopted here |
| Worker dependencies | none |
| Native functionality | duration chips only after API wiring |
| Personal impact | optional attention completeness |
| Group / Business impact | none |

**Classification: OPTIONAL** for current live API. Apply only if attention duration is approved as a required surface.

## V133 relative to V129–V132

V133 is Group packing. It is **UNRELATED** to restoring Personal V129–V132. It is also **not CONFLICTING**: objects do not overlap. Dirty order that applies V133 immediately after V128 is incomplete for Personal, not a V133 schema conflict.

## Dependencies that restoring SQL cannot close

| Gap | Why V129–V132 cannot close it |
|---|---|
| NXT-03.2A selected-account contract | Application Zod + `resolveUserAccount` + refund original account. Already repaired in code. |
| Pulse spend vs account balance | Pulse is `projection.personal_pulse` / expense sums. GET accounts still has no balance DTO. |
| Activity remaining work | Life-expense already writes `projection.recent_activity`. Historical backfill / remaining Activity implementation is NXT-03.2D. |
| Outbox PENDING 498 | Worker recovery is NXT-03.2C. Migrations do not dispatch events. |
| S1 Life Operations 409 | Test type selection + `assertNoActivePersonalSystem`. |
| S2 Life score `null !== 0` | Honest empty Life DTO. |
| Business isolation | Independent of V129–V132. |

## Restore implication

Minimum schema restore for **current** live Personal account + bills contract on a HEAD-created database: **V129 and V130**.

V131 and V132 remain optional unless a later approval expands the Personal surface to PMA movement metrics or attention duration.

A coherent historical sequence, if all four are later approved, is still V128 → V129 → V130 → V131 → V132 → V133. That sequence is an ordering decision, not a claim that V131 and V132 are required today.
