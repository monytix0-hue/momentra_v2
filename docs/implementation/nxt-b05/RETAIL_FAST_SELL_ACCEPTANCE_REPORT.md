# RETAIL_FAST_SELL_ACCEPTANCE_REPORT

## Scope

Counter-first Fast Sell (V2.3 / V6.0): catalogue → basket → checkout → RecordSale → ready for next.

## Implemented

| Capability | Status |
|---|---|
| Category / subcategory chips | PASS (native) |
| Product search (name/SKU text) | PASS |
| Barcode scanner | N/A — not invented |
| Qty +/− / remove | PASS |
| Multi-product basket | PASS |
| Tender FULL / PARTIAL / LATER | PASS |
| Account + walk-in seed | PASS |
| Handover checkbox + location | PASS (intent); physical issue GATED |
| Ready-for-next toast | PASS |
| Large catalogue perf | NOT_EXECUTED on device |

## API

Journey B — itemized RecordSale + idempotent retry: **PASS** (`API_RETAIL_JOURNEYS.txt`). No `SALE_ISSUE` invented.

## Visual

Compare to `momentra_retail_v2_3.html` Fast Sell shell: **NOT_EXECUTED** on A059.
