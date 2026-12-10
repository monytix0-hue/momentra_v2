# Command Registry Delta — AMD-INT-001

## Principle

Reuse frozen canonical commands. Do **not** silently increase the 133 persistent-command target. Do not invent public acquisition commands for internal matching.

## Activation / clarification

| Command | Delta |
|---------|-------|
| ReceiveGoods / RecordGoodsReceipt (canonical) | GRNI posting when valued owned receipt before invoice |
| Supplier invoice record (canonical) | IBR recognize / GRNI match / direct acquire per eligibility |
| AdjustStock | Unlock JT_INV_LOSS / JT_INV_GAIN when evidence + approval; keep write-off fail-closed without mapping removed |
| CollectMoney / PaySomeone | Complete DEC-FIN-OVERPAY-01 combined path |
| CorrectPhysicalMovement | Activate frozen command when C5 complete — was not in executable 60 |
| Shared production-cost allocate (canonical if present; else internal primitive behind authorized command) | JT_PRODUCTION_COST only; no P7 workflow commands |

## Explicitly not added

Industry sale/purchase/production workflow commands; FastSellCheckout; new public Overpay command; invented variance/impairment commands; GST filing commands.

## If a necessary persistent command is missing

Identify gap → versioned registry amendment proposal → keep public execution blocked until authority sufficient. Target remains **133**.
