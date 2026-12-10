# Account Catalog Delta — AMD-INT-001

## Existing provisioned (15)

CASH, BANK, AR, AP, SALES, COGS, EXPENSE, EQUITY, SUSPENSE, CUSTOMER_ADVANCE, SUPPLIER_ADVANCE, TAX_PAYABLE, TAX_RECOVERABLE, INVENTORY, WIP.

## Approved additions (→ conditional catalog 20)

| Code | Class | Normal | Role |
|------|-------|--------|------|
| GRNI | LIABILITY | CREDIT | Goods received not invoiced |
| INVENTORY_PENDING_RECEIPT | ASSET | DEBIT | Recognized acquisition awaiting physical receipt |
| INVENTORY_LOSS | EXPENSE | DEBIT | Authorized shortage / write-off |
| INVENTORY_GAIN | REVENUE | CREDIT | Evidenced genuine surplus (other income) |
| EXPENSE_CLEARING | ASSET | DEBIT | Restricted temporary production-cost clearing; **zero residual** after completed allocation |

## EXPENSE_CLEARING classification authority

Reconciled to:

- Frozen `JT_PRODUCTION_COST`
- D-05 (manual overhead from eligible expenses)
- Authorized AMD-INT-001 master contract §36 illustrative journal (Dr CLEARING / Cr EXPENSE; Dr WIP / Cr CLEARING)

**Decision:** ASSET / DEBIT temporary clearing — not SUSPENSE; not unrestricted LIABILITY plug.  
Permitted templates only: JT_PRODUCTION_COST (+ authorized correction of same).  
No manual free posting. Residual after successful commit must be zero.

## Prohibitions

No additional overdraft, variance, impairment, or tax accounts without explicit authority.  
Do not post against global system-account identities — resolve company accounts.  
Do not force catalog 20 in runtime until migrations + acceptance for each role activate.
