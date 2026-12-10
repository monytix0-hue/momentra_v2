# Account Catalog Delta

| Code | Class | Normal | Status |
|---|---|---|---|
| CASH | ASSET | DEBIT | existing |
| BANK | ASSET | DEBIT | existing; multi-instance via company_account |
| AR | ASSET | DEBIT | existing |
| AP | LIABILITY | CREDIT | existing |
| SALES | REVENUE | CREDIT | existing; **alias for freeze REVENUE** |
| COGS | EXPENSE | DEBIT | existing |
| EXPENSE | EXPENSE | DEBIT | existing |
| EQUITY | EQUITY | CREDIT | existing |
| SUSPENSE | SUSPENSE | DEBIT | existing; tax-classification dimension for incomplete tax |
| CUSTOMER_ADVANCE | LIABILITY | CREDIT | **ADD** |
| SUPPLIER_ADVANCE | ASSET | DEBIT | **ADD** |
| TAX_PAYABLE | LIABILITY | CREDIT | **ADD** |
| TAX_RECOVERABLE | ASSET | DEBIT | **ADD** |

Catalog size: **13**. Inventory/WIP: P4.
