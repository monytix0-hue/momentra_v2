# P1.3 Legacy Preservation and Migration Plan

## Preservation (P0)

- Keep all `business.*` tables/data
- Do **not** execute V103
- Do not modify applied migrations
- Draft DDL only under `docs/business-rebuild/p1/draft-ddl/` (outside `frds/` discovery)

## Strategy

Additive `biz` namespace + `legacy_source_map` for controlled imports. Do not assume legacy operating_event compatibility with new domain.

## Stages

See `registries/p13/migration-dependencies.json` (13 stages). Rollback: drop only empty `biz` objects on throwaway DBs; never drop legacy.

## Verification queries (design)

- Count `business.*` tables unchanged after design phase
- Confirm V103 absent from applied migration set on prod
- `biz` object inventory matches registry when later executed
