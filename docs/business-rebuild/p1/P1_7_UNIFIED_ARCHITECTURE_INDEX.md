# P1.7 Unified Architecture Index

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7 design-only — unified traceability, QA plan, implementation readiness; `runtimeTestsExecuted=0`.

## Verdict

`PASS WITH GAPS — TRACEABILITY OR IMPLEMENTATION READINESS DECISIONS REQUIRED`

## Layers

| Layer | Artifacts |
|---|---|
| product | product-decisions.json, requirement-registry.json, capabilities.json |
| domain | command-registry.json, state-machines.json, posting-effects.json |
| persistence | tables.json, entity-table-map.json |
| api_events | api-route-registry.json, event-registry.json |
| intelligence | metric-registry.json, widget-registry.json |
| engineering | approved-engineering-decisions.json |
| security | approved-security-decisions.json |
| traceability | registries/p17, derived cross-layer indexes (this phase) |

## Canonical Moment types

- TRADING_DISTRIBUTION
- MANUFACTURING (includes standard + MTO/job-work)
- RETAIL_STORE
- CLIENT_CAMPAIGN
- OWN_BUSINESS_CAMPAIGN

**Not in V1:** Restaurant, Consumer Service, retired Retail order creation, Own Campaign client invoicing/collection.

## Diagrams / shared visuals

| Asset | Status |
|---|---|
| Architecture diagrams | `NOT_SUPPLIED` |
| Empty-states HTML | `NOT_SUPPLIED` |

## Registry bundles

Machine-readable index: `registries/p17/architecture-index.json`.
