# Business Minimum Schema Change Proposal — NXT-B08.1

Supersedes narrative in `docs/implementation/nxt-b08/CONSOLIDATED_SCHEMA_COMMAND_APPROVAL_PACKAGE.md` for DDL detail. Keep that file as the dependency register; do not open competing registries.

## Numbering reconciliation

| Item | Value |
|---|---|
| Last biz migration in tree | `V128__biz_amd_int_001_shared_engine_accounts.sql` |
| Personal money/goals | `V129`, `V130` — **do not alter** |
| Dirty-tree (untracked / unrelated) | `V137` personal, `V139`/`V140` group + modified `MIGRATION_ORDER.txt` — **leave alone** |
| Numbering gaps | `V131`/`V132` unused — **do not claim** without ledger review |
| Proposed placeholders | `PROPOSED_V141`…`PROPOSED_V145` in `proposed-sql/` only |
| Apply rule | After approval, assign real `V###` after current tip, add to `frds/manifest/MIGRATION_ORDER.txt`, place under `frds/migrations/business/` |

## Dependency A — Plans and targets (REQUIRED)

**Requirement:** Moment plans, metric targets (value/unit/period/owner), effective versions, revisions, complete/archive, source-backed progress (read-only from ops).

**Existing:** No `biz.*` plan/target tables. Pulse probes `biz.sales_target` / `biz.target_budget` → unavailable. Personal goals (V130) are not company/Moment plans. B04.3 draft `biz.commercial_target` superseded here with plan header + versioning.

**Proposed:** `PROPOSED_V141__biz_business_plan_target.sql`

| Table | Purpose |
|---|---|
| `biz.business_plan` | Plan header per company+moment |
| `biz.business_target` | Versioned targets; `supersedes_target_id`; one ACTIVE per key |
| `biz.business_plan_revision` | Immutable revision snapshots |

**Invariant:** Revising a target never UPDATE/DELETE journal, obligation, inventory, or campaign result rows.

**Change-a-plan mapping:** SubmitApprovalRequest (optional policy) → `ReviseBusinessPlan` / `ReviseBusinessTarget` after approval when policy requires; else direct revise with OCC `version`.

## Dependency B — Share update (REQUIRED)

**Requirement:** body, author, company, moment, related record, attachment, visibility, timestamp, correction history. Not a chat system.

**Existing:** Legacy `business.business_update` exists on disposable but FKs to legacy `business.*` — incompatible with NXT `/v1/biz`. No biz write path today.

**Proposed:** `PROPOSED_V142__biz_business_update.sql` (`biz.business_update` + `biz.business_update_correction`).

**Notifications (D15):** document separately — emit domain event only; tests stub external delivery.

## Dependency C — Document Center (REQUIRED for host)

**Requirement:** category, ownership, source association, storage ref, metadata, ACL, retention/archive. No public filesystem URLs. No statutory invent.

**Existing:** `platform.media_upload` (bucket/object_key/status); finance expense attachments elsewhere.

**Proposed:** `PROPOSED_V143__biz_document_registry.sql` — thin registry; storage stays in `platform.media_upload`.

## Dependency D — Marketing execution (REQUIRED)

**Requirement:** creative, calendar, activity, results (+ correction); Client/Own eligibility; **no auto accounting**.

**Existing:** `PERM-MKT-CREATIVE`; deferred `SubmitCreativeForApproval` / `DecideCreativeApproval` (not executable). No result tables.

**Proposed:** `PROPOSED_V144__biz_marketing_execution.sql`.

## Dependency E — Generic Moment links (OPTIONAL Phase 1)

**Existing:** `biz.stock_transfer` + Connected Moments query — sufficient for operational STOCK_TRANSFER.

**Proposed (optional):** `PROPOSED_V145__biz_moment_relationship.sql` for non-financial relationship types only.

## Out of scope DDL

- Personal/Group/collaboration tables  
- Altering V129/V130  
- Restoring unrelated dirty migrations  
- Dual-write to legacy `business.*`
