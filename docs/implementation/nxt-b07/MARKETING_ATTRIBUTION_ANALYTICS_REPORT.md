# Marketing attribution & analytics report

## Principle
Do not invent reach, impressions, engagement, leads, conversions, attributed sales, ROAS, or campaign profitability. Observed metrics require persisted source records and approved definitions.

## Current executable surface

| Metric / claim | Status | Behavior |
|---|---|---|
| Campaign spend (posted) | Supported | `RecordExpense` → journal / Pulse expenses |
| Client invoiced fees | Client only | `RecordSale` → Pulse sales availability |
| Client receivable | Client only | obligations / Pulse receivables |
| Attributed sales as accounting revenue | Forbidden on Own | API 403; UI states “not an accounting sale” |
| Auto inventory from attribution | Forbidden | Journey H |
| Cost per lead / cost per result | Unavailable | Requires approved result cmd + non-zero denominator + coverage |
| Channel performance charts | Unavailable | No dedicated marketing projection | 

## Cost-per-result definition (when approved)

| Field | Rule |
|---|---|
| Numerator | Eligible posted campaign spend in currency C over range R |
| Denominator | Count of approved observed results for metric M in R (channel optional) |
| Missing data | Show Unavailable — never divide by undefined / invent fills |
| Coverage | Require declared coverage; partial coverage must not be presented as complete |

## Own Business
Attributed order/sales notes must not create accounting sales, receivables, inventory movements, or cash settlements. Linked commercial events only under future approved relationships — not invented in B07.
