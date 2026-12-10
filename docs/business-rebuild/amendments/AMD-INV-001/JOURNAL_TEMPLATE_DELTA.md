# Journal Template Delta

## Add

### JT_OPENING_STOCK

- **Authority:** DEC-INV-OPEN-ACCT-01  
- **Eligibility:** company-owned, known positive cost, cutover, location, UOM, ownership evidence  
- **Lines:** Dr INVENTORY / Cr EQUITY  
- **Source classification:** OPENING_BALANCE  
- **Atomic with:** opening source, movement, balance, FIFO layer, journal, idempotency, audit, events, outbox  
- **Not for:** custody stock, unknown-cost (no fabricated value), zero-value journals

## Activate / reconcile (existing freeze)

| Template | Amendment effect |
|---|---|
| JT_COGS_FIFO | Eligible known-cost owned issue/handover: Dr COGS / Cr INVENTORY; no duplicate sale/AR/cash |
| JT_PURCHASE_ACCRUAL | EXPENSE_OR_INVENTORY resolved; no double INVENTORY/AP; GRNI inventing blocked |
| JT_PRODUCTION_COST | Shared primitive only; EXPENSE_CLEARING path gated; P7 workflows not activated |
| JT_FX_DIFFERENCE_BLOCKED | Preserved |
| JT_COLLECTION / JT_PAYMENT | Combined excess→advance legs when DEC-FIN-OVERPAY-01 confirmed |

## Explicitly not invented

Goods-received-not-invoiced clearing accounts; shrinkage/impairment/variance accounts; zero-value opening journals.