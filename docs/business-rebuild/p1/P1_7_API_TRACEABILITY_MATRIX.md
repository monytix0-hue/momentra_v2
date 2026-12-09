# P1.7 API Traceability Matrix

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7 design-only — unified traceability, QA plan, implementation readiness; `runtimeTestsExecuted=0`.

## Summary

| Metric | Value |
|---|---|
| Operations | 65 |
| `/biz` routes | 64 |
| OpenAPI draft present | True |
| Active OpenAPI merge | **not executed** |

Canonical `/v1/biz` + `/api/v1/biz` compatibility alias. Design-only draft validated statically.

| OperationId | Method | Path | Command |
|---|---|---|---|
| listCompanies | GET | /v1/biz/companies | — |
| createCompany | POST | /v1/biz/companies | CreateCompany |
| getCompany | GET | /v1/biz/companies/{companyId} | — |
| updateCompanySettings | PATCH | /v1/biz/companies/{companyId}/settings | UpdateCompanySettings |
| listMemberships | GET | /v1/biz/companies/{companyId}/memberships | — |
| inviteMember | POST | /v1/biz/companies/{companyId}/invites | InviteMember |
| acceptInvite | POST | /v1/biz/company-invites/{code}/accept | AcceptInvite |
| assignRole | POST | /v1/biz/companies/{companyId}/roles | AssignRole |
| revokeAccess | POST | /v1/biz/companies/{companyId}/access/revoke | RevokeAccess |
| configureApprovalPolicy | PUT | /v1/biz/companies/{companyId}/approval-policies | ConfigureApprovalPolicy |
| listMomentTypes | GET | /v1/biz/moment-types | — |
| listCompanyMoments | GET | /v1/biz/companies/{companyId}/moments | — |
| createSetupDraft | POST | /v1/biz/companies/{companyId}/setup-drafts | CreateSetupDraft |
| updateSetup | PATCH | /v1/biz/moments/{momentId}/setup | UpdateSetup |
| validateSetup | POST | /v1/biz/moments/{momentId}/setup/validate | — |
| activateMoment | POST | /v1/biz/moments/{momentId}/activate | ReviewAndActivateMoment |
| updateMomentSettings | PATCH | /v1/biz/moments/{momentId}/settings | UpdateAuthorizedSettings |
| configureCapabilities | PUT | /v1/biz/moments/{momentId}/capabilities | ConfigureOperatingCapabilities |
| transitionMomentLifecycle | POST | /v1/biz/moments/{momentId}/lifecycle | — |
| getCapabilities | GET | /v1/biz/moments/{momentId}/capabilities | — |
| getAvailableActions | GET | /v1/biz/moments/{momentId}/available-actions | — |
| searchProducts | GET | /v1/biz/moments/{momentId}/products | — |
| searchCategories | GET | /v1/biz/moments/{momentId}/categories | — |
| searchParties | GET | /v1/biz/moments/{momentId}/parties | — |
| searchLocations | GET | /v1/biz/moments/{momentId}/locations | — |
| listUoms | GET | /v1/biz/companies/{companyId}/uoms | — |
| listChannels | GET | /v1/biz/moments/{momentId}/channels | — |
| executeBizCommand | POST | /v1/biz/commands | * |
| getPulse | GET | /v1/biz/moments/{momentId}/pulse | — |
| getMomentsSurface | GET | /v1/biz/moments/{momentId}/moments-surface | — |
| getLife | GET | /v1/biz/moments/{momentId}/life | — |
| getMemory | GET | /v1/biz/moments/{momentId}/memory | — |
| getQuickAdds | GET | /v1/biz/moments/{momentId}/quick-adds | — |
| listEligibleSources | GET | /v1/biz/moments/{momentId}/eligible-sources | — |
| getActivityTimeline | GET | /v1/biz/moments/{momentId}/activity | — |
| getFinanceBalances | GET | /v1/biz/moments/{momentId}/finance/balances | — |
| getInventoryBalances | GET | /v1/biz/moments/{momentId}/inventory/balances | — |
| listOrders | GET | /v1/biz/moments/{momentId}/orders | — |
| listQuotations | GET | /v1/biz/moments/{momentId}/quotations | — |
| getProductionProgress | GET | /v1/biz/moments/{momentId}/production/progress | — |

*Showing 40 of 65 — full data in `registries/p17/`.*
