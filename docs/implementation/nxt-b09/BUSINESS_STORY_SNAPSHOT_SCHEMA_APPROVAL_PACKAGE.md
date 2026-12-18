# Business Story Snapshot Schema — Approval Package

**Status:** AWAITING APPROVAL — do not apply migrations  
**Date:** 2026-12-18  
**Why:** Immutable Business Story save requires persistence. `core.moment_story` FKs `core.moment(moment_id)`. Business Moments live in `biz.business_moment` with independent `moment_id` UUIDs (not inserted into `core.moment`). Reusing Personal story tables would violate the FK or invent a `core.moment` row.

## Proposed additive objects (names illustrative)

| Object | Purpose |
|---|---|
| `biz.business_story` | Versioned story header: company_id, moment_id, period_start/end, kind, status, generated_by, generated_at, versions |
| `biz.business_story_snapshot` | Immutable JSON snapshot + source_manifest (metrics lineage) |
| `biz.business_story_artifact` | Optional PDF/PNG/text export blobs (approved formats only) |
| `biz.business_story_share` | Optional share tokens with membership recheck on read |

## Non-negotiables for any approved migration

- Composite tenant FKs `(company_id, moment_id)` → `biz.business_moment`
- Membership / permission recheck on every read and export
- Snapshot immutable after READY (regeneration = new version)
- No duplicate storage of full sensitive source ledgers — store metric values + source refs only
- Client-facing shares must strip vendor costs / restricted commercial fields
- Revoked membership → previously generated confidential Stories unreadable
- V145 and unrelated migrations remain out of scope

## Interim native behavior (NXT-B09)

- Live preview from authoritative pulse/projection fields
- Save returns `BlockedPendingSchema` — never reports success without backend confirmation
- In-session reopen of live previews only
- Share = sanitized multi-page text (no UUIDs/tokens/restricted metrics)

## Request

Approve a targeted FRDS migration + `/v1/biz` generate/list/get/export routes before NXT-B10 claims Gate A persistence PASS.
