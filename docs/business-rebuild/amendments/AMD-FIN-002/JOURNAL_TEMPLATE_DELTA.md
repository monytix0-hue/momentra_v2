# Journal Template Delta

## New / activated

| Template | Command | Lines |
|---|---|---|
| JT_OPENING_CASH | RecordOpeningCash | Dr CASH / Cr EQUITY (OPENING_BALANCE) |
| JT_OPENING_BANK | RecordOpeningBank | Dr BANK / Cr EQUITY (OPENING_BALANCE) |
| JT_ADVANCE_IN | RecordCustomerAdvance | Dr CASH\|BANK / Cr CUSTOMER_ADVANCE |
| JT_ADVANCE_OUT | RecordSupplierAdvance | Dr SUPPLIER_ADVANCE / Cr CASH\|BANK |
| JT_ADVANCE_APPLY_AR | AllocateAdvance | Dr CUSTOMER_ADVANCE / Cr AR |
| JT_ADVANCE_APPLY_AP | AllocateAdvance | Dr AP / Cr SUPPLIER_ADVANCE |

## Preserved

AMD-FIN-001 JT_OPENING_AR/AP; freeze JT_COLLECTION/PAYMENT/SALE/…; JT_FX_DIFFERENCE_BLOCKED.

SALES maps freeze REVENUE. TAX_* used when tax-complete sale/purchase paths activate (P3.5). Incomplete tax uses SUSPENSE + tax_classification dimension only under approved templates.
