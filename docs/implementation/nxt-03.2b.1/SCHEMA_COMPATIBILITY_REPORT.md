# SCHEMA_COMPATIBILITY_REPORT

**Package:** NXT-03.2B.1  
**Primary schema:** Scenario A fresh install on rehearsal `momentra_wp_p21_test`  
**Upgrade diffs:** Scenario B `momentra_nxt032b1_upgrade`

Evidence:

- `evidence/schema/A_fresh_schema.txt`
- `evidence/schema/A_full_schema.txt`
- `evidence/schema/A_expense_group_business.txt`
- `evidence/schema/B_before_v129_v130.txt`
- `evidence/schema/B_after_v129_v130.txt`
- `evidence/schema/B_upgrade_full_after.txt`

## 1. `/v1/me` columns and constraints

Fresh install:

| Column | Type | Nullable | Default |
|---|---|---|---|
| `birth_year` | integer | YES | none |
| `location_text` | text | YES | none |
| `location_consent_granted` | boolean | NO | `false` |

Constraint:

```
ck_user_profile__birth_year CHECK (((birth_year IS NULL) OR ((birth_year >= 1900) AND (birth_year <= (EXTRACT(year FROM now()))::integer))))
```

Upgrade fixture B lacked these columns before V129 and gained them after V129.

## 2. Personal bill tables and relationships

`to_regclass('personal.bill')` = `personal.bill` after V130.

Constraints:

| Name | Definition |
|---|---|
| `bill_pkey` | PRIMARY KEY (`bill_id`) |
| `fk_bill__moment` | `moment_id` → `core.moment(moment_id)` ON DELETE RESTRICT |
| `fk_bill__user` | `user_id` → `core.user_profile(user_id)` ON DELETE RESTRICT |
| `fk_bill__account` | `financial_account_id` → `finance.financial_account(financial_account_id)` ON DELETE RESTRICT |
| `fk_bill__payment_expense` | `payment_expense_id` → `finance.expense(expense_id)` ON DELETE RESTRICT |
| `ck_bill__amount` | `amount > 0` |
| `ck_bill__currency` | `currency_code ~ '^[A-Z]{3}$'` |
| `ck_bill__status` | DRAFT, ACTIVE, PAID, VOIDED, CANCELLED |
| `ck_bill__version` | `version > 0` |

Indexes: `bill_pkey`, `ix_bill__user_status` (`user_id, status, due_at`), `ix_bill__moment` (`moment_id, status`).

`work.goal` gained nullable `target_amount NUMERIC` and `currency_code CHAR(3)` with `ck_goal__target_amount` and `ck_goal__currency_code`.

Upgrade fixture B had no `personal.bill` before V130 and had the table after V130.

## 3. Financial account, expense, and refund persistence

Present after the approved chain:

- `finance.financial_account`
- `finance.expense`
- `finance.budget`

Expense columns required by the 03.2A contract: `financial_account_id`, `reversed_expense_id`, `economic_kind`, `created_by_user_id`, `status`.

Relevant foreign keys:

- `fk_expense__account` → `finance.financial_account(financial_account_id)` ON DELETE RESTRICT
- `fk_expense__reversed_expense` → `finance.expense(expense_id)` ON DELETE RESTRICT
- `fk_expense__created_by` → `core.user_profile(user_id)` ON DELETE RESTRICT
- `fk_financial_account__owner_user` → `core.user_profile(user_id)` ON DELETE RESTRICT

Account uniqueness: `uq_financial_account__id_user`, `uq_financial_account__scope_account`.

Indexes include `ix_financial_account__owner_user_status`, `ix_expense__account_time`, `ix_expense__personal_life`.

## 4. Personal and Group compatibility

| Object | After approved chain |
|---|---|
| `personal` tables | 24 |
| `collaboration` tables | 30, including `group_moment_context`, `moment_participant`, `planning_item` |
| Dirty V133 packing columns | 3 on `collaboration.planning_item` |
| Group finance | S3 regression passed on this schema |

V129 is a shared profile change. V130 is Personal money schema. Group tables remain Group-scoped. Dirty V133 remains Group packing schema already on the working tree.

## 5. Business isolation

`business` schema remains present with 40 tables. This package edited no Business SQL and no Business modules. API fail-closed results are in the regression report.

## 6. Optional later schema stayed absent

| Check | Fresh install |
|---|---|
| V131 ledger rows | 0 |
| V132 ledger rows | 0 |
| observation `steps_count` / `distance_meters` | 0 |
| `analytics.attention_capture.duration_minutes` | 0 |

## 7. Before-and-after

| Object | B before V129/V130 | B after | A fresh |
|---|---|---|---|
| V129 profile columns | absent | present | present |
| `personal.bill` | absent | present | present |
| V131 objects | absent | absent | absent |
| Dirty V133 packing | absent on V128-only fixture | present after working-tree tail | present |
| Ledger count | 125 through V128 | 128 | 128 |

Scenario D after late apply matches the same profile and bill objects, with V133 already present beforehand.

## 8. Verdict

The restored chain supplies the `/v1/me` profile columns, Personal bill schema, existing financial account and expense relationships, Personal/Group objects, and Business schema isolation. V131 and V132 objects stayed absent.
