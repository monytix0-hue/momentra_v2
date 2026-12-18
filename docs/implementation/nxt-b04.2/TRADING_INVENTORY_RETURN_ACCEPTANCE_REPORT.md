# TRADING_INVENTORY_RETURN_ACCEPTANCE_REPORT

**Test:** `tests/biz-nxt-b04-2-inventory-returns-concurrency.test.ts`  
**Status:** **PASS** (API isolated)

## Inventory lifecycle

| Step | Result |
|---|---|
| Receive known-cost 20 @ 400 | on_hand A = 20 |
| Duplicate receive | 400 blocked |
| Transfer A→B (request→approve→dispatch→receive) 5 | A=15, B=5 |
| Adjust −2 at A | A=13 |
| Dispatch customer 3 | A=10 |
| Insufficient dispatch 100 | 400 |
| Cross-company receive | 403/404 |

Balances read from `biz.inventory_balance` (authoritative ledger), not client lists.

## Returns

| Step | Result |
|---|---|
| Partial ReturnGoods 3 against receipt of 10 | on_hand 7 |
| Over-return 20 | 400 |
| Independent GST on ReturnGoods | 400 |

Physical return verified. Refund is **not** assumed from ReturnGoods alone (`postsFinancial` false on usable outbound return path). Customer credit/refund remains a separate settlement command when eligible.
