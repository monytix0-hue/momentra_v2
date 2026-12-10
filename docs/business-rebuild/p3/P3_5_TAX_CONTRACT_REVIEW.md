# P3.5 Tax Contract Review

Frozen title: **Operational taxation** *(REL-STAT-01)*.

## Assigned surface (from registries)

| Area | Content |
|---|---|
| Commands | ConfigureTaxProfile, ResolveIncompleteTaxClassification (+ sale/purchase tax snapshots when engines active) |
| Semantics | NOT_APPLICABLE, TAX_INCLUDED, TAX_EXTRA, NOT_RECORDED |
| Decisions | D-01 India GST first; D-25 internationally extensible |
| Gate | REL-STAT-01 OPEN — no statutory filing / ITC readiness claims |

## Boundaries (preserve)

- Collections/payments: **no new GST**  
- Opening AR/AP: **no new GST**  
- Unknown tax ≠ zero  
- No inferred ITC  
- Amount-only ≠ stock  

## Genuine gaps (design)

- Tax payable / receivable account mappings absent from nine system accounts  
- Must not park tax in SALES/EXPENSE/EQUITY/SUSPENSE  
- Statutory rates, place-of-supply rules, HSN validation beyond product UX → qualified statutory review  
- International tax types/components extensibility vs India-first tables  

## Blocking

Product + statutory decisions required before runtime P3.5. **Do not implement in this batch.**
