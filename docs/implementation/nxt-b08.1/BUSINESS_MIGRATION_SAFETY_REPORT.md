# Business Migration Safety Report — NXT-B08.1

## Pre-conditions verified

| Check | Result |
|---|---|
| Disposable PG/Redis identity | `:55432` / `:56380` / `momentra_nxt032f_pgdata` |
| Protected backlog fingerprint | `498\|0\|40489f42212fcb4e17f5809956b979aa` unchanged |
| Proposed SQL location | `docs/implementation/nxt-b08.1/proposed-sql/` only |
| Applied to any DB in B08.1 | **NO** |
| Production Business | remains fail-closed |

## Constraint validation (design)

- Tenant FKs: `(company_id, moment_id) → biz.business_moment`
- ACTIVE target uniqueness partial index
- Moment relationship rejects same-moment edges + unique edge key
- Campaign result period_end ≥ period_start
- Document registry unique `media_upload_id`

## Existing-data compatibility

- No rewrite of journals, obligations, inventory, settlements.
- No invented backfill of plans/targets/results.
- Legacy `business.business_update` rows (if any) are **not** migrated automatically — separate optional ETL only if product later requires (out of Phase 1).

## Repeat / upgrade / fresh

| Mode | Behavior |
|---|---|
| Fresh install | Tables created empty |
| Upgrade | IF NOT EXISTS — safe re-run of DDL file |
| Partial failure | Forward-repair indexes; no DROP cascade |

## Residual risks

| Risk | Mitigation |
|---|---|
| Wrong V### collision with dirty Personal/Group | Hold numbers until tip approved; placeholders only |
| Registering commands before migration | Gate Save; keep proposed cmds out of `P28_IMPLEMENTED` until migrated |
| Accidental accounting from RecordCampaignResult | Command contract forbids side effects; acceptance test asserts zero journal delta |
