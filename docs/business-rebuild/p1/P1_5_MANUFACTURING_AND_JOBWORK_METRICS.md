# P1.5 Manufacturing and Job-work Metrics

## Scope

Respect approved production simplification — no restored standalone Materials Used / Output-QC UI workflows.

- Explicit ownership per line; customer-owned material/output separated.
- Multi-output production without silent equal cost allocation; incomplete allocation remains incomplete.
- Yield only when UOM/process conversion makes the ratio meaningful.
- Job-work commitments/dispatch/receipt/delays use ownership-aware metrics.

## Metrics (33)

| metricId | name | valueType | unit | currency | moments |
|---|---|---|---|---|---|
| MFG-PROD-TARGET | Production target | quantity | quantity | per_D10_immutable_fx | MANUFACTURING |
| MFG-PLANNED-OUTPUT | Planned output | quantity | quantity | per_D10_immutable_fx | MANUFACTURING |
| MFG-ACTUAL-OUTPUT | Actual output | quantity | quantity | per_D10_immutable_fx | MANUFACTURING |
| MFG-PROD-COMPLETION | Production completion | ratio | ratio | per_D10_immutable_fx | MANUFACTURING |
| MFG-ACTIVE-BATCHES | Active batches | count | count | per_D10_immutable_fx | MANUFACTURING |
| MFG-COMPLETE-BATCHES | Completed batches | count | count | per_D10_immutable_fx | MANUFACTURING |
| MFG-DELAYED-BATCHES | Delayed batches | count | count | per_D10_immutable_fx | MANUFACTURING |
| MFG-MAT-AVAIL | Material availability | quantity | quantity | per_D10_immutable_fx | MANUFACTURING |
| MFG-MAT-REQ | Material requirement | quantity | quantity | per_D10_immutable_fx | MANUFACTURING |
| MFG-MAT-CONSUMED | Material consumption | quantity | quantity | per_D10_immutable_fx | MANUFACTURING |
| MFG-MAT-SHORT | Material shortage | quantity | quantity | per_D10_immutable_fx | MANUFACTURING |
| MFG-YIELD | Output yield | ratio | ratio | per_D10_immutable_fx | MANUFACTURING |
| MFG-SCRAP-RECOVER | Recoverable scrap | quantity | quantity | per_D10_immutable_fx | MANUFACTURING |
| MFG-BYPRODUCT | By-product output | quantity | quantity | per_D10_immutable_fx | MANUFACTURING |
| MFG-QC-PASS | QC pass quantity | quantity | quantity | per_D10_immutable_fx | MANUFACTURING |
| MFG-QC-REJECT | QC reject quantity | quantity | quantity | per_D10_immutable_fx | MANUFACTURING |
| MFG-QC-HOLD | QC hold quantity | quantity | quantity | per_D10_immutable_fx | MANUFACTURING |
| MFG-REWORK | Rework quantity | quantity | quantity | per_D10_immutable_fx | MANUFACTURING |
| MFG-PACK-PROGRESS | Packaging progress | ratio | ratio | per_D10_immutable_fx | MANUFACTURING |
| MFG-FG-AVAIL | Finished goods availability | quantity | quantity | per_D10_immutable_fx | MANUFACTURING |
| MFG-DIRECT-MAT-COST | Direct material cost | money | INR | per_D10_immutable_fx | MANUFACTURING |
| MFG-DIRECT-PROD-COST | Direct production cost | money | INR | per_D10_immutable_fx | MANUFACTURING |
| MFG-OVERHEAD-ALLOC | Manual overhead allocation | money | INR | per_D10_immutable_fx | MANUFACTURING |
| MFG-BATCH-COST | Batch cost | money | INR | per_D10_immutable_fx | MANUFACTURING |
| MFG-UNIT-COST | Product unit cost | money | INR | per_D10_immutable_fx | MANUFACTURING |
| MFG-COST-COMPLETE | Cost allocation completeness | ratio | ratio | per_D10_immutable_fx | MANUFACTURING |
| MFG-GROSS-CONTRIB | Manufacturing gross contribution | money | INR | per_D10_immutable_fx | MANUFACTURING |
| MFG-JW-COMMIT | Job-work commitments | count | count | per_D10_immutable_fx | MANUFACTURING |
| MFG-JW-DISPATCH | Job-work dispatch | quantity | quantity | per_D10_immutable_fx | MANUFACTURING |
| MFG-JW-RECEIPT | Job-work receipt | quantity | quantity | per_D10_immutable_fx | MANUFACTURING |
| MFG-JW-DELAY | Job-work delays | count | count | per_D10_immutable_fx | MANUFACTURING |
| MFG-CUST-OWNED-MAT | Customer-owned material | quantity | quantity | per_D10_immutable_fx | MANUFACTURING |
| MFG-CO-OWNED-MAT | Company-owned material | quantity | quantity | per_D10_immutable_fx | MANUFACTURING |

## Calculation notes

- Formulas live in `metric-formula-registry.json` (one per metricId).
- Source entities/fields in `metric-source-map.json`.
- Completeness gates in `metric-completeness-registry.json`.
- Drilldowns in `source-drilldown-registry.json` use the same inclusion/exclusion predicates as parent metrics.
