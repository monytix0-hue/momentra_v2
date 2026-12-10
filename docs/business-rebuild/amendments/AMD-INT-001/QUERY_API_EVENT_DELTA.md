# Query / API / Event Delta — AMD-INT-001

## API

Preserve `/v1/biz` and `/api/v1/biz`. Typed command gateway only. No unrestricted journal/inventory write API. No legacy Business route revival.

## Queries (authorization-gated)

GRNI unmatched; pending-receipt balances; expense allocation remaining; inventory loss/gain sources; correction linkage; combined settlement components. Financial visibility rules apply before valuation/profit/margin/aggregates/exports/AI/Memory.

## Events

Register only authorized `biz.v1.*` events for new effects (GRNI recognize/match, IBR recognize/receive, price adj, inv loss/gain, expense allocate, physical correction, combined overpay). Preserve PascalCase DB bridge + shared outbox. Exact event IDs assigned at implementation without inventing unauthorized domains.
