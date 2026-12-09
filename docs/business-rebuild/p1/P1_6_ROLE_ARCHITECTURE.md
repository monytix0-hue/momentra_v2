# P1.6 Role Architecture

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Proposed role templates (11)

| roleId | name | status | financialVisibility | permissionCount |
|---|---|---|---|---|
| ROLE-TPL-OWNER | Owner | PROPOSED_TEMPLATE | GOVERNANCE | 43 |
| ROLE-TPL-ADMIN | Admin | PROPOSED_TEMPLATE | COMPANY_FINANCIAL | 42 |
| ROLE-TPL-MANAGER | Manager | PROPOSED_TEMPLATE | OPERATIONAL | 30 |
| ROLE-TPL-FINANCE | Finance | PROPOSED_TEMPLATE | OPERATIONAL | 12 |
| ROLE-TPL-SALES | Sales | PROPOSED_TEMPLATE | OPERATIONAL | 7 |
| ROLE-TPL-PURCHASE | Purchase | PROPOSED_TEMPLATE | OPERATIONAL | 6 |
| ROLE-TPL-INVENTORY | Inventory | PROPOSED_TEMPLATE | OPERATIONAL | 6 |
| ROLE-TPL-PRODUCTION | Production | PROPOSED_TEMPLATE | OPERATIONAL | 6 |
| ROLE-TPL-MARKETING | Marketing | PROPOSED_TEMPLATE | OPERATIONAL | 6 |
| ROLE-TPL-CASHIER | Cashier | PROPOSED_TEMPLATE | TRANSACTION_LOCAL | 4 |
| ROLE-TPL-VIEWER | Viewer | PROPOSED_TEMPLATE | OPERATIONAL | 8 |

Templates are **PROPOSED** — not automatically provisioned system roles. Prefer granular permissions + scoped grants over duplicated industry roles.

## Escalation prevention

- Users cannot grant permissions they do not hold.
- Custom roles cannot exceed delegator authority.
