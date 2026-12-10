# WP-P3.2-C — Database Verification

Disposable identity:

| Field | Value |
|---|---|
| DB | `momentra_wp_p21_test` @ `127.0.0.1:55432` |
| Marker purpose | `disposable-local-regression-only` |
| Instance id | `momentra-local-disposable-wp-p21` |
| Redis | `127.0.0.1:56379` (`momentra-wp-p29-redis`) db/15 |

## Catalog

| Metric | Actual |
|---|---|
| `biz` BASE TABLE count | **22** |
| New tables | `system_account`, `company_account` |
| Migration file | `V114__biz_financial_accounts_foundation.sql` |
| Ledger row | present; re-run → SKIP |
| V103 rows | **0** |

## system_account

| Property | Actual |
|---|---|
| PK | `account_code` |
| Classes | ASSET / LIABILITY / EQUITY / REVENUE / EXPENSE / SUSPENSE |
| Normal balance | DEBIT / CREDIT |
| Seed (9) | AP, AR, BANK, CASH, COGS, EQUITY, EXPENSE, SALES, SUSPENSE |
| Scope | Global templates (not company-owned) |
| PUBLIC privileges | REVOKED |

## company_account

| Property | Actual |
|---|---|
| PK | `company_account_id` |
| Unique | `(company_id, account_code)` |
| FK company | `biz.company(company_id)` RESTRICT |
| FK account | `biz.system_account(account_code)` RESTRICT |
| Index | `ix_company_account__company` |
| Auto opening balances | **none** |
| Cross-company ownership | Isolated by `company_id`; enablement of A does not create B rows |
| PUBLIC privileges | REVOKED |

## Journal relationship

| Constraint | Status |
|---|---|
| `fk_journal_line__account_code` → `biz.system_account` | PRESENT |
| Unknown account_code insert | REJECTED |
| Known account scaffold journal | ACCEPTED (non-operational helper) |
| V113 balance + immutability triggers | Still enforced with V114 |

## Distinctions

- **system_account**: global chart templates.
- **company_account**: company-owned enablement mappings (no balances stored).
- Legacy `finance.financial_account` / `fk_revenue__company_account` remain historical Personal/finance schema — not biz V114.
