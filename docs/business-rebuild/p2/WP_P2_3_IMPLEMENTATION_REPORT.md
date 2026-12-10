# WP-P2.3 Company Workspace Implementation Report

## Entry gate

| Check | Result |
|---|---|
| Branch `business-v4-clean` | PASS |
| Tag `business-rebuild-p0-complete` → `7063dff8…` | PASS |
| Tag `business-v1-architecture-freeze` → commit `c85b4cda…` | PASS |
| Tag `business-v1-p2-1-complete` → commit `55ed1234…` | PASS |
| Tag `business-v1-p2-2-complete` → commit `5138412c…` | PASS |
| Manifest self-checksum `fc5bc9b6…` / raw `7ae0b8bd…` | PASS |
| Architecture version `momentra-business-v1-architecture` | PASS |

## Functional surface

| Operation | Route | Command | Status |
|---|---|---|---|
| Create company | `POST /v1/biz/companies` | `CreateCompany` | Implemented |
| List companies | `GET /v1/biz/companies` | query | Implemented |
| Get company | `GET /v1/biz/companies/{companyId}` | query | Implemented |
| Select context | `POST /v1/biz/companies/{companyId}/context` | query | Implemented |
| Update settings | `PATCH /v1/biz/companies/{companyId}/settings` | `UpdateCompanySettings` | Implemented |
| List memberships | `GET /v1/biz/companies/{companyId}/memberships` | query | Implemented |
| Invite member | `POST /v1/biz/companies/{companyId}/invites` | `InviteCompanyMember` | Implemented |
| Accept invite | `POST /v1/biz/company-invites/{code}/accept` | `RedeemCompanyInvite` | Implemented |
| Revoke access | `POST /v1/biz/companies/{companyId}/access/revoke` | `RevokeAccess` | Implemented |
| Assign role | `POST .../roles` | `AssignMomentRole` | Deferred WP-P2.4 (501) |

## Runtime files

- `backend/typescript/src/modules/biz/roles.ts`
- `backend/typescript/src/modules/biz/schemas.ts`
- `backend/typescript/src/modules/biz/membership-authz.ts`
- `backend/typescript/src/modules/biz/company-commands.ts`
- `backend/typescript/src/modules/biz/company-queries.ts`
- `backend/typescript/src/modules/biz/router.ts` (extended)
- `backend/typescript/tests/biz-company-workspace.test.ts`

## Key behaviors

- Owner identity always from `RequestContext.userId` (Firebase/dev auth).
- Create company + Owner membership are one `runCommand` transaction.
- Invite codes stored as SHA-256; raw code returned once on mint.
- Last Owner revoke blocked under `FOR UPDATE` membership locks + recount.
- Unauthorized company access returns identical `404 RESOURCE_NOT_FOUND`.
- Feature flag gates runtime availability only — not authorization.
