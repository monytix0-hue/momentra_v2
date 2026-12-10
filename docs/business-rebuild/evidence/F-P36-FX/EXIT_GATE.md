# F-P36 FX Exit Gate

## Delivered
- V121 `biz.fx_snapshot` (immutable manual rate evidence)
- `CaptureFxSnapshot` (executable **41**)
- Risk classifier `amd-fin-002.risk.v1`: eligible manual FX → MEDIUM; missing facts → UNAVAILABLE
- D-10 preserved: no automatic FX, no cross-currency settlement activation
- `JT_FX_DIFFERENCE_BLOCKED` preserved (no exchange-difference posting engine)

## Explicitly not claimed
- Automatic FX feeds
- Cross-currency settlement
- Unrealized revaluation
- Exchange-difference journal posting

## Tag
`business-v1-p3-6-fx` — scoped infrastructure checkpoint (not full P3.6-complete)
