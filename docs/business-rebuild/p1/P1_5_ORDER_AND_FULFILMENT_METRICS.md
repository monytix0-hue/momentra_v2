# P1.5 Order and Fulfilment Metrics

## Scope

Independent dimensions (D-15 / D-17):

- Order progress ≠ invoice progress ≠ physical fulfilment.
- Do not derive physical fulfilment from invoice creation alone.
- Do not derive financial completion from delivery alone.
- Retail must not expose new order or purchase-order creation.
- Legacy Retail recovery remains source-linked only.

## Metrics (18)

| metricId | name | valueType | unit | currency | moments |
|---|---|---|---|---|---|
| ORD-QUOTE-COUNT | Quotation count | count | count | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING |
| ORD-QUOTE-VALUE | Quotation value | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING |
| ORD-QUOTE-CONV-ELIG | Eligible quotation conversion | count | count | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING |
| ORD-ORDER-COUNT | Order count | count | count | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING |
| ORD-ORDER-VALUE | Order value | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING |
| ORD-CONFIRMED-QTY | Confirmed order quantity | quantity | quantity | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING |
| ORD-INVOICED-QTY | Invoiced quantity | quantity | quantity | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING |
| ORD-INVOICED-VAL | Invoiced value | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING |
| ORD-DISPATCHED-QTY | Dispatched quantity | quantity | quantity | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING |
| ORD-DELIVERED-QTY | Delivered quantity | quantity | quantity | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING |
| ORD-RECEIVED-QTY | Received quantity | quantity | quantity | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING |
| ORD-PENDING-FULFIL | Pending fulfilment | quantity | quantity | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING |
| ORD-CANCELLED-QTY | Cancelled quantity | quantity | quantity | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING |
| ORD-RETURNED-QTY | Returned quantity | quantity | quantity | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING |
| ORD-OVERDUE-FULFIL | Overdue fulfilment | count | count | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING |
| ORD-COMPLETION | Order completion | ratio | ratio | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING |
| ORD-PARTIAL-CONV | Partial quotation conversion | ratio | ratio | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING |
| ORD-LEGACY-RECOVERY | Legacy source-linked recovery | count | count | per_D10_immutable_fx | RETAIL_STORE |

## Calculation notes

- Formulas live in `metric-formula-registry.json` (one per metricId).
- Source entities/fields in `metric-source-map.json`.
- Completeness gates in `metric-completeness-registry.json`.
- Drilldowns in `source-drilldown-registry.json` use the same inclusion/exclusion predicates as parent metrics.
