# F-P35-TAX Exit Gate

## Delivered
- V120 tax jurisdiction/registration/classification/snapshot + rounding/POS infra tables
- ConfigureTaxProfile, ResolveIncompleteTaxClassification (executable **40**)
- India GST adapter scaffold only; statutoryStatus=`STATUTORY_REVIEW_REQUIRED`
- Restricted suspense tax classification dimension (not balancing plug)
- Recoverability defaults to NOT_ESTABLISHED (no ITC inference)
- REL-STAT-01 remains **OPEN**

## Explicitly not claimed
- GST filing readiness
- CGST/SGST/IGST/UTGST activation
- Invented statutory rates or place-of-supply decisions

## Tag
`business-v1-p3-5-tax-infra` — scoped infrastructure checkpoint
