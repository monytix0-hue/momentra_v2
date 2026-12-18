# TRADING_CONCURRENCY_REPORT

**Status:** **PASS** (isolated competing-key subset)

## Cases executed

| Scenario | Keys | Result |
|---|---|---|
| Two CollectMoney full settlements on one AR | Different idempotency keys | One 200, peer 400; outstanding 0 once |
| Two ReceiveGoods full receipts on one PO line | Different keys | One 200; received_qty = ordered_qty |
| Same-key RecordSale replay | Same key | One obligation (B04.1 retained) |

## Not a substitute

create-then-void was not used. Failures leave no second settlement/receipt.

## Remaining concurrency gaps (NOT_EXECUTED this package)

- Concurrent returns against same source movement
- Concurrent dispatch against same stock
- Concurrent PaySomeone on same AP
- Injected mid-transaction abort/rollback harness
