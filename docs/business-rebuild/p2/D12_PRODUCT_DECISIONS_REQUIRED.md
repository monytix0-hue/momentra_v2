# D-12 Product Decisions Required

**Status: PROPOSED — NOT APPROVED. Open questions for product/architecture owners.**

## Dimension semantics

| # | Decision | Notes |
|---|---|---|
| PD-D12-01 | Confirm UOM is a **qualifier of quantity**, not an independent dimension | Aligns with D-12 text (qty listed; UOM not listed) |
| PD-D12-02 | Closed enum for `risk_class` values | No invented scoring engine |
| PD-D12-03 | Role dimension uses ROLE-TPL-* templates only vs custom roles | Templates are frozen 11 |
| PD-D12-04 | NULL dimension = “any” vs “unset/invalid” | Recommend NULL = unconstrained |
| PD-D12-05 | Quantity comparison operators (>= only vs band) | No hardcoded thresholds |
| PD-D12-06 | Multiple matching policies precedence | Deterministic: most-specific scope wins; document tie-break |
| PD-D12-07 | Currency matching remains exact (no FX) | Preserve no automatic FX conversion |
| PD-D12-08 | Policy change during PENDING vs after APPROVED | Existing invalidation rules — confirm unchanged |
| PD-D12-09 | Single-owner company behaviour when independent approver impossible | Freeze: no self-approval exception; confirm operational guidance |
| PD-D12-10 | Which posting commands become qty/role/location/risk-gated | Affects P3/P4 activation, not journal schema scaffolding |

## Engineering decisions (after product)

| # | Decision |
|---|---|
| ED-D12-01 | Adopt Alternative C/A typed columns |
| ED-D12-02 | Amendment supplement ID + migration number |
| ED-D12-03 | Shared approved-execution boundary schedule vs first domain handler |
| ED-D12-04 | Acceptance ATC IDs for new dimensions |

## Unresolved material evaluation rules

- Multiple matching policies / deterministic precedence
- Quantity precision vs UOM conversion at match time
- Location scope vs restricted-Moment intersection
- Risk classification authority (who sets risk on a request)

No hardcoded monetary/quantity thresholds. No automatic FX. No arbitrary policy scripting.
