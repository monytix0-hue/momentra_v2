# P1.5 Financial Metric Contract

## Scope

Canonical financial metrics derive from approved P1.3 posting / journal templates — never from UI labels alone.

### Distinctions enforced

- Revenue vs collections; expenses vs payments; purchases vs inventory receipts.
- Cash movement vs profitability; tax-inclusive vs tax-exclusive; opening balances vs period activity.
- Committed financial facts vs draft / pending approval.
- Operating contribution is **not** statutory net profit.
- Incomplete COGS / unknown cost / missing FX → completeness state, not fabricated zero.
- Operational GST figures do not claim statutory ITC (`REL-STAT-01`).

## Metrics (31)

| metricId | name | valueType | unit | currency | moments |
|---|---|---|---|---|---|
| FIN-GROSS-SALES | Gross sales | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| FIN-NET-SALES | Net sales | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| FIN-SALES-RETURNS | Recorded sales returns | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| FIN-DISCOUNTS | Discounts | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| FIN-PURCHASES | Purchases | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| FIN-PURCHASE-RETURNS | Purchase returns | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| FIN-OPERATING-EXPENSE | Operating expenses | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| FIN-DIRECT-COST | Direct costs | money | INR | per_D10_immutable_fx | MANUFACTURING |
| FIN-OVERHEAD-ALLOC | Allocated overhead | money | INR | per_D10_immutable_fx | MANUFACTURING |
| FIN-COLLECTIONS | Collections | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| FIN-PAYMENTS | Payments | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| FIN-OUTSTANDING-AR | Outstanding receivables | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| FIN-OUTSTANDING-AP | Outstanding payables | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| FIN-OVERDUE-AR | Overdue receivables | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| FIN-OVERDUE-AP | Overdue payables | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| FIN-ADVANCES | Advances | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| FIN-UNALLOC-PAY | Unallocated payments | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| FIN-CASH-IN | Recorded cash inflows | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| FIN-CASH-OUT | Recorded cash outflows | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| FIN-COGS | Cost of goods sold | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| FIN-GROSS-PROFIT | Gross profit | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| FIN-GROSS-MARGIN | Gross margin | ratio | ratio | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| FIN-OPERATING-CONTRIB | Operating contribution | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| FIN-BUDGET-UTIL | Budget utilization | ratio | ratio | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| FIN-TARGET-PROGRESS | Financial target progress | ratio | ratio | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| FIN-OUTPUT-TAX | Recorded output tax | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| FIN-INPUT-TAX | Recorded input tax | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| FIN-TAX-INCOMPLETE | Incomplete tax coverage | count | count | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| FIN-CLIENT-INVOICE | Client invoice value | money | INR | per_D10_immutable_fx | CLIENT_CAMPAIGN |
| FIN-CLIENT-COLLECT | Client collections | money | INR | per_D10_immutable_fx | CLIENT_CAMPAIGN |
| FIN-CLIENT-DUE | Outstanding client dues | money | INR | per_D10_immutable_fx | CLIENT_CAMPAIGN |

## Calculation notes

- Formulas live in `metric-formula-registry.json` (one per metricId).
- Source entities/fields in `metric-source-map.json`.
- Completeness gates in `metric-completeness-registry.json`.
- Drilldowns in `source-drilldown-registry.json` use the same inclusion/exclusion predicates as parent metrics.
