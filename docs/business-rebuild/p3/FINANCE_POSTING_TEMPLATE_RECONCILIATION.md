# Finance Posting Template Reconciliation

Source: `docs/business-rebuild/p1/registries/p13/journal-posting-templates.json`

| Template | Commands | Accounts (summary) | Impl | Gap |
|---|---|---|---|---|
| JT_SALE_ACCRUAL | RecordSale, FastSellCheckout | AR/SALES (+tax TBD) | No | P3.5+/engines |
| JT_PURCHASE_ACCRUAL | RecordPurchase | AP/EXPENSE or inventory | No | engines |
| JT_EXPENSE | RecordExpense | EXPENSE/CASH|BANK | No | |
| JT_COLLECTION | CollectMoney, RecordClientCollection, FastSellCheckout | CASH\|BANK / AR | **CollectMoney yes** | Client collection deferred |
| JT_PAYMENT | PaySomeone | AP / CASH\|BANK | **Yes** | Funding policy |
| JT_ADVANCE_IN | RecordCustomerAdvance | CASH\|BANK / liability TBD | No | Account mapping DEC |
| JT_CREDIT_NOTE | RecordCredit | AR/SALES reverse | No | |
| JT_COGS_FIFO | handover/dispatch | COGS/inventory | No | P4 |
| JT_CLIENT_INVOICE | RecordClientInvoice | AR/revenue campaign | No | |
| JT_PRODUCTION_COST | AllocateEligibleProductionCost | WIP/COGS | No | P4 |
| JT_NONE | drafts/orders/approvals | — | N/A | |
| JT_FX_DIFFERENCE_BLOCKED | settlements/allocate | blocked | Preserve | P3.6 |
| JT_COMMISSION_BLOCKED | — | blocked | Preserve | |
| JT_OPENING_AR/AP | RecordOpening* | AR\|AP / EQUITY | **AMD-FIN** | Amendment templates |
| JT_OPENING_CASH/BANK | — | — | **Missing** | P3.2 gap |

Inventory-linked templates remain P4-dependent.
