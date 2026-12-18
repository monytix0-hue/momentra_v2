# Business Approval Decision Register — NXT-B08.1

**Stop here for explicit human decisions. Do not execute migrations. Do not start NXT-B09. Do not push.**

## Consolidated approval table

| Dependency | Required schema | Required commands/queries | Industries | Existing-data risk | Priority | Recommended decision |
|---|---|---|---|---|---|---|
| A Plans & targets | PROPOSED_V141 `business_plan` / `business_target` / `business_plan_revision` | Create/Revise/ArchiveBusinessPlan; Define/ReviseBusinessTarget; GET plans/targets | Trading Retail Mfg Marketing | **Low** — empty additive; no backfill | P0 Mandatory | **APPROVE** |
| B Share update | PROPOSED_V142 `business_update` + correction | PostBusinessUpdate; CorrectBusinessUpdate | All | **Low** — do not migrate legacy `business.business_update` | P0 Mandatory | **APPROVE** |
| C Document Center | PROPOSED_V143 `document_registry` (reuse `platform.media_upload`) | Register/ArchiveBusinessDocument; GET documents | All | **Low** — optional later attachment backfill | P0 Mandatory for Docs host | **APPROVE** |
| D Marketing execution | PROPOSED_V144 creative/calendar/activity/result | Record* + CorrectCampaignResult; wire deferred creative approval | Client + Own Campaign | **Low** if cmds forbid ledger; **High** if mis-implemented | P0 Mandatory for Mkt Gate B | **APPROVE** with hard no-ledger invariant |
| E Generic Moment links | PROPOSED_V145 `moment_relationship` | Link/UnlinkMomentRelationship | Eligible pairs | **Low** | P2 Optional | **DEFER** — stock_transfer Connected Moments already PASS |
| Notifications | none | event→worker wiring only | All | Low | P2 | **DEFER** product wiring; keep test stubs |
| OpenAPI / search expand | none | already done in B08.1 | All | None | done | No decision needed |

## Mandatory vs optional migrations

| Class | Placeholders |
|---|---|
| **Mandatory Phase 1** | V141, V142, V143, V144 |
| **Optional Phase 1** | V145 |
| **Not migrations** | OpenAPI export, search APPROVAL/OBLIGATION, Action Center, Intelligence facts |

## Decision checklist (human)

- [x] Approve mandatory PROPOSED_V141–V144 → landed as **V141–V144** in NXT-B08.2
- [x] Defer optional PROPOSED_V145 (E)
- [x] Confirm no dual-write to legacy `business.business_update`
- [x] Confirm RecordCampaignResult zero-posting invariant in CI (B08.2 journeys)
- [x] Personal Trail learning / Personal-Group dirty files stay out of Business commit intent

## After approval (next engineering step — not B08.1)

1. Assign final migration numbers; copy SQL into `frds/migrations/business/`; update `MIGRATION_ORDER.txt`.
2. Apply **only** on disposable DB; re-verify backlog fingerprint.
3. Register commands outside `P28_IMPLEMENTED` until green journeys; then promote.
4. Un-gate native Save actions bound in the command matrix.
5. Still do **not** start NXT-B09 until Stories pack is explicitly opened.
