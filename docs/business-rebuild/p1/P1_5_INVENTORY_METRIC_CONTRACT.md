# P1.5 Inventory Metric Contract

## Scope

Perpetual FIFO with explicit cost layers (P1.3 / ENG-P13).

- Owned on-hand, available, reserved, in-transit, custody, customer-owned, supplier-owned tracked separately.
- Third-party custody and customer-owned stock excluded from company-owned valuation.
- Do not infer quantity from amount-only sales.
- Internal transfers are not sales/purchases; prevent double-count of source/transit/destination.
- Never aggregate incompatible UOMs into a misleading total.

## Metrics (19)

| metricId | name | valueType | unit | currency | moments |
|---|---|---|---|---|---|
| INV-ONHAND-OWNED | Owned on-hand stock | quantity | quantity | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| INV-AVAILABLE | Available stock | quantity | quantity | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| INV-RESERVED | Reserved stock | quantity | quantity | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| INV-IN-TRANSIT | In-transit stock | quantity | quantity | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| INV-CUSTODY-3P | Third-party custody stock | quantity | quantity | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| INV-CUSTODY-CUSTOMER | Customer-owned stock | quantity | quantity | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| INV-CUSTODY-SUPPLIER | Supplier-owned stock | quantity | quantity | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| INV-PENDING-RECEIPT | Pending receipt | quantity | quantity | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| INV-PENDING-DISPATCH | Pending dispatch | quantity | quantity | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| INV-PENDING-HANDOVER | Pending handover | quantity | quantity | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| INV-LOW-STOCK | Low-stock products | count | count | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| INV-OUT-OF-STOCK | Out-of-stock products | count | count | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| INV-VALUATION | Inventory valuation | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| INV-KNOWN-COST | Known-cost inventory value | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| INV-UNKNOWN-COST | Unknown-cost inventory | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| INV-MOVEMENT-SUM | Stock movement summary | quantity | quantity | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| INV-ADJUST-SUM | Stock adjustment summary | quantity | quantity | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| INV-TURNOVER | Stock turnover | ratio | ratio | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| INV-AGEING-DAYS | Inventory ageing | integer | count | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |

## Calculation notes

- Formulas live in `metric-formula-registry.json` (one per metricId).
- Source entities/fields in `metric-source-map.json`.
- Completeness gates in `metric-completeness-registry.json`.
- Drilldowns in `source-drilldown-registry.json` use the same inclusion/exclusion predicates as parent metrics.
