# Consolidated Schema / Command Approval Package — NXT-B08

**Status:** AWAITING HUMAN APPROVAL — **do not execute migrations**.  
**DDL detail + decision register:** `docs/implementation/nxt-b08.1/` (NXT-B08.1). Keep this file as the dependency register; do not open competing registries.  
**Supersedes competing draft registries** for shared B00–B07 carry-forwards listed below. Update in place only.

## Isolation reminder

Disposable only: volume `momentra_nxt032f_pgdata`, Postgres `:55432`, Redis `:56380`.  
Protected backlog `498|0|40489f42212fcb4e17f5809956b979aa` — no replay/repair.

## Outstanding dependencies (authoritative)

| ID | Requirement | HTML locator | Existing cmd/query | Schema today | Impl status | Minimum change | Affected Moments | Auth | Acceptance test |
|---|---|---|---|---|---|---|---|---|---|
| D01 | Business plans | industry + company workspace | none | none | BLOCKED | `biz.business_plan` + Create/Revise/Archive cmds | All industry | membership + plan ACL | Create/revise/archive; history preserved |
| D02 | Goals / targets | pulse/targets | none | none | BLOCKED | `biz.business_target` versioned | All industry | role | Target versioning; progress from ops records |
| D03 | Plan revisions | Change a plan | none | none | BLOCKED | revision table + effective_from | All | approver policy | Old version immutable |
| D04 | Change a plan | Action Center / QA | none | none | BLOCKED | gated until D01 | All | submitter | Request → approve → revise |
| D05 | Share update | collaboration HTML | none | none | BLOCKED | `biz.business_update` + PostBusinessUpdate | All | Moment write | Visibility + edit history |
| D06 | Review requests | Action Center | Submit/Approve/Reject/Withdraw | `biz.approval_request` | IMPLEMENTED | none for core | All | policy | Journey C |
| D07 | Approval workflows | governance | existing P28 | present | IMPLEMENTED | policy config only | All | policy | threshold / self-approve |
| D08 | Marketing creative | Marketing V6 | none | none | BLOCKED | creative table + cmds | Client + Own Campaign | Moment write | Persist creative; no ledger |
| D09 | Marketing calendar | Marketing V6 | none | none | BLOCKED | calendar_entry table | Client + Own | Moment write | Calendar CRUD |
| D10 | Campaign activity | Marketing V6 | partial notes only | insufficient | BLOCKED | activity cmd + table | Client + Own | Moment write | Create/update activity |
| D11 | Campaign result recording | Marketing V6 | none | none | BLOCKED | `RecordCampaignResult` + evidence | Client + Own | Moment write | Persist result; **no** auto AR/sale/stock |
| D12 | Missing industry projections | industry HTML | partial pulse | present | PARTIAL | close query gaps only | Trading/Retail/Mfg/Mkt | Moment ACL | Distinguish 0 / unavailable / forbidden |
| D13 | Company settings | workspace | UpdateCompanySettings | present | IMPLEMENTED | none | Company | admin | Pre-existing |
| D14 | Document Center | reports/docs HTML | attachments only | insufficient | BLOCKED | document index query + ACL | All | doc ACL | Preview/download deny unauthorized |
| D15 | Notification deps | Share/approvals | existing notification worker | present | PARTIAL | wire events; no real external sends in tests | All | membership | Isolated stubs |
| D16 | Connected Moment link | connected_moments HTML | stock_transfer edges only | no generic link | BLOCKED for generic | optional `biz.moment_relationship` | Eligible pairs | both Moments | Link/unlink without ledger |
| D17 | Reports composition | reports HTML | industry reads | present | PARTIAL | compose entry points only | All | Moment ACL | Reconcile to pulse fixtures |

## Proposed migrations (NOT EXECUTED)

Minimum FRDS candidates (names only — approval required):

1. `V###__biz_business_plan_target.sql` — plans, targets, revisions  
2. `V###__biz_business_update.sql` — share updates + edit history  
3. `V###__biz_marketing_execution.sql` — creative, calendar, activity, results  
4. `V###__biz_moment_relationship.sql` — optional generic Connected Moments  
5. `V###__biz_document_center_index.sql` — document ACL index if attachments insufficient  

Each must be added to `frds/manifest/MIGRATION_ORDER.txt` only after approval. Never apply V030/V103 via normal migrator.

## Commands to add after schema approval

- `CreateBusinessPlan`, `ReviseBusinessPlan`, `ArchiveBusinessPlan`
- `DefineBusinessTarget`, `ReviseBusinessTarget`
- `PostBusinessUpdate`, `CorrectBusinessUpdate`
- `RecordCampaignCreative`, `UpsertCampaignCalendarEntry`, `RecordCampaignActivity`, `RecordCampaignResult`, `CorrectCampaignResult`
- `LinkMomentRelationship`, `UnlinkMomentRelationship` (if D16 approved)
- Queries: `GET …/documents`, `GET …/plans`, `GET …/targets`

## Non-schema follow-ups (not migration-gated)

| ID | Item | Notes |
|---|---|---|
| D18 | Transaction/order search + OpenAPI export of B08 GETs | Masters-only search today; paths live in router but NOT_EXPORTED |
| D19 | Broader Intelligence facts | Only approvals + obligations today; no invented metrics |

## Unaffected work completed while waiting

Shared Action Center, Search (masters), Intelligence facts (3), Connected Moments via stock transfers, approval lifecycle reuse, native shared hosts, journey suite, docs pack.
