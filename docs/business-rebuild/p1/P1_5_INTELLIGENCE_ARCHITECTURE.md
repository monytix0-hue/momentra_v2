# P1.5 Intelligence Architecture

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`
**Scope:** design-only. No runtime Business services, routes, workers, migrations, schedules, or client implementation.

## Product hierarchy

Company → Business Moments → Industry capabilities → Operational records → Committed events → Projections → Metrics → Experience surfaces → Memory and Moment Stories.

## Five Moment types

`TRADING_DISTRIBUTION`, `MANUFACTURING`, `RETAIL_STORE`, `CLIENT_CAMPAIGN`, `OWN_BUSINESS_CAMPAIGN`.

Manufacturing Standard and MTO/job-work are capabilities inside the unified Manufacturing Moment. Client and Own Campaign remain distinct operating models. No separate finance, inventory, or intelligence engine per industry.

## Reusable intelligence components

| Component | Ownership | Authoritative inputs |
|---|---|---|
| Canonical metric registry | Intelligence contracts (P1.5) | P1.3 ledgers + P1.2 state |
| Authoritative source resolver | Metric source map | Journal/inventory/ops tables |
| Metric calculation contracts | Formula registry | Inclusion/exclusion predicates |
| Projection registry | Read model workers (design) | `biz.v1.*` events |
| Aggregation engine | Query layer | Projections + on-demand ledger reads |
| Data completeness engine | Completeness registry | Evidence / FX / cost / tax gates |
| Period comparison engine | Period registry | Company TZ + FY rules |
| Attention engine | Attention rule registry | Deterministic predicates |
| Target and progress engine | Target registry | Metric bindings |
| Relationship / history engine | Life contracts | Party/product/location facts |
| Memory engine | Memory event map | Significant committed events |
| Moment Story engine | Story snapshot schema | Verified metric snapshots |
| Evidence-backed AI insight engine | FastAPI contracts | Authorized snapshots only |

## Non-negotiable invariants

- Financial and inventory ledgers remain authoritative. Projections are not posting engines.
- Null / incomplete ≠ zero. Missing FX must not silently rewrite historical amounts.
- Revenue ≠ collections; expenses ≠ payments; purchases ≠ inventory receipts; attributed campaign revenue ≠ accounting revenue.
- Transfers ≠ revenue. Custody stock excluded from owned valuation.
- AI explains authorized facts; AI never invents metrics, causes, or transactions.
- Architecture diagrams and shared empty-state HTML: **NOT_SUPPLIED**.

## Registry set

Machine-readable artifacts live under `registries/p15/` (24 JSON files including counts/integrity).
