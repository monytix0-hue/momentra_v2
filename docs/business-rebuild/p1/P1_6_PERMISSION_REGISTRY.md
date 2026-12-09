# P1.6 Permission Registry

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Canonical permissions (48)

| permissionId | name | domain | action | financialSensitivity |
|---|---|---|---|---|
| PERM-AUTH-SESSION | Authenticated | auth | execute | low |
| PERM-GOV-OWNER | Owner | gov | execute | low |
| PERM-APPR-ACT | Approve | appr | execute | low |
| PERM-APPR-SUBMIT | Submit | appr | execute | low |
| PERM-MASTER-WRITE | Master Write | master | execute | low |
| PERM-COMM-SALE-WRITE | Sale Write | comm | execute | low |
| PERM-COMM-PURCHASE-WRITE | Purchase Write | comm | execute | low |
| PERM-COMM-EXPENSE-WRITE | Expense Write | comm | execute | low |
| PERM-FIN-POST | Finance Write | fin | execute | high |
| PERM-FIN-CORRECT | Finance Correct | fin | execute | high |
| PERM-ORD-WRITE | Orders Write | ord | execute | low |
| PERM-INV-MOVE | Inventory Write | inv | execute | medium |
| PERM-INV-CORRECT | Inventory Correct | inv | execute | medium |
| PERM-MFG-WRITE | Production Write | mfg | execute | low |
| PERM-MFG-CORRECT | Production Correct | mfg | execute | low |
| PERM-MFG-QC | Qc Write | mfg | execute | low |
| PERM-MKT-CAMPAIGN | Campaign Write | mkt | execute | low |
| PERM-MKT-CREATIVE | Creative Write | mkt | execute | low |
| PERM-MKT-RESULTS | Results Write | mkt | execute | low |
| PERM-MKT-BOOKING | Booking Write | mkt | execute | low |
| PERM-PLAN-WRITE | Plan Write | plan | execute | low |
| PERM-ACT-WRITE | Activity Write | act | execute | low |
| PERM-MEM-WRITE | Memory Write | mem | execute | low |
| PERM-DRAFT-WRITE | Draft Write | draft | execute | low |
| PERM-GOV-COMPANY-READ | Read company profile | governance | read | low |
| PERM-GOV-MEMBER-READ | Read memberships | governance | read | low |
| PERM-GOV-MEMBER-WRITE | Manage memberships and roles | governance | write | low |
| PERM-GOV-SETTINGS-WRITE | Update company settings | governance | write | low |
| PERM-MOMENT-READ | Read Moment metadata | moment | read | low |
| PERM-MOMENT-WRITE | Manage Moment lifecycle | moment | write | low |
| PERM-MOMENT-RESTRICTED | Access restricted Moment | moment | restricted_access | low |
| PERM-LOC-READ | Read assigned locations | location | read | low |
| PERM-LOC-WRITE | Manage location assignments | location | assign | low |
| PERM-LOC-SOURCE | Consume stock at source location | location | source_dispatch | low |
| PERM-LOC-DEST | Receive stock at destination location | location | destination_receive | low |
| PERM-FIN-READ | Read operational finance balances | finance | read | high |
| PERM-FIN-PROFIT-READ | Read company-wide profit and margins | finance | profit_read | high |
| PERM-FIN-TX-LOCAL | See prices on authorized transactions only | finance | local_price | high |
| PERM-INV-READ | Read inventory balances | inventory | read | low |
| PERM-ANALYTICS-READ | Read widgets, metrics, drilldowns | analytics | read | medium |
| PERM-ATTN-READ | Read attention signals | attention | read | low |
| PERM-MEM-READ | Read Memory timeline | memory | read | low |
| PERM-STORY-READ | Read Moment Stories | memory | read | low |
| PERM-STORY-EXPORT | Export stories | memory | export | low |
| PERM-MEDIA-READ | Download media via signed URL | media | read | low |

*Full list:* `registries/p16/permission-registry.json`

## Command alias map

Command registry `requiredPermissions` map to canonical IDs via `commandAliases` (e.g. `finance.write` → `PERM-FIN-POST`).
