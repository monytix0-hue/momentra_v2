# P1.5 Connected Moments Intelligence

## Scope

Preserves **D-08** (same-company only).

- Stock transfer is not revenue.
- Do not count both transfer dispatch and receipt as independent company stock increases.
- Do not add campaign-attributed revenue to accounting revenue.
- Company-wide summaries must not leak restricted Moment values.
- Respect registration mismatch restrictions and restricted Moment access.

## Metrics (8)

| metricId | name | valueType | unit | currency | moments |
|---|---|---|---|---|---|
| CM-TRANSFER-COMMIT | Connected transfer commitments | count | count | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| CM-TRANSFER-PROG | Transfer progress | ratio | ratio | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| CM-SHARED-PRODUCTS | Shared products | count | count | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| CM-SHARED-PARTIES | Shared parties | count | count | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| CM-SUPPLY-MFG-RTL | Manufacturing-to-Retail supply | quantity | quantity | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| CM-SUPPLY-MFG-TD | Manufacturing-to-Distribution supply | quantity | quantity | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| CM-ATTR-LINK | Eligible campaign attribution links | count | count | per_D10_immutable_fx | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| CM-COMPANY-SUMMARY | Company-wide summary | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |

## Calculation notes

- Formulas live in `metric-formula-registry.json` (one per metricId).
- Source entities/fields in `metric-source-map.json`.
- Completeness gates in `metric-completeness-registry.json`.
- Drilldowns in `source-drilldown-registry.json` use the same inclusion/exclusion predicates as parent metrics.
