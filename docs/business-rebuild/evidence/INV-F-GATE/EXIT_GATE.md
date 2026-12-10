# INV-F Exit Gate — SCOPED PASS (WP-P4.6 Receipt / Dispatch / Handover)

**Tag:** `business-v1-p4-6-fulfilment-checkpoint`

## Delivered

- `ReceiveGoods` — supplier-order receipt → movement + FIFO layer; **AP/GRNI journal blocked** (`BLOCKED_NO_GRNI_CONTRACT`)
- `DispatchGoods` — customer-order issue → FIFO consume + atomic `JT_COGS_FIFO` when fully known-cost; **no revenue/AR**
- `CompleteHandover` — reservation consume + issue + COGS; reservation → `CONSUMED`
- Over-receipt / over-dispatch rejected
- Executable commands: **54**

## Deferred / blocked

- Purchase commercial recognition / AP posting (industry P5/P6)
- Tax-dependent fulfilment blocking matrices (partial)
- Full concurrent dispatch race suite → integrity gate

## Regression

Business suite: **214 PASS / 0 FAIL**.
