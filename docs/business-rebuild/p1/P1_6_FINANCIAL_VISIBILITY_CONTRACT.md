# P1.6 Financial Visibility Contract

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Levels

NONE, TRANSACTION_LOCAL, OPERATIONAL, COMPANY_FINANCIAL, GOVERNANCE

## Role mapping

| roleId | level | mayViewCompanyProfit | financeProfitPending |
|---|---|---|---|
| ROLE-TPL-OWNER | GOVERNANCE | True | — |
| ROLE-TPL-ADMIN | COMPANY_FINANCIAL | True | — |
| ROLE-TPL-MANAGER | OPERATIONAL | False | — |
| ROLE-TPL-FINANCE | OPERATIONAL | False | — |
| ROLE-TPL-SALES | OPERATIONAL | False | — |
| ROLE-TPL-PURCHASE | OPERATIONAL | False | — |
| ROLE-TPL-INVENTORY | OPERATIONAL | False | — |
| ROLE-TPL-PRODUCTION | OPERATIONAL | False | — |
| ROLE-TPL-MARKETING | OPERATIONAL | False | — |
| ROLE-TPL-CASHIER | TRANSACTION_LOCAL | False | — |
| ROLE-TPL-VIEWER | OPERATIONAL | False | — |

## Record vs view

- **Record transaction** requires execute permissions (`PERM-FIN-POST`, `PERM-COMM-SALE-WRITE`, etc.).
- **View historical** aggregates requires `PERM-FIN-READ`; **profit/margins** require `PERM-FIN-PROFIT-READ` (Owner/Admin approved; Finance pending SEC-P16-02).
- **Cashier** (`TRANSACTION_LOCAL`): line prices on authorized sales without company-wide profit.

UX only — never substitutes server permission
