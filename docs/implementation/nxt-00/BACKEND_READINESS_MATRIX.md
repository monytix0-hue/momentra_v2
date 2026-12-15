# NXT-00 — Backend readiness matrix

**Baseline HEAD:** `227f4769` (`business-v4-clean`)  
**Live API tree:** `backend/api` (Express; modules under `src/modules/`)  
**OpenAPI:** `openapi/` (+ `backend/api` scripts)  
**No production/remote migrations executed in this audit.**

---

## Auth & session contract

| Contract | Evidence | Next-host readiness |
|----------|----------|---------------------|
| Firebase ID token → API | `backend/api/src/api/middleware/auth.ts` (`canUseDevAuth`, Firebase verify) | Android/iOS Next use Firebase Auth + bearer to API |
| Dev bypass | `ALLOW_DEV_AUTH` / `X-Dev-Firebase-Uid` — local only; disabled in production | Do not rely on for NXT acceptance |
| Bootstrap identity | Device bootstrap + `GET /v1/me` pattern (Next `MeRepository` / `APIClient`) | **PARTIAL** on main Next hosts |
| Feature flags to clients | `FEATURE_FLAGS` JSON via bootstrap (`featureFlagsFromEnv` in device bootstrap) | Clients must honor; Business runtime flag critical |
| Admin | `/admin/api` + `X-Admin-Key` | Out of Next app scope |

---

## Feature gates

| Gate | Default on HEAD | HTTP behavior | Native implication |
|------|-----------------|---------------|--------------------|
| `BIZ_V1_RUNTIME` / `BIZ_V1_RUNTIME_ENABLED` | **Off** | `/v1/biz/*` → inactive (`assertBizV1RuntimeActive` / fail-closed) | Business surfaces: unavailable / fail-closed UI |
| Legacy Business mounts | Retired | `/v1/business`, `/v1/companies`, `/v1/company/invites` → **501 BUSINESS_UNAVAILABLE** (R03 held) | Do not call from Next |
| `GOVERNANCE_FAIL_OPEN` | Env-controlled | Governance behavior | Prefer fail-closed for incomplete capabilities |
| V103 destructive | Gated `ALLOW_DESTRUCTIVE_V103=1` | Migrator refuse otherwise | Never on non-throwaway DB |

---

## Route families (readiness for Next)

| Family | Typical prefix | HEAD readiness | Notes |
|--------|----------------|----------------|-------|
| Account / me | `/v1/me`, account | **READY** | Session bootstrap |
| Personal | `/v1/personal/*` | **PARTIAL on HEAD** | Money/profile fields needing V129–V132 exist on PMA01 tip only |
| Group | `/v1/group/*` | **PARTIAL** | Core Group present; Community depth TBD vs V2.3 |
| Invites Group | `momentra.tech/j/{code}` | **READY** (distinct from company) | Do not redeem company codes on `/j/` |
| Invites Company | `momentra.tech/c/{code}` | **FAIL_CLOSED** with Business | `/c/` reserved; Business UI deferred |
| Biz commands | `/v1/biz/commands` | **INACTIVE** default | 501 when gate off |
| Media / notifications / memory | `/v1/...` modules present | **PARTIAL** | Wire per screen slice |
| Intelligence | `backend/intelligence-api` | Optional | Internal key; no CRUD |

Exact route inventory: OpenAPI `openapi/momentra-v1.bundled.yaml` + prior audit CSVs under `docs/audit/`.

---

## FRDS migrations

### On HEAD `227f4769` (this NXT-00 baseline)

| Check | Result |
|-------|--------|
| Order file | `frds/manifest/MIGRATION_ORDER.txt` |
| Highest listed | **V128** `V128__biz_amd_int_001_shared_engine_accounts.sql` |
| V129–V132 files under `frds/migrations/` | **ABSENT** |
| V103 in order | Present (destructive; gated) |
| V030 | Prod validation gate — not via normal migrator |

### On PMA01 tip `692a7f75` (worktrees only — not this HEAD)

| Version | File (worktree evidence) | Purpose (from PMA docs) |
|---------|--------------------------|-------------------------|
| V129 | `frds/migrations/shared/V129__user_profile_account_fields.sql` | user_profile birth_year / location |
| V130 | `frds/migrations/personal/V130__personal_money_goal_target_and_bill.sql` | goal target + personal.bill |
| V131 | `frds/migrations/personal/V131__personal_movement_metrics_and_observation_void.sql` | movement metrics + observation void |
| V132 | `frds/migrations/shared/V132__attention_capture_duration_minutes.sql` | attention `duration_minutes` |

Cited in `docs/implementation/personal-master-acceptance/06_BACKEND_AND_LIVE_DATA_EVIDENCE.md` as applied on **disposable** `:55432` only.

### Completeness verdict for NXT-00

| Question | Answer |
|----------|--------|
| Is V129–V132 complete on NXT baseline HEAD? | **NO** |
| Are migration SQL artifacts recoverable? | **YES** — on PMA01 / r01 worktrees and commit history |
| Block Personal money/profile screens on baseline alone? | **YES** until transplant/rebase onto tip that includes V129–V132 |

---

## Context × API readiness (summary)

| Context | API readiness on HEAD | Blocker |
|---------|----------------------|---------|
| Global auth / shell | READY | Dirty WT / host authority choice |
| Personal | PARTIAL | Missing V129–V132 on HEAD; PMA ahead 19 commits |
| Group | PARTIAL | Community V2.3 depth; invite `/j/` vs `/c/` discipline |
| Business | ISOLATED | Runtime off; P1.1 product decisions; fail-closed mounts |
| Reviewer master-index | N/A | Not a production route |

---

## LIVE-DATA rules (carry into NXT)

From PMA01 evidence pack — still binding for native:

- No fabricated financial amounts  
- Null Life score never coerced to `0`  
- Empty 200 stays empty  
- Failure → F05 / error, not fake catalogue  
- Smart Capture does not auto-post money (Manual v1)  

---

## What this audit did **not** do

- Did not run `migrate:install` against any DB  
- Did not enable `BIZ_V1_RUNTIME`  
- Did not execute V103  
- Did not change OpenAPI or route code  
