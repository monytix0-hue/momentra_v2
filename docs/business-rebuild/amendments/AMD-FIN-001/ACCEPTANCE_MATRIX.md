# AMD-FIN-001 Acceptance Matrix

| Scenario | Result | Evidence |
|---|---|---|
| Opening AR Dr AR / Cr EQUITY | PASS | biz-opening-accounting.test.ts |
| Opening AP Dr EQUITY / Cr AP | PASS | same |
| Atomic obligation+journal | PASS | journal_entry_id set |
| No revenue/expense/cash/stock/GST | PASS | line account asserts |
| Missing cutover blocks | PASS | ACCOUNTING_CUTOVER_REQUIRED |
| Dates distinct | PASS | original/due/cutover |
| Cutover locked after journals | PASS | ACCOUNTING_CUTOVER_LOCKED |
| JOURNAL_BACKED on list | PASS | obligation queries |
| Incomplete not silently backfilled | PASS | no migration backfill |
| Risk MEDIUM for opening | PASS | classifyCommandRisk |
| CollectMoney still blocked | PASS | P3.4 |
