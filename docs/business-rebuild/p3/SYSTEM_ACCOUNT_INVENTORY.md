# System Account Inventory (V114 seed)

Authority: `frds/migrations/business/V114__biz_financial_accounts_foundation.sql` + `p13/tables.json` (`biz.system_account`).

| Code | Name | Class | Normal | Purpose | Company account | Opening-relevant templates |
|---|---|---|---|---|---|---|
| CASH | Cash | ASSET | DEBIT | Cash on hand | Enabled per company | JT_COLLECTION / JT_PAYMENT (`CASH_OR_BANK`) |
| BANK | Bank | ASSET | DEBIT | Bank balances | Enabled per company | JT_COLLECTION / JT_PAYMENT |
| AR | Accounts Receivable | ASSET | DEBIT | Customer obligations | Enabled on opening AR | JT_SALE_ACCRUAL, JT_COLLECTION, JT_CREDIT_NOTE |
| AP | Accounts Payable | LIABILITY | CREDIT | Supplier obligations | Enabled on opening AP | JT_PURCHASE_ACCRUAL, JT_PAYMENT |
| SALES | Sales Revenue | REVENUE | CREDIT | Period sales | — | JT_SALE_ACCRUAL — **must not** credit for opening AR |
| COGS | Cost of Goods Sold | EXPENSE | DEBIT | FIFO COGS | — | JT_COGS_FIFO |
| EXPENSE | Operating Expense | EXPENSE | DEBIT | OpEx | — | JT_EXPENSE — **must not** debit for opening AP |
| EQUITY | Owner Equity | EQUITY | CREDIT | Owner equity / cutover offset candidate | Enabled alongside opening AR/AP | **No frozen opening JT** uses EQUITY today |
| SUSPENSE | Suspense | SUSPENSE | DEBIT | Temporary classification (tax incomplete etc.) | — | Tax suspense paths — **forbidden as opening-balance hide** |

## Opening offset account

Approved opening-balance offset / clearing account is **not** separately coded. Closest existing authority: **EQUITY** (Owner Equity). Using EQUITY for cutover is Alternative A in the alternatives analysis — requires product approval before journal activation. Do not invent `OPENING_CLEARING` without amendment.
