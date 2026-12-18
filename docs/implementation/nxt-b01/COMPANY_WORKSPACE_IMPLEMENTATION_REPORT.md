# COMPANY_WORKSPACE_IMPLEMENTATION_REPORT

**Phase:** NXT-B01  
**Date:** 2026-12-18

## Verdict

**PARTIAL** — native company workspace shell wired on Android + iOS against reconciled `/v1/biz` contracts; live create/join persistence verified only where an isolated Business runtime is available (see backend acceptance).

## Android (`Mobile apps/APK_NXT`)

| Capability | Implementation | Notes |
|---|---|---|
| Entry-state resolver | `ui/business/BusinessEntryState.kt` | Distinguishes loading / offline / session / runtime / unauthorized / recoverable / no-company / multi / suspended / archived / moments |
| Host | `ui/business/BusinessHost.kt` | Chrome + overlays + overview; generation bump on company switch |
| API | `data/api/BusinessApi.kt` + `BusinessRepository.kt` | Real Retrofit `/v1/biz/*` — no fixture success |
| Create company | `BusinessWorkspaceCreateSheet` | name, currency, country → `POST /v1/biz/companies` + Idempotency-Key |
| Join | invite code → `POST /v1/biz/company-invites/{code}/accept` | Roles from server |
| Switcher | authorized list + create/join/settings | Clears moments, memberships, selected Moment, invite banner |
| Overview | company-level Moments list | No invented balances/revenue |
| Settings | profile name OCC + memberships list + invite mint | Tax/ownership/preferences gated as unsupported |
| Empty UX | `BusinessEmptyHost` with callbacks | No-company / no-Moment pack composition preserved |
| Shell wiring | `RootShell` → `BusinessHost` | Personal/Group unchanged |

## iOS (`Mobile apps/Momentra_next`)

Parity files: `Data/BusinessAPI.swift`, `Business/BusinessEntryState.swift`, `BusinessHost.swift`, `BusinessWorkspaceSheets.swift`; `RootShellView` → `BusinessHost`; `BusinessEmptyHost` callbacks extended.

## Create flow fields (bound)

From company workspace contract + live create schema:

- Company display name (required)
- Base currency ISO 4217 (default INR)
- Country via `settings.countryCode` (ISO 3166-1 alpha-2)
- Owner membership assigned server-side as `ROLE-TPL-OWNER`
- Duplicate submission prevented via Idempotency-Key
- Authoritative `companyId` returned — client does not invent IDs

Save/resume multi-stage wizard beyond these fields is **not** claimed in NXT-B01 (prototype stages that require additional settings keys remain gated).

## Post-create destination

Successful create selects the new company and resolves to **no-Moment empty state** (`SingleCompanyNoMoments` / pack NoActiveMoment), not an invented operational dashboard.
