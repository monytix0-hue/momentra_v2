# P1.3 Physical Schema Proposal

## Decision

| Option | Verdict |
|---|---|
| Extend legacy `business.*` in place | Rejected for greenfield integrity — collisions with operating_event model |
| New isolated schema `biz` | **Recommended** |
| Drop/rebuild via V103 | **Forbidden** |

## Proposed objects

- Schema: `biz` (73 tables) — design DDL at `draft-ddl/biz_rebuild_design_only.sql` (**not** in `frds/` discovery)
- Reuse: `platform.*`, `events.*`, `audit.*`, `core.user_profile`, optional align `moment_id` with `core.moment`

## Naming

- `snake_case` tables/columns
- UUID primary keys (`gen_random_uuid()`)
- `NUMERIC` money/qty — never `float`/`double`
- `ON DELETE RESTRICT` for posted financial/inventory/audit parents

## Identifiers

Follow repository UUID conventions; company+child composite uniqueness for tenant safety.
