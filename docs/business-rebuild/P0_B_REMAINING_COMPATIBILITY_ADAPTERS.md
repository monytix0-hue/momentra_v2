# P0-B Remaining Compatibility Adapters

**Date:** 2026-12-09  
**Rule:** All adapters **fail closed**. No fabricated success or financial values.

## Active fail-closed adapters

| Adapter | Path | Behavior |
|---|---|---|
| HTTP retired mount | `api/v1/router.ts` + `platform/business-isolation/unavailable.ts` | `/v1/business/*`, `/v1/companies/*`, `/v1/company/invites/*` → **501** `{ code: 'BUSINESS_UNAVAILABLE' }` |
| Moment create schema | `modules/moment/service.ts` `createMomentSchema` | `domainCode: BUSINESS` → Zod validation error (400 `VALIDATION_FAILED`) |
| Moment Business writes | `createMoment` / `activate` / link / duplicate / setup update | `throwBusinessUnavailable()` → 501 `GOVERNANCE_DENIED` |
| Setup persistence | `setup-persistence.ts` | Insert/update Business setup throws 501 |
| Preference merge | `setup-preferences.ts` `validateAndMergeBusinessPreferences` | Throws 501 (no echo) |
| Story snapshot | `story/snapshot.ts` | `domain_code === 'BUSINESS'` throws 501 before `business.*` SQL |
| Governance | `governance/resolver.ts` | BUSINESS → `{ allowed: false }` |
| Projection actions | `projection/service.ts` | BUSINESS scope → `{ actions: [] }` |
| Bootstrap | `device/bootstrap.ts` | Empty Business/companies arrays |
| Derived signals | `evaluate-business.ts` | `[]` |
| Ledger backfill CLI | `scripts/business-v104-backfill.ts` | Exit 1 JSON unavailable |

## Soft / residual surface (document only — not permissive stubs)

| Surface | Notes |
|---|---|
| OpenAPI specs | May still describe Business routes; runtime returns 501 — update in cleanup commit / OpenAPI regen follow-up |
| Admin `GET /admin/api/.../business-setups` | Still reads preserved DB for ops telemetry (no fabricated rows) |
| Projection hint strings | Router may still advertise `business.pulse` / `business.moments` hint names for clients — reads should no-op / empty |
| Notification allowlist Business titles | Kept for historical event decode; no new emits from retired APIs |
| `emitLeanBusinessEvent` name | Shared analytics helper used by Group/Personal — not a Business domain adapter |
| Domain type unions | `'BUSINESS'` remains in Zod enums / TS types for decode stability; writes rejected |
| Mobile clients | iOS/Android Business shells will receive **501**/validation errors; Group `/j/` invites unchanged; company `/c/` mint/redeem unavailable until rebuild |

## Temporary adapter policy

- Prefer **501 BUSINESS_UNAVAILABLE** for retired HTTP.
- Prefer **schema 400** for create payloads that still send `domainCode: BUSINESS`.
- Never return empty financial ledgers as success for Business stories.
