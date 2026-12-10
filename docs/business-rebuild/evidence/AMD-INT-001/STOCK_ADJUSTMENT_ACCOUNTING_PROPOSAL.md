# STOCK_ADJUSTMENT_ACCOUNTING_PROPOSAL

**Status:** Design proposal — not approved.  
**Proposed roles:** INVENTORY_LOSS (expense, debit normal); INVENTORY_GAIN (income, credit normal — evidenced only).

## Posting contracts

| Case | Contract | Roles |
|------|----------|-------|
| Known-cost shortage | Dr INVENTORY_LOSS / Cr INVENTORY at layer cost | LOSS |
| Evidenced surplus | Dr INVENTORY / Cr INVENTORY_GAIN at evidenced cost | GAIN |
| Approved write-off | Same as shortage after approval; fail-closed without approval | LOSS |
| Damaged retained stock | **No automatic impairment**; condition flag only until explicit write-down command | — |
| Rejected stock | Return/reject movement; cost follows return/GRNI reverse — not automatic LOSS | — |
| Unknown-cost adjustment | **Fail-closed** or require cost evidence; no fabricated cost; no SUSPENSE | — |
| Custody adjustment | Location/custody metadata only if qty unchanged; qty change uses shortage/surplus rules | — |
| Ownership correction | Ownership transfer journals per existing ownership rules; not gain/loss | — |

## Hard rules

- No automatic income for unexplained surplus.  
- No automatic impairment for damaged retained stock.  
- No fabricated cost.  
- No SUSPENSE substitute.  
- Preserve negative-stock hard block.  

## Sufficiency

INVENTORY_LOSS + INVENTORY_GAIN are **sufficient** for qty/cost gain-loss posting if variance, returns, and ownership use existing roles. Price-variance on purchase match remains a separate finance decision (not these roles).
