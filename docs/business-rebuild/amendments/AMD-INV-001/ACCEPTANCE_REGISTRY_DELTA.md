# Acceptance Registry Delta

## Rules

- Do not replace or delete original mandatory acceptance IDs.  
- New AMD-INV-001 requirements use versioned IDs: `ACC-INV-001-*`.  
- PASS requires executable assertion evidence (PostgreSQL domain fixtures).  
- Design-only / schema-only / mock handlers ≠ PASS.

## New acceptance families (illustrative ID prefixes)

| Prefix | Scope |
|---|---|
| ACC-INV-001-FIN-H-* | Finance hardening: risk facts, approved execution, opening/settlement/FX/correction/tax matrices |
| ACC-INV-001-OVERPAY-* | Combined settle+advance |
| ACC-INV-001-P41-* | Products/units/locations |
| ACC-INV-001-P42-* | Movement ledger / opening quantity |
| ACC-INV-001-P43-* | FIFO / JT_OPENING_STOCK valued |
| ACC-INV-001-P44-* | Reservations |
| ACC-INV-001-P45-* | Orders/quotations |
| ACC-INV-001-P46-* | Receipt/dispatch/handover |
| ACC-INV-001-P47-* | Transfers/custody |
| ACC-INV-001-P48-* | Returns/corrections |
| ACC-INV-001-GATE-* | Combined P3.8/P4.9 integrity |

## Classification vocabulary

PASS | FAIL | BLOCKED | DEFERRED | NOT_EXECUTED

## Traceability columns

requirement ID → source authority → WP → command/query → entity → DB constraint → authz → risk → approval → event → acceptance ID → runtime status → executable test → assertion evidence.