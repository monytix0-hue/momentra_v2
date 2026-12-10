# WP-P3.4 Command Activation Matrix

Baseline before P3.4: **31** executable commands.  
After P3.4 registration: **33**.

| Command | Handler | Permission | Schema | Template | Eligibility | Activation |
|---|---|---|---|---|---|---|
| CollectMoney | `collectMoneyCommand` | PERM-FIN-POST | `settleObligationSchema` | JT_COLLECTION | JOURNAL_BACKED RECEIVABLE | **EXECUTABLE** (disposable / non-prod) |
| PaySomeone | `paySomeoneCommand` | PERM-FIN-POST | `settleObligationSchema` | JT_PAYMENT | JOURNAL_BACKED PAYABLE | **EXECUTABLE** (disposable / non-prod) |
| AllocateAdvance | — | — | — | JT_ADVANCE_IN | — | **BLOCKED** |

## Connectivity class

Both CollectMoney and PaySomeone: `ONLINE_REQUIRED`.

## Prohibitions preserved

| Rule | Status |
|---|---|
| Retail new customer/PO order engines | UNAVAILABLE |
| Own Business Campaign client collection | Hard deny |
| RecordSale / RecordPurchase / RecordExpense | Not registered |
| Production workers / schedulers | DISABLED |
| Production posting | NOT ACTIVATED |
