# TRADING_REFUND_CONCURRENCY_REPORT — NXT-B04.3

**Runtime:** disposable `momentra-nxt032f-postgres` :55432 / Redis :56380 / volume `momentra_nxt032f_pgdata`  
**Protected backlog:** untouched `498|0|40489f42212fcb4e17f5809956b979aa`

## Financial returns & refunds

| Scenario | Result | Authoritative path |
|---|---|---|
| Unpaid invoice full credit | PASS | `CorrectOrReversePostedRecord` `JOURNAL_ENTRY` → voids OPEN obligation; cash unchanged |
| Partially paid → refund then credit | PASS | SETTLEMENT reverse restores AR; then JOURNAL_ENTRY voids; excess CollectMoney rejected |
| Fully paid actual refund | PASS | SETTLEMENT reverse on original CASH journal lines; then void sale |
| Partial financial credit (reduce without full void) | NOT_SUPPORTED | Documented in approval package — no partial-credit command |
| Full financial credit | PASS | JOURNAL_ENTRY reverse + VOID obligation |
| Actual refund via authorized account | PASS | Settlement reverse uses original settlement journal accounts |
| Return without physical movement | PASS | Financial credit alone; ReturnGoods not required |
| Physical return + financial adjustment | PASS | ReturnGoods inventory-only (`postsFinancial=false`) + separate correction |
| Repeated return / refund | PASS | Duplicate JOURNAL/SETTLEMENT reverse → 400/409 |
| Excess value/qty rejection | PASS | Over-return (B04.2); excess collect after VOID; re-refund blocked |
| Concurrent refunds / credits | PASS | Competing independent HTTP txs → exactly one winner |
| Auto-refund from ReturnGoods | PASS (absent) | Asserted: no new settlement created |

**Code fix:** unpaid accrual journal reverse now voids linked OPEN obligations (`correction-commands.ts`).

## Extended concurrency

| Competing operation | Result |
|---|---|
| CollectMoney (preserved B04.2) | PASS |
| ReceiveGoods (preserved B04.2) | PASS |
| RecordSale same-key replay | PASS (idempotent) |
| RecordPurchase independent keys | PASS (two obligations) |
| PaySomeone competing | PASS (one winner) |
| DispatchGoods competing | PASS |
| ReturnGoods competing | PASS |
| DispatchTransfer competing | PASS |
| Independent second transfer | PASS |
| SETTLEMENT refund competing | PASS |
| JOURNAL_ENTRY credit competing | PASS |

Method: `Promise.all` of independent `/v1/biz/commands` requests (separate DB transactions).

## Suites

- `biz-nxt-b04-3-financial-returns-refunds.test.ts` — 6/6 PASS  
- `biz-nxt-b04-3-concurrency-recon.test.ts` — 5/5 PASS  
- B04.1 + B04.2 Trading suites — preserved PASS (22 Trading tests in combined run)  
