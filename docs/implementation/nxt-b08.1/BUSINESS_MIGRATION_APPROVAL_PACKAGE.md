# Business Migration Approval Package — NXT-B08.1

**Status:** AWAITING EXPLICIT APPROVAL — do not copy into `frds/migrations/` or execute.

## Proposed order (after dirty tip settles)

| Order | Placeholder | Depends on | Mandatory Phase 1? |
|---|---|---|---|
| 1 | PROPOSED_V141 plan/target | biz.company, biz.business_moment (V107) | **YES** |
| 2 | PROPOSED_V142 business_update | V107 | **YES** |
| 3 | PROPOSED_V143 document_registry | V107 + platform.media_upload (V033) | **YES** (Document Center) |
| 4 | PROPOSED_V144 marketing_execution | V107; optional doc registry for evidence | **YES** (Marketing Gate B) |
| 5 | PROPOSED_V145 moment_relationship | V107 | **OPTIONAL** (stock_transfer covers ops links) |

## Dependency graph

```
V107 biz.company / business_moment
 ├── V141 plan + target + revision
 ├── V142 update + correction
 ├── V143 document_registry ──uses──► platform.media_upload
 ├── V144 marketing_* (creative → calendar/activity/result)
 └── V145 moment_relationship (optional)
V127 stock_transfer (unchanged; Connected Moments IMPLEMENTED)
V111 approval_request (unchanged; creative approval reuses)
V129/V130 personal (DO NOT TOUCH)
```

## Interference check

| Concern | Assessment |
|---|---|
| V129/V130 personal | No overlap — biz schema only |
| Dirty V137/V139/V140 | Unrelated; do not restore/modify in B08.1 |
| V103 teardown | Proposed SQL is biz.* only; never auto-apply V103 |
| Repeat execution | All `CREATE TABLE IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS` |
| Fresh install | Applies cleanly after V128+tip |
| Upgrade | Additive; no backfill required |
| Checksums | Compute on approval when files land in `frds/migrations/business/` |

## Rollback / forward-repair

- Prefer forward-repair (add missing indexes/constraints) over DROP.
- If abort before command registration: unused empty tables are inert under fail-closed production Business.
- Do not DELETE target history rows to “fix” — supersede only.

## Expected operational impact

- Disk: small (metadata tables).
- Runtime: none until commands registered + feature paths unbound.
- Outbox: new domain events only after command handlers ship — must not touch protected backlog.
