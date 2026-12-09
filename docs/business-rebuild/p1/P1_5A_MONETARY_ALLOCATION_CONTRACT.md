# P1.5A Monetary Allocation Contract

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.5A design-only — no runtime API, workers, migrations, or OpenAPI merge.

## Policy

| Field | Value |
|---|---|
| Policy ID | MONETARY-ALLOC-LARGEST-REMAINDER |
| Algorithm | largest_remainder |
| Unit | minor_currency_integer |
| Tie-break | stable_ascending_allocation_line_id |
| Reversal | negate_persisted_minor_unit_amounts |

## Steps

- Convert total and weights to integer minor units (INR: paise).
- Compute exact shares; floor each line to integer minor units.
- Distribute remaining minor units one at a time to lines with largest fractional remainder.
- On remainder tie, prefer lexicographically smallest stable lineId.
- Persist and reverse using signed minor-unit integers; display with scale 2.

## Reference example (INR 100.00 equal three-way split)

| Line | Display (INR) | Minor units |
|---|---|---:|
| A | 33.34 | 3334 |
| B | 33.33 | 3333 |
| C | 33.33 | 3333 |
| **Total** | **100.00** | **10000** |

## Commands

| Command |
|---|
| AllocateProductionCost |

Supersedes: last_eligible_line_residual (ENG-P14-01 interim).
