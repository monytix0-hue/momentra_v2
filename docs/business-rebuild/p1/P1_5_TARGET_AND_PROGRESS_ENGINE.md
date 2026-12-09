# P1.5 Target and Progress Engine

Shared target model for financial, quantity, production, fulfilment, campaign, expense-budget, and time-bound objectives.

## Target definitions (5)

| targetId | metricId | direction | kind |
|---|---|---|---|
| TGT-FIN-SALES | FIN-TARGET-PROGRESS | higher_better | financial |
| TGT-MFG-OUTPUT | MFG-PROD-TARGET | higher_better | production |
| TGT-MKT-RESULT | MKT-TARGET-PROGRESS | higher_better | campaign_result |
| TGT-MKT-BUDGET | MKT-BUDGET-UTIL | lower_better_for_spend | expense_budget |
| TGT-ORD-FULFIL | ORD-COMPLETION | higher_better | fulfilment |

## Progress contract

- Fields: identity, metric binding, unit, currency, baseline, target value, period, current actual, direction, progress, overachievement, remaining, time elapsed, expected pace (where valid), revision lineage, completeness, status.
- **Do not** cap authoritative progress at 100%. UI progress bars may visually cap.
- Budget utilization and sales-target achievement use different status interpretations — no universal good/bad threshold.

Registry: `target-registry.json`.
