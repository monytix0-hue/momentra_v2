# Finance Remaining Product Decisions

Do not reopen approved AMD-FIN-001 / AMD-D12 decisions. MEDIUM opening class was **not** independently product-authorized; runtime corrected to UNAVAILABLE.

## A. Opening cash/bank

| ID | Gap | Alternatives | Recommend | Blocks |
|---|---|---|---|---|
| DEC-FIN-OPEN-CASH-01 | No cash opening command/template | (1) Dr CASH/Cr EQUITY (2) defer (3) new clearing acct | (1) with OPENING_BALANCE class if EQUITY offset continues | P3.2 complete; funding truth |
| DEC-FIN-OPEN-BANK-01 | No bank opening command/template | same | same | P3.2 complete |
| DEC-FIN-OPEN-OD-01 | Negative bank / overdraft | (1) liability account (2) forbid (3) bank contra | **Forbid inventing**; choose explicitly | PaySomeone funding |
| DEC-FIN-OPEN-MULTI-BANK-01 | Multiple bank accounts | single BANK vs named company accounts | Named company accounts under BANK class | Reporting |

## B. Advances / allocations

| ID | Gap | Alternatives | Recommend | Blocks |
|---|---|---|---|---|
| DEC-FIN-ADV-LIAB-01 | Customer advance liability account | new code vs AP misuse vs SUSPENSE | **New liability code** via AMD-FIN-002 | RecordCustomerAdvance |
| DEC-FIN-ADV-ASSET-01 | Supplier advance asset | new code vs AR misuse | New asset code | supplier advances |
| DEC-FIN-ALLOC-MULTI-01 | Multi-obligation allocation UX/order | user-selected only vs optional assist | User-selected only; no silent oldest-first | P3.4 complete |
| DEC-FIN-OVERPAY-01 | Overpayment remainder | reject vs auto-advance | Explicit advance creation | AllocateAdvance |

## C. Tax

| ID | Gap | Notes | Blocks |
|---|---|---|---|
| DEC-FIN-TAX-ACCT-01 | Tax payable/receivable accounts | Statutory review + product | P3.5 GL |
| DEC-FIN-TAX-ROUND-01 | Statutory rounding | Do not invent | P3.5 |
| DEC-FIN-TAX-POS-01 | Place of supply rules | Statutory | P3.5 |
| REL-STAT-01 | Filing/ITC readiness | Remains OPEN | Release |

## D. Remaining posting

| ID | Gap | Blocks |
|---|---|---|
| Engine activation for sale/purchase/expense | Release + package sequence | P3.5+ ops |

## E. Corrections

| ID | Gap | Blocks |
|---|---|---|
| Settlement/opening reversal semantics detail | Mostly frozen under CorrectOrReversePostedRecord | P3.7 runtime |

## F. Risk

| ID | Gap | Recommend | Blocks |
|---|---|---|---|
| DEC-FIN-RISK-MATRIX-01 | Command-specific classes | Approve explicit matrix; until then UNAVAILABLE | Risk-gated policies |

## G. Finance↔Inventory

| ID | Gap | Blocks |
|---|---|---|
| COGS/FIFO/opening stock finance coupling | P4 | JT_COGS_FIFO, RecordOpeningStock |

## Amendment strategy

**AMD-FIN-002** (design-only proposal): advance liability/asset accounts + optional tax accounts + opening cash/bank templates if product selects EQUITY-offset pattern. Not approved. Do not modify freeze / AMD-FIN-001 / AMD-D12.
