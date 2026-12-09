# P1.3 Constraint and Index Strategy

## Constraints

- PK/UQ/CHECK/FK as in `registries/p13/constraints.json` (86 entries including datatype policies)
- Journal balance enforced in TX (trigger or app with DB check deferred to M13)
- Allocation/reservation/quantity remainings checked with row locks
- No destructive CASCADE on posted money/qty/audit parents

## Indexes (initial)

Target query shapes: company/moment select, product search, AR/AP by party, stock availability, lot, pending handover, production/transfer progress, activity timeline.

Avoid premature partitioning. Keyset pagination on `(created_at, id)` / `(business_effective_on, id)`.

Machine-readable: `registries/p13/indexes.json` (17 indexes).

## Enriched counts

- Relationships: 94
- Constraints: 174
- Indexes: 157
