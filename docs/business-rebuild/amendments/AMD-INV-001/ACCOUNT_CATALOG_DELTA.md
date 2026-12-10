# Account Catalog Delta

## Existing (13)

CASH, BANK, AR, AP, SALES, COGS, EXPENSE, EQUITY, SUSPENSE, CUSTOMER_ADVANCE, SUPPLIER_ADVANCE, TAX_PAYABLE, TAX_RECOVERABLE

## Approved additions

| Code | Classification | Normal balance | Notes |
|---|---|---|---|
| INVENTORY | Asset | Debit | Company-owned stock valuation; JT_OPENING_STOCK, JT_COGS_FIFO |
| WIP | Asset | Debit | Shared production stage; P7 workflows not activated |
| EXPENSE_CLEARING | Restricted clearing | Credit/debit per template | **Provisioning blocked** until classification, permitted templates, source expense eligibility, allocation limits, reconciliation lifecycle, and correction behaviour are fully established (DEC-INV-ACCT-CATALOG-01) |

## Role resolution

- **EXPENSE_OR_INVENTORY** → INVENTORY for eligible owned stock acquisition; EXPENSE for eligible non-stock acquisition.  
- **WIP_OR_INVENTORY** → per authorized production stage and source evidence.  
- Raw materials / packaging / FG / by-products = inventory **subledger** classifications unless separate approved account roles exist.

## Expected count

16 subject to EXPENSE_CLEARING activation. If clearing contract incomplete, catalog may remain 15 provisioned roles with EXPENSE_CLEARING path **blocked** — do not invent semantics to force 16.

No SUSPENSE substitute for inventory.