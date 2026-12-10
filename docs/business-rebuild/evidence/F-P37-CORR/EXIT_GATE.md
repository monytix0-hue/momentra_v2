# F-P37 Corrections Exit Gate

## Delivered
- V122 `biz.correction_record` (source-linked, append-only)
- `CorrectOrReversePostedRecord` (executable **42**)
- Finance-only settlement reversal: reverse journal, restore obligation outstanding, mark settlement REVERSED
- Standalone JOURNAL_ENTRY reversal with dependent-record protection
- Inventory-dependent path rejected (`INVENTORY_CORRECTION_BLOCKED_UNTIL_P4`)
- Duplicate reversal rejected
- Risk: eligible finance-only → HIGH; inventory → UNAVAILABLE

## Explicitly not claimed
- Full advance/tax/FX correction matrix
- Inventory/WIP/COGS corrections (P4)
- Destructive update/delete of originals

## Tag
`business-v1-p3-7-corrections` — scoped finance-only checkpoint (not P3.7-complete)
