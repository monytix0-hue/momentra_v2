# P1.5 Retail Metrics

## Scope

- FastSellCheckout must not duplicate sales, collections, or inventory movement in projections.
- Amount-only sales contribute only to supported financial metrics.
- Item-level product metrics require eligible itemized source records.
- New order / purchase-order capabilities remain forbidden.

## Metrics (16)

| metricId | name | valueType | unit | currency | moments |
|---|---|---|---|---|---|
| RTL-DAILY-SALES | Daily sales | money | INR | per_D10_immutable_fx | RETAIL_STORE |
| RTL-TXN-COUNT | Transaction count | count | count | per_D10_immutable_fx | RETAIL_STORE |
| RTL-ATV | Average transaction value | money | INR | per_D10_immutable_fx | RETAIL_STORE |
| RTL-SALES-CATEGORY | Sales by category | money | INR | per_D10_immutable_fx | RETAIL_STORE |
| RTL-SALES-SUBCAT | Sales by subcategory | money | INR | per_D10_immutable_fx | RETAIL_STORE |
| RTL-SALES-PRODUCT | Sales by product | money | INR | per_D10_immutable_fx | RETAIL_STORE |
| RTL-SALES-PAYMETHOD | Sales by payment method | money | INR | per_D10_immutable_fx | RETAIL_STORE |
| RTL-CUSTOMER-DUES | Customer dues | money | INR | per_D10_immutable_fx | RETAIL_STORE |
| RTL-PENDING-HANDOVER | Pending handovers | count | count | per_D10_immutable_fx | RETAIL_STORE |
| RTL-RESERVED-QTY | Reserved quantities | quantity | quantity | per_D10_immutable_fx | RETAIL_STORE |
| RTL-CUST-RETURNS | Customer returns | money | INR | per_D10_immutable_fx | RETAIL_STORE |
| RTL-SUP-RETURNS | Supplier returns | money | INR | per_D10_immutable_fx | RETAIL_STORE |
| RTL-REPLENISH | Replenishment needs | count | count | per_D10_immutable_fx | RETAIL_STORE |
| RTL-STOCK-AVAIL | Stock availability | quantity | quantity | per_D10_immutable_fx | RETAIL_STORE |
| RTL-EXPENSES | Expenses | money | INR | per_D10_immutable_fx | RETAIL_STORE |
| RTL-GROSS-PROFIT | Gross profit | money | INR | per_D10_immutable_fx | RETAIL_STORE |

## Calculation notes

- Formulas live in `metric-formula-registry.json` (one per metricId).
- Source entities/fields in `metric-source-map.json`.
- Completeness gates in `metric-completeness-registry.json`.
- Drilldowns in `source-drilldown-registry.json` use the same inclusion/exclusion predicates as parent metrics.
