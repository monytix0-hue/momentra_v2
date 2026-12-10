# WP-P2.3 API Conformance Matrix

Canonical prefix: `/v1/biz` (compat `/api/v1/biz` via existing mount).

| operationId | method/path | Implemented | Notes |
|---|---|---|---|
| listCompanies | GET `/v1/biz/companies` | YES | Membership filter server-side |
| createCompany | POST `/v1/biz/companies` | YES | Idempotency-Key required |
| getCompany | GET `/v1/biz/companies/{companyId}` | YES | 404 mask |
| updateCompanySettings | PATCH `.../settings` | YES | expectedVersion required |
| listMemberships | GET `.../memberships` | YES | |
| inviteMember | POST `.../invites` | YES | Maps to InviteCompanyMember |
| acceptInvite | POST `/v1/biz/company-invites/{code}/accept` | YES | Maps to RedeemCompanyInvite |
| revokeAccess | POST `.../access/revoke` | YES | |
| assignRole | POST `.../roles` | NO | WP-P2.4 — fail-closed 501 |
| configureApprovalPolicy | PUT `.../approval-policies` | NO | Deferred — 501 |
| GET `/v1/biz/foundation` | GET | YES | WP-P2.3 metadata |
| Legacy `/v1/business/*`, `/v1/companies`, `/v1/company/invites` | * | QUARANTINED | 501 BUSINESS_UNAVAILABLE |
