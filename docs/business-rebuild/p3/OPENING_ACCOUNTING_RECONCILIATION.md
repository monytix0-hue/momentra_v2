# Opening Accounting Reconciliation

| Topic | Result |
|---|---|
| Gap class | Was C (missing JT); closed by AMD-FIN-001 |
| Offset account | EQUITY + OPENING_BALANCE classification |
| Templates | JT_OPENING_AR / JT_OPENING_AP |
| Migration | V116 |
| Pre-existing incomplete obligations | Remain ACCOUNTING_INCOMPLETE; no backfill |
| Cash/bank opening | Still deferred (P3.2 residual) |
| Settlement | JOURNAL_BACKED opening AR/AP now eligible for CollectMoney/PaySomeone (WP-P3.4 uncommitted runtime) |
