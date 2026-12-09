# P1.5 Canonical Metric Registry

Stable metric IDs are shared across Pulse, Moments, Life, Memory, widgets, exports, and AI insights.

## Counts by category

| Category | Count |
|---|---|
| connected | 8 |
| finance | 31 |
| inventory | 19 |
| manufacturing | 33 |
| marketing | 22 |
| orders | 18 |
| retail | 16 |
| shared | 7 |

**Total canonical metrics:** 154

## Metric contract fields

Each metric defines: metricId, name, businessDefinition, momentTypes, capabilities, category, valueType, unit, currencyBasis, source entities/fields, inclusion/exclusion predicates, eligible states, formula, aggregation, grouping dimensions, period/as-of semantics, completeness, null/zero/rounding, correction/reversal, projection + event invalidation dependencies, permissions, acceptance IDs.

## Index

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
| CM-TRANSFER-COMMIT | Connected transfer commitments | count | count | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| CM-TRANSFER-PROG | Transfer progress | ratio | ratio | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| CM-SHARED-PRODUCTS | Shared products | count | count | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| CM-SHARED-PARTIES | Shared parties | count | count | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| CM-SUPPLY-MFG-RTL | Manufacturing-to-Retail supply | quantity | quantity | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| CM-SUPPLY-MFG-TD | Manufacturing-to-Distribution supply | quantity | quantity | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| CM-ATTR-LINK | Eligible campaign attribution links | count | count | per_D10_immutable_fx | CLIENT_CAMPAIGN,OWN_BUSINESS_CAMPAIGN |
| CM-COMPANY-SUMMARY | Company-wide summary | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| SHARED-ATTN-OPEN | Open attention signals | count | count | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| SHARED-APPROVAL-PENDING | Pending approvals | count | count | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| SHARED-FX-MISSING | Missing FX snapshot cases | count | count | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| SHARED-FX-UNSUPPORTED | Unsupported FX settlement | count | count | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| SHARED-ACTIVITY-RECENT | Recent activity items | count | count | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| SHARED-TARGET-REMAIN | Remaining target | money | INR | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |
| SHARED-PERIOD-COMPARE | Period comparison delta | ratio | ratio | per_D10_immutable_fx | TRADING_DISTRIBUTION,MANUFACTURING,RETAI |

## Duplicate-definition policy

Equivalent financial/operational concepts share one metric ID. Variants (tax-inclusive vs exclusive, original vs base currency) are explicit sibling metrics with documented scope differences.

Registry: `registries/p15/metric-registry.json` · formulas: `metric-formula-registry.json` · sources: `metric-source-map.json`.
