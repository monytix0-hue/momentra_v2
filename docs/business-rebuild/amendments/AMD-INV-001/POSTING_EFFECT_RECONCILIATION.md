# Posting-Effect Reconciliation (DEC-INV-POSTING-MAP-01)

Each effect has exactly one authoritative source. Do not duplicate commercial accounting when goods move.

| Effect class | Authoritative source | Must not also create |
|---|---|---|
| A. Commercial recognition | Invoice / sale / purchase commercial commands | Stock movement, COGS (unless atomic approved contract) |
| B. Physical fulfilment | ReceiveGoods / DispatchGoods / CompleteHandover / transfer movements | Revenue, AR, AP, cash |
| C. Inventory valuation | Cost layers + eligible JT_* inventory legs | Fabricated zero cost |
| D. COGS recognition | JT_COGS_FIFO on eligible known-cost issue | Duplicate sales/AR/cash |
| E. Cash settlement | CollectMoney / PaySomeone | Duplicate revenue/expense |
| F. Tax recognition | Tax snapshot + tax templates | Inferred ITC / exemption |

## Opening stock

Eligible known-cost owned → JT_OPENING_STOCK. Unknown-cost → quantity + incompleteness only. Custody → no company asset/equity.

## Purchase vs receipt

Do not debit INVENTORY twice or recognize AP twice. If invoice-before-receipt / receipt-before-invoice complete contract missing → block financial posting; preserve operational evidence only. No invented GRNI accounts.

## Dispatch / handover

Reconcile freeze `financial:none` against JT_COGS_FIFO for eligible known-cost owned issue.

## Reservations / internal transfers

No asset movement / COGS / revenue for reservations. Transfers: quantity+ownership+cost continuity; no artificial P&L.

## Production / returns

Approved inventory↔WIP templates only with complete authority. Returns: source-linked reversal/restoration; no silent current-price substitution.