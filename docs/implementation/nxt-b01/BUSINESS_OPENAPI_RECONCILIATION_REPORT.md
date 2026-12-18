# BUSINESS_OPENAPI_RECONCILIATION_REPORT

**Phase:** NXT-B01  
**Date:** 2026-12-18  
**Scope:** Close NXT-B00 gap — zero `/v1/biz` paths in bundled OpenAPI vs live Biz workspace routes.

## Verdict

**PASS** for workspace-required OpenAPI surface.

`npm run openapi:validate` → **PASS** (`momentra-v1.yaml` **115 paths**, `health.yaml` 2 paths).

## What changed

`backend/api/scripts/build-openapi.ts` now emits implemented Biz company-workspace operations under tag **Biz**, mounted as `/v1/biz/*` (OpenAPI paths listed without the `/v1` prefix in the builder, matching existing convention).

## Inventoried Biz paths in endpoint inventory

Evidence: `docs/implementation/nxt-b01/evidence/biz_openapi_inventory.json` (**15** Biz entries).

| Method | Path | Operation | Kind | Idempotency | Status |
|---|---|---|---|---|---|
| GET | `/v1/biz/foundation` | getBizFoundation | read | — | IMPLEMENTED |
| GET | `/v1/biz/companies` | listBizCompanies | read | — | IMPLEMENTED |
| POST | `/v1/biz/companies` | createBizCompany | command | yes | IMPLEMENTED |
| GET | `/v1/biz/companies/{companyId}` | getBizCompany | read | — | IMPLEMENTED |
| POST | `/v1/biz/companies/{companyId}/context` | selectBizCompanyContext | command | — | IMPLEMENTED |
| PATCH | `/v1/biz/companies/{companyId}/settings` | updateBizCompanySettings | command | yes + OCC | IMPLEMENTED |
| GET | `/v1/biz/companies/{companyId}/memberships` | listBizCompanyMemberships | read | — | IMPLEMENTED |
| POST | `/v1/biz/companies/{companyId}/invites` | inviteBizCompanyMember | command | yes | IMPLEMENTED |
| POST | `/v1/biz/company-invites/{code}/accept` | acceptBizCompanyInvite | command | yes | IMPLEMENTED |
| POST | `/v1/biz/companies/{companyId}/access/revoke` | revokeBizCompanyAccess | command | yes | IMPLEMENTED |
| POST | `/v1/biz/companies/{companyId}/roles` | assignBizCompanyRole | command | yes | IMPLEMENTED |
| GET | `/v1/biz/moment-types` | listBizMomentTypes | read | — | IMPLEMENTED |
| GET | `/v1/biz/companies/{companyId}/moments` | listBizCompanyMoments | read | pagination | IMPLEMENTED |
| POST | `/v1/biz/companies/{companyId}/setup-drafts` | createBizMomentSetupDraft | command | yes | IMPLEMENTED (NXT-B02 entry) |
| POST | `/v1/biz/commands` | executeBizCommand | command | yes | IMPLEMENTED (P28 executable set only) |

## Contract notes for NXT clients

- **Auth:** Firebase bearer (same as `/v1/me`). Dev auth headers remain local-only.
- **Workspace scope:** Company membership is authoritative. Clients must not invent company IDs or role codes.
- **Runtime gate:** Fail-closed unless `biz_v1_runtime` / `BIZ_V1_RUNTIME_ENABLED`. Foundation + company writes return unavailable when gated.
- **Idempotency:** Create/settings/invite/accept/revoke/role/commands require `Idempotency-Key` where marked.
- **OCC:** Settings patch requires `expectedVersion`.
- **Errors:** Structured `AppError` envelopes; NXT maps 401/403 → unauthorized, 501/503 → runtime inactive, 404/409 → recoverable, else failed.
- **Architecture-only commands:** Not added as fictitious REST paths. Executable industry commands remain behind `POST /v1/biz/commands` only; NXT-B01 does not expand that set.

## Explicit non-claims

- Full parity with every historically counted “~33 live biz routes” beyond this workspace set (facet/list surfaces may still exist outside OpenAPI).
- Codegen regenerated into `apk/openapi-generated` / iOS OpenAPI packages (NXT hand-written clients bind the reconciled contracts).
- Live HTTP contract tests against an isolated Business-enabled stack in this package (see backend acceptance report).
