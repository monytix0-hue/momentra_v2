# AMD-INV-001 — Nine Approved Product Decisions

| ID | Title | Summary |
|---|---|---|
| DEC-INV-OPEN-ACCT-01 | Opening stock accounting | Known-cost owned opening: JT_OPENING_STOCK Dr INVENTORY / Cr EQUITY (OPENING_BALANCE). Unknown-cost: quantity without fabricated value. Custody ≠ company asset. |
| DEC-INV-ACCT-CATALOG-01 | Inventory account roles | Add INVENTORY, WIP; EXPENSE_CLEARING only when full lifecycle established. Resolve EXPENSE_OR_INVENTORY / WIP_OR_INVENTORY. Expected 16 codes subject to reconciliation; do not invent clearing semantics. |
| DEC-INV-POSTING-MAP-01 | Posting-effect reconciliation | Separate commercial / fulfilment / valuation / COGS / cash / tax. No duplicate INVENTORY/AP/revenue. JT_COGS_FIFO for eligible known-cost issue. |
| DEC-INV-P38-GATE-01 | Conditional P4 entry | Do not remove WP-P3.8 globally. Explicit supplement scopes Finance hardening → isolated Inventory infra → command-specific posting → combined P3.8/P4.9. |
| DEC-INV-STOCK-STATE-01 | Stock dimensions | Ownership × location × condition × allocation. Physical/owned/available/in-transit/damaged/rejected semantics. Hard non-negative invariants. |
| DEC-INV-FIFO-BACKDATE-01 | FIFO backdating | Preserve committed allocations. Block silent recalc. Distinct effective/recorded dates. |
| DEC-INV-WIP-BOUNDARY-01 | P4 vs P7 | Shared ledger/FIFO/costing/custody primitives in P4; production workflows deferred to P7. Preserve D-05/D-06/D-24. |
| DEC-INV-RISK-MATRIX-01 | Inventory risk | `amd-inv-001.risk.v1` with exact predicates; UNAVAILABLE when underspecified; integrity before class. |
| DEC-FIN-OVERPAY-01 | Combined settle+advance | Atomic CollectMoney/PaySomeone with explicit allocations + confirmed excess→advance; highest component risk; any matching D-12 approval wins. |

## Binding prior decisions (do not reopen)

D-01, D-02, D-03, D-04, D-05, D-06, D-08, D-09, D-10, D-12, D-15, D-17, D-24, D-25, AMD-D12-001, AMD-FIN-001, AMD-FIN-002.