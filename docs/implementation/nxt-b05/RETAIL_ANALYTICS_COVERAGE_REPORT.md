# RETAIL_ANALYTICS_COVERAGE_REPORT

## Pulse (Android)

Mapped from `GET trading-pulse` (shared projection):

| Widget | Source field | Honesty |
|---|---|---|
| Sales | `sales.amount` / availability | zero / unavailable / not recorded |
| Cash | `cashPosition` | same |
| Collections | `collections` | same |
| Expenses | `expenses` | same |
| Receivables | `receivables.outstandingAmount` | same |
| Payables | `payables.outstandingAmount` | same |
| On-hand stock | `stock.onHandQty` | same |

Orders fulfilment widgets intentionally omitted from Retail Pulse.

## Memory / product performance

- Amount-only Quick Sales must not feed product performance (documented in Memory surface).
- Authoritative product/channel cards with date filters: **PARTIAL / NOT_EXECUTED**.
- Story export: deferred **B09**.

## Itemization coverage

Native + API distinguish Quick (no lines) vs Fast Sell/Itemized (lines). Server projection filters for Memory: open.
