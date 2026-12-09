# P1.5 Performance and Cache Contract

Delivery for Android, iOS, and Web (design expectations — no invented latency claims).

## Patterns

- Selected-tab startup; batch widget retrieval; lazy drilldowns; pagination.
- Targeted invalidation; stable query keys; permission-aware cache keys.
- Projection watermarks; background refresh; explicit STALE state.
- No unnecessary full-app reloads; no duplicate startup fetches.
- Do not require every widget to execute a separate expensive ledger query.

## On-demand vs projected

- Hot Pulse KOIs and inventory availability: prefer projections.
- Rare drilldowns / custom ranges: on-demand over ledgers with same predicates.
- Completeness evaluation can short-circuit expensive formulas when evidence missing.
