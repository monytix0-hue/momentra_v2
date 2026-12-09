# P1.3A Journal and Valuation Review

## FIFO (ENG-P13-01)

- Ordering: `received_at ASC, cost_layer_id ASC`
- Concurrency: `SELECT … FOR UPDATE` on open layers; reject `COST_LAYER_OVER_CONSUMPTION`
- UNKNOWN_COST: physical movement allowed; **no zero fabrication**; COGS suppressed
- Transfers: preserve/split layers via lineage (`source_transfer_id`)
- Returns: `return_of_cost_layer_id` eligible original cost
- Custody: excluded from company layers
- Backdating: Phase 1 restricts posts that alter periods on/before `company.cost_period_closed_on`; use correction commands — **no automatic recosting engine**
- Journal: `JT_COGS_FIFO` active when cost known

## Multi-output (ENG-P13-02)

- `cost_allocation_template` (+ lines) versioned to BOM
- `production_allocation_override` for authorized batch overrides
- Weights ≥ 0, sum = 1.0; residual to last eligible line
- No silent equal-split
- Customer-owned outputs excluded from owned valuation
- Incomplete valuation: preserve ops facts; suppress cost/profit; physical release of accepted output allowed with UNKNOWN_COST

## FX (ENG-P13-03)

- Cross-currency settlement → `CROSS_CURRENCY_SETTLEMENT_UNSUPPORTED`
- Same-currency with base divergence (e.g. 1000×85 vs 1000×86) → `FX_BASE_DIFFERENCE_UNSUPPORTED`
- **Atomic reject** — no partial obligation/settlement/journal writes
- No fabricated FX gain/loss until future accounting approval

## GST (ENG-P13-04)

- Operational snapshots only; immutable
- Incomplete ≠ zero (D-01 suspense)
- Statutory certification / GSTR / ITC / filing = **release gate**, not Phase-1 claim

## Transfer tax (ENG-P13-05)

- Validate registrations before dispatch
- `tax_treatment_status` BLOCKED_* prevents physical posting
- No artificial revenue

## Consignment (ENG-P13-07)

- Custody/ownership tags remain
- `JT_COMMISSION_BLOCKED` / `CONSIGNMENT_SETTLEMENT_UNSUPPORTED`
- Reinforces D-02
