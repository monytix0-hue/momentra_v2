# P1.6 API Authorization Matrix

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Business API operations

| Total routes | 65 |
| Biz operations | 64 |
| Legacy quarantine | 1 (`501 BUSINESS_UNAVAILABLE`) |

### Legacy

| operationId | path | decision | httpStatus |
|---|---|---|---|
| legacyBusinessUnavailable | /v1/business/* | Deny | 501 |

### Sample biz routes

| operationId | method | path | decision | permissions |
|---|---|---|---|---|
| listCompanies | GET | /v1/biz/companies | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| createCompany | POST | /v1/biz/companies | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| getCompany | GET | /v1/biz/companies/{companyId} | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| updateCompanySettings | PATCH | /v1/biz/companies/{companyId}/settings | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| listMemberships | GET | /v1/biz/companies/{companyId}/memberships | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| inviteMember | POST | /v1/biz/companies/{companyId}/invites | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| acceptInvite | POST | /v1/biz/company-invites/{code}/accept | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| assignRole | POST | /v1/biz/companies/{companyId}/roles | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| revokeAccess | POST | /v1/biz/companies/{companyId}/access/revoke | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| configureApprovalPolicy | PUT | /v1/biz/companies/{companyId}/approval-policies | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| listMomentTypes | GET | /v1/biz/moment-types | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| listCompanyMoments | GET | /v1/biz/companies/{companyId}/moments | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| createSetupDraft | POST | /v1/biz/companies/{companyId}/setup-drafts | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| updateSetup | PATCH | /v1/biz/moments/{momentId}/setup | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| validateSetup | POST | /v1/biz/moments/{momentId}/setup/validate | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| activateMoment | POST | /v1/biz/moments/{momentId}/activate | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| updateMomentSettings | PATCH | /v1/biz/moments/{momentId}/settings | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| configureCapabilities | PUT | /v1/biz/moments/{momentId}/capabilities | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| transitionMomentLifecycle | POST | /v1/biz/moments/{momentId}/lifecycle | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| getCapabilities | GET | /v1/biz/moments/{momentId}/capabilities | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| getAvailableActions | GET | /v1/biz/moments/{momentId}/available-actions | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| searchProducts | GET | /v1/biz/moments/{momentId}/products | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| searchCategories | GET | /v1/biz/moments/{momentId}/categories | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| searchParties | GET | /v1/biz/moments/{momentId}/parties | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| searchLocations | GET | /v1/biz/moments/{momentId}/locations | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| listUoms | GET | /v1/biz/companies/{companyId}/uoms | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| listChannels | GET | /v1/biz/moments/{momentId}/channels | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| executeBizCommand | POST | /v1/biz/commands | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| getPulse | GET | /v1/biz/moments/{momentId}/pulse | Allow | PERM-AUTH-SESSION,PERM-FIN-READ |
| getMomentsSurface | GET | /v1/biz/moments/{momentId}/moments-surface | Allow | PERM-AUTH-SESSION,PERM-FIN-READ |
| getLife | GET | /v1/biz/moments/{momentId}/life | Allow | PERM-AUTH-SESSION,PERM-FIN-READ |
| getMemory | GET | /v1/biz/moments/{momentId}/memory | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| getQuickAdds | GET | /v1/biz/moments/{momentId}/quick-adds | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| listEligibleSources | GET | /v1/biz/moments/{momentId}/eligible-sources | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
| getActivityTimeline | GET | /v1/biz/moments/{momentId}/activity | Allow | PERM-AUTH-SESSION,PERM-GOV-COMPANY-READ |
