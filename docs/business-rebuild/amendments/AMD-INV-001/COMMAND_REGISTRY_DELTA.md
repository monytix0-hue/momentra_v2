# Command Registry Delta

## Principle

Do **not** create new commands from descriptive labels. Reconcile to frozen canonical names.

## Authorized / clarified by AMD-INV-001

| Command | Delta |
|---|---|
| RecordOpeningStock | Known-cost path: JT_OPENING_STOCK + FIFO layer atomic when ready. Unknown-cost: quantity incompleteness. Freeze exception for mandatory unknown-cost ack on opening preserved unless later amendment requires otherwise. Valued path blocked until INV-C dependencies. |
| ReserveStock / ReleaseReservation | No financial/asset movement; availability only |
| ReceiveGoods / DispatchGoods / CompleteHandover | Physical fulfilment; JT_COGS_FIFO on eligible known-cost issue; no duplicate commercial |
| RequestStockTransfer / ApproveStockRequest | Transfer request ≠ unrestricted mutation; ApproveStockRequest retains independent approval |
| AdjustStock / SetStockOwnershipTag | HIGH risk; no silent ownership/financial transfer |
| CollectMoney / PaySomeone | Combined excess→advance per DEC-FIN-OVERPAY-01 |
| Finance opening / settlement / advance / FX / correction / tax commands | Hardening only — authoritative risk facts; no new command IDs |

## Explicitly not added

FastSellCheckout; industry sale/purchase/production workflow commands; GRNI commands; invented condition-transition commands; new public overpay command.

## Persistent command target

Freeze amended target remains **133** executable persistent commands as product intent. Runtime executable count advances only when handlers + acceptance pass — do not equate registry presence with readiness.