# Risk and Approval — AMD-INT-001

## Classifiers (preserve; do not invent)

- `amd-fin-002.risk.v1`
- `amd-inv-001.risk.v1`

Resolve actual registered versions at runtime. No new risk classes or arbitrary thresholds. No client-authoritative classification. No AI scoring.

## Facts

Server-resolved only. Missing required evidence → **UNAVAILABLE** (not LOW/MEDIUM fallback). Hard integrity failures reject — not approvable HIGH.

## D-12

Quantity/UOM, role template, location, risk, action, amount, exact currency, Moment. NULL dimensions unconstrained. All predicates in a rule must match. Any matching approval wins. No suppress. No self-approval. No owner/emergency exception.

## Combined settlement (DEC-FIN-OVERPAY-01)

Highest applicable component risk; evaluate components + whole command; bind approval to entire immutable payload including allocations and excess confirmation.

## AdjustStock / CorrectPhysicalMovement

Preserve HIGH where approved. Invalid stock/ownership evidence ≠ approvable risk.
