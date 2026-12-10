# F-P34-ADV Exit Gate

## Scope
AMD-FIN-002 advances + AllocateAdvance application. Excess-to-advance combined path blocked pending contract.

## Delivered
- V119: `biz.advance`, `biz.advance_allocation`
- Commands: RecordCustomerAdvance, RecordSupplierAdvance, AllocateAdvance (executable **38**)
- Templates: JT_ADVANCE_IN/OUT, JT_ADVANCE_APPLY_AR/AP
- Events: CustomerAdvanceRecorded, SupplierAdvanceRecorded, AdvanceAllocated (registered **35**)
- Tax-complete advance paths blocked (`ADVANCE_TAX_PATH_BLOCKED_UNTIL_P35`)
- Excess-to-advance: `EXCESS_TO_ADVANCE_CONTRACT_MISSING` (combined journal + component approval + tax)

## Not closed as full P3.4
- Multi-obligation CollectMoney/PaySomeone allocation-lines extension (single-obligation settlement remains)
- Excess-to-advance activation
- Full concurrent settlement/allocation matrix beyond existing settlement foundation

## Tag
`business-v1-p3-4-advances` — scoped checkpoint (not `business-v1-p3-4-complete`)
