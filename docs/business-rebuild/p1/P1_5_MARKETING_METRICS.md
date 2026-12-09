# P1.5 Marketing Metrics

## Scope

Shared campaign metrics with capability filtering:

- **Client Campaign:** client billing, invoice value, collections, dues, reimbursable costs, delivery progress.
- **Own Business Campaign:** internal budgets/expenses/targets/attributed performance only — **no** client invoice, collections, or receivables metrics (enforced at query/projection, not UI hide).
- Manual result entry; no assumed platform integrations.
- Reported results ≠ independently verified results.
- Do not sum overlapping reach without dedup basis.
- Attributed sales ≠ accounting revenue. ROAS only when numerator/denominator share valid attribution + spend scope. Define zero-denominator behavior.

## Metrics (22)

| metricId | name | valueType | unit | currency | moments |
|---|---|---|---|---|---|
| MKT-BUDGET | Campaign budget | money | INR | per_D10_immutable_fx | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| MKT-SPEND | Recorded campaign spend | money | INR | per_D10_immutable_fx | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| MKT-BUDGET-UTIL | Budget utilization | ratio | ratio | per_D10_immutable_fx | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| MKT-OBJ-PROGRESS | Objective progress | ratio | ratio | per_D10_immutable_fx | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| MKT-TARGET-PROGRESS | Target progress | ratio | ratio | per_D10_immutable_fx | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| MKT-PLANNED-ACT | Planned activities | count | count | per_D10_immutable_fx | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| MKT-COMPLETE-ACT | Completed activities | count | count | per_D10_immutable_fx | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| MKT-DELAYED-ACT | Delayed activities | count | count | per_D10_immutable_fx | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| MKT-CREATIVE-SUB | Creative submissions | count | count | per_D10_immutable_fx | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| MKT-CREATIVE-APPROVAL | Creative approval status | count | count | per_D10_immutable_fx | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| MKT-CALENDAR-PROG | Content calendar progress | ratio | ratio | per_D10_immutable_fx | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| MKT-IMPRESSIONS | Reported impressions | integer | count | per_D10_immutable_fx | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| MKT-REACH | Reported reach | integer | count | per_D10_immutable_fx | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| MKT-CLICKS | Reported clicks | integer | count | per_D10_immutable_fx | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| MKT-LEADS | Reported leads | integer | count | per_D10_immutable_fx | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| MKT-CONVERSIONS | Reported conversions | integer | count | per_D10_immutable_fx | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| MKT-CPR | Cost per result | money | INR | per_D10_immutable_fx | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| MKT-CPL | Cost per lead | money | INR | per_D10_immutable_fx | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| MKT-CPCONV | Cost per conversion | money | INR | per_D10_immutable_fx | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| MKT-ATTR-REV | Reported attributed revenue | money | INR | per_D10_immutable_fx | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| MKT-ROAS | ROAS | ratio | ratio | per_D10_immutable_fx | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| MKT-CONTRIB | Campaign contribution | money | INR | per_D10_immutable_fx | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |

## Calculation notes

- Formulas live in `metric-formula-registry.json` (one per metricId).
- Source entities/fields in `metric-source-map.json`.
- Completeness gates in `metric-completeness-registry.json`.
- Drilldowns in `source-drilldown-registry.json` use the same inclusion/exclusion predicates as parent metrics.
