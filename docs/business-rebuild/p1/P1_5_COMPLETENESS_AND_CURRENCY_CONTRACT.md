# P1.5 Completeness and Currency Contract

Preserves **D-10** and **ENG-P13-03**.

## Currency

- Original-currency aggregation; base-currency aggregation via **immutable FX snapshots**.
- Currency-specific grouping; never sum different currencies directly.
- Missing FX → completeness/incomplete state; unsupported settlement handling explicit.
- Do not use live FX to rewrite historical recorded amounts.

## Completeness states covered

| metricId | states | rules |
|---|---|---|
| FIN-OVERHEAD-ALLOC | COMPLETE,PARTIAL,INCOMPLETE,NOT_APPLICABLE | {'when': 'incomplete_production_allocation', 'state': 'INCOMPLETE', 'nullNotZero |
| FIN-COGS | COMPLETE,PARTIAL,INCOMPLETE,NOT_APPLICABLE | {'when': 'unknown_acquisition_cost', 'state': 'INCOMPLETE', 'nullNotZero': True} |
| FIN-GROSS-PROFIT | COMPLETE,PARTIAL,INCOMPLETE,NOT_APPLICABLE | {'when': 'unknown_acquisition_cost', 'state': 'INCOMPLETE', 'nullNotZero': True} |
| FIN-GROSS-MARGIN | COMPLETE,PARTIAL,INCOMPLETE,NOT_APPLICABLE | {'when': 'unknown_acquisition_cost', 'state': 'INCOMPLETE', 'nullNotZero': True} |
| FIN-TAX-INCOMPLETE | COMPLETE,PARTIAL,INCOMPLETE,NOT_APPLICABLE | {'when': 'missing_tax_classification', 'state': 'INCOMPLETE', 'nullNotZero': Tru |
| INV-VALUATION | COMPLETE,PARTIAL,INCOMPLETE,NOT_APPLICABLE | {'when': 'unknown_acquisition_cost', 'state': 'INCOMPLETE', 'nullNotZero': True} |
| INV-UNKNOWN-COST | COMPLETE,PARTIAL,INCOMPLETE,NOT_APPLICABLE | {'when': 'unknown_acquisition_cost', 'state': 'INCOMPLETE', 'nullNotZero': True} |
| MFG-OVERHEAD-ALLOC | COMPLETE,PARTIAL,INCOMPLETE,NOT_APPLICABLE | {'when': 'incomplete_production_allocation', 'state': 'INCOMPLETE', 'nullNotZero |
| MFG-BATCH-COST | COMPLETE,PARTIAL,INCOMPLETE,NOT_APPLICABLE | {'when': 'incomplete_production_allocation', 'state': 'INCOMPLETE', 'nullNotZero |
| MFG-GROSS-CONTRIB | COMPLETE,PARTIAL,INCOMPLETE,NOT_APPLICABLE | {'when': 'incomplete_cogs', 'state': 'INCOMPLETE', 'nullNotZero': True} |
| RTL-GROSS-PROFIT | COMPLETE,PARTIAL,INCOMPLETE,NOT_APPLICABLE | {'when': 'unknown_acquisition_cost', 'state': 'INCOMPLETE', 'nullNotZero': True} |
| MKT-CPR | COMPLETE,PARTIAL,INCOMPLETE,NOT_APPLICABLE | {'when': 'zero_denominator', 'state': 'INCOMPLETE', 'nullNotZero': True} |
| MKT-CPL | COMPLETE,PARTIAL,INCOMPLETE,NOT_APPLICABLE | {'when': 'zero_denominator', 'state': 'INCOMPLETE', 'nullNotZero': True} |
| MKT-CPCONV | COMPLETE,PARTIAL,INCOMPLETE,NOT_APPLICABLE | {'when': 'zero_denominator', 'state': 'INCOMPLETE', 'nullNotZero': True} |
| MKT-ROAS | COMPLETE,PARTIAL,INCOMPLETE,NOT_APPLICABLE | {'when': 'zero_denominator', 'state': 'INCOMPLETE', 'nullNotZero': True}; {'when |
| MKT-CONTRIB | COMPLETE,PARTIAL,INCOMPLETE,NOT_APPLICABLE | {'when': 'incomplete_cogs', 'state': 'INCOMPLETE', 'nullNotZero': True} |
| SHARED-FX-MISSING | COMPLETE,PARTIAL,INCOMPLETE,NOT_APPLICABLE | {'when': 'missing_fx_snapshot', 'state': 'INCOMPLETE', 'nullNotZero': True} |
| SHARED-FX-UNSUPPORTED | COMPLETE,PARTIAL,INCOMPLETE,NOT_APPLICABLE | {'when': 'unsupported_fx', 'state': 'INCOMPLETE', 'nullNotZero': True} |

A missing value is not zero. Partial metrics must be identified as partial with evidence.

Registry: `metric-completeness-registry.json`.
