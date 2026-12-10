# AMD-INT-001 — Seven Approved Product Decisions

**Authority:** Explicit product authorization for AMD-INT-001 final shared engine closure.  
**Baseline HEAD at authorization:** `70d67a46` · Integrity: `018206a5` · Freeze: `c85b4cda`

| ID | Title | Binding summary |
|----|-------|-----------------|
| DEC-INT-GRNI-01 | Dedicated GRNI liability | Source-linked matching. Eligible company-owned goods received before invoice with known acquisition value: Dr INVENTORY / Cr GRNI. Match: Dr GRNI / Cr AP (+ approved tax/price). No double inventory, AP, or receipt. |
| DEC-INT-IBR-01 | INVENTORY_PENDING_RECEIPT asset | Invoice-before-receipt only with ownership/control + liability recognition evidence: Dr INVENTORY_PENDING_RECEIPT / Cr AP. Receipt: Dr INVENTORY / Cr INVENTORY_PENDING_RECEIPT. No sellable/FIFO qty on pending. Partial source-linked transfer required. Invoice alone ≠ asset. |
| DEC-INT-PRICE-VAR-01 | Source-linked valuation / issued-cost adjustments | Preserve historical FIFO allocations. Allocate receipt↔invoice differences by exact lineage (held / issued / transferred / WIP / returned). No silent historical profit recalc. Unresolved destination → block; no SUSPENSE / invented variance account. |
| DEC-INT-ADJ-ACCT-01 | INVENTORY_LOSS / INVENTORY_GAIN | LOSS = expense; GAIN = other income. Known-cost shortage / approved write-off → LOSS. Evidenced genuine surplus → GAIN. No automatic income for unexplained surplus. No automatic impairment for damaged retained. No fabricated cost. Negative-stock hard block. |
| DEC-INT-EXP-CLEAR-01 | Restricted EXPENSE_CLEARING | Atomic zero-residual clearing. Classification: **ASSET / DEBIT** (temporary), restricted to JT_PRODUCTION_COST lifecycle only. Illustrative: Dr EXPENSE_CLEARING / Cr EXPENSE; Dr WIP / Cr EXPENSE_CLEARING → net Dr WIP / Cr EXPENSE. No unrestricted posting. No SUSPENSE. |
| DEC-INT-CORR-PHYS-01 | CorrectPhysicalMovement | Atomic source-linked reverse + replace with dependency protection. No unrestricted stock edit. No silent FIFO restack. Block unsafe downstream cases. |
| DEC-INT-WIP-SPLIT-01 | P4 / P7 boundary | Shared WIP, cost layers, clearing, conservation, custody, shared correction primitives in **P4**. Production planning/BOM/start/output/QC/job-work workflows in **P7**. Do not implement P7 in AMD-INT-001. |

## Binding prior decisions (do not reopen)

D-01, D-05, D-06, D-10, D-12, D-24, D-25, AMD-D12-001, AMD-FIN-001, AMD-FIN-002, AMD-INV-001 (including DEC-FIN-OVERPAY-01).

## Explicit non-authority

No P5–P11 industry runtime. No statutory activation (REL-STAT-01 OPEN). No invented overdraft/variance/impairment/tax accounts. No push/deploy/production activation.
