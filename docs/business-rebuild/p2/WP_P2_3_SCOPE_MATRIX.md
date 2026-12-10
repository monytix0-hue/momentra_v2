# WP-P2.3 Implementation Scope Matrix

**Package:** `WP-P2.3` — Company Workspace and membership  
**Branch:** `business-v4-clean`  
**Architecture freeze commit:** `c85b4cda437971cfebe43bf0b93b78fe56e97af2` (`business-v1-architecture-freeze`)  
**WP-P2.2 checkpoint commit:** `5138412cc959e0277c735b3579791266744f19b2` (`business-v1-p2-2-complete`)  
**Frozen architecture version:** `momentra-business-v1-architecture`

Scope is derived from the frozen work-package title, P2.2→P2.3 handover, command/API registries, and P1.6 company/membership contracts. Sparse WP registry entries do not expand scope into WP-P2.4+ domains.

| Item | Classification | Notes |
|---|---|---|
| `CreateCompany` command + `POST /v1/biz/companies` | **IMPLEMENT_NOW** | Atomic company + Owner membership |
| `UpdateCompanySettings` + `PATCH .../settings` | **IMPLEMENT_NOW** | Mutable display/settings only; immutable currency/status |
| `InviteCompanyMember` / API `InviteMember` + `POST .../invites` | **IMPLEMENT_NOW** | Code hashed at rest; `/c/{code}` pattern |
| `RedeemCompanyInvite` / API `AcceptInvite` + `POST /v1/biz/company-invites/{code}/accept` | **IMPLEMENT_NOW** | Single-use; authenticated redeem |
| `RevokeAccess` + `POST .../access/revoke` | **IMPLEMENT_NOW** | Soft-revoke membership; last-Owner guard |
| `listCompanies` `GET /v1/biz/companies` | **IMPLEMENT_NOW** | Membership-filtered discovery |
| `getCompany` `GET /v1/biz/companies/{companyId}` | **IMPLEMENT_NOW** | Active membership required; no existence leak |
| `listMemberships` `GET .../memberships` | **IMPLEMENT_NOW** | Company-scoped; authorized members only |
| Company context revalidation per request | **IMPLEMENT_NOW** | No sticky client authorization |
| Last eligible Owner protection | **IMPLEMENT_NOW** | Locked membership rows in revoke tx |
| Online-only classification for company cmds | **IMPLEMENT_NOW** | No offline queue; ONLINE_REQUIRED |
| `biz.company` / `company_membership` / `company_invite` | **EXISTING_REUSE** | V107; no new DDL in WP-P2.3 |
| `runCommand` / idempotency / outbox / audit | **EXISTING_REUSE** | Platform kit |
| Firebase auth + request context | **EXISTING_REUSE** | Server-derived actor only |
| GET `/v1/biz/foundation` | **EXISTING_REUSE** | Updated metadata for WP-P2.3 |
| Fail-closed catch-all for other `/v1/biz/*` | **EXISTING_REUSE** | Preserve |
| Legacy `/v1/business`, `/companies`, `/company/invites` quarantine | **EXISTING_REUSE** | Must remain 501 |
| `AssignMomentRole` / `AssignRole` / `POST .../roles` | **DEFERRED** | WP-P2.4 Roles and authorization |
| `ConfigureApprovalPolicy` | **DEFERRED** | Later approval package |
| Membership `suspended` state | **DEFERRED** | P1.6 SM has suspended; V107 check is ACTIVE/INVITED/REVOKED only |
| Email/phone invite binding columns | **DEFERRED** | Not in V107 `company_invite` |
| Ownership transfer command | **DEFERRED** | No dedicated API op in P2.3 surface; revoke≠transfer |
| Moment setup / activation / masters / finance / inventory | **DEFERRED** | WP-P2.5+ |
| Full permission engine / grants matrix | **DEFERRED** | WP-P2.4 — minimum Owner/Admin policy only here |
| WP-OFF-02 / WP-OFF-03 offline storage | **BLOCKED** | Explicitly blocked |
| V103 / destructive migrations | **NOT_APPLICABLE** | Forbidden |
| New migrations beyond V106/V107 | **NOT_APPLICABLE** | No DDL assigned |
| RLS | **NOT_APPLICABLE** | Deferred by freeze |
| Emergency access / export | **NOT_APPLICABLE** | Disabled |

## Mandatory acceptance mapping (WP-P2.3 executable subset)

| Canonical / unified ID | Scenario class | Status intent |
|---|---|---|
| AT-CMD-CreateCompany / UNI-ATC-0037 | Company create smoke | EXECUTE |
| AT-CMD-UpdateCompanySettings / UNI-ATC-0126 | Settings update | EXECUTE |
| AT-CMD-InviteCompanyMember / UNI-ATC-0063 | Invite mint | EXECUTE |
| AT-CMD-RedeemCompanyInvite / UNI-ATC-0095 | Invite accept | EXECUTE |
| AT-CMD-RevokeAccess / UNI-ATC-0115 | Revoke | EXECUTE |
| INT-ATC-001 / UNI-ATC-0416 | Unauthorized company access | EXECUTE |
| SEC-P16-ATC-004 / UNI-ATC-0513 | Membership missing | EXECUTE |
| SEC-P16-ATC-007 / UNI-ATC-0515 | Two-company isolation | EXECUTE |
| SEC-P16-ATC-008 / UNI-ATC-0516 | Company switching clears context | EXECUTE |
| SEC-P16A-ATC-009 / UNI-ATC-0594 | Cross-company denied | EXECUTE |
| SEC-P16A-ATC-026 / UNI-ATC-0611 | Multi-company no mixed records | EXECUTE |
| Last-Owner governance (P1.6 contract) | Concurrent + single revoke | EXECUTE |
| AssignRole / Moment / Finance ATCs | Later packages | DO NOT PASS |
