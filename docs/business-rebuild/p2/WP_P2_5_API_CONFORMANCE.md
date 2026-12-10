# WP-P2.5 API Conformance

Namespace: `/v1/biz` (+ `/api/v1/biz` compatibility mount unchanged)

| operationId | Method | Path | Status |
|---|---|---|---|
| listMomentTypes | GET | /moment-types | REGISTERED |
| listCompanyMoments | GET | /companies/{companyId}/moments | REGISTERED |
| createSetupDraft | POST | /companies/{companyId}/setup-drafts | REGISTERED → CreateMomentSetupDraft |
| updateSetup | PATCH | /moments/{momentId}/setup | REGISTERED → UpdateMomentSetup |
| validateSetup | POST | /moments/{momentId}/setup/validate | REGISTERED |
| activateMoment | POST | /moments/{momentId}/activate | REGISTERED → ActivateMoment |
| updateMomentSettings | PATCH | /moments/{momentId}/settings | REGISTERED |
| configureCapabilities | PUT | /moments/{momentId}/capabilities | REGISTERED |
| getCapabilities | GET | /moments/{momentId}/capabilities | REGISTERED |
| transitionMomentLifecycle | POST | /moments/{momentId}/lifecycle | REGISTERED |
| getAvailableActions | GET | /moments/{momentId}/available-actions | REGISTERED |

Moment-scoped mutations require `companyId` in body (BizCommandRequest company scope).  
Unimplemented ops remain fail-closed via `bizUnimplementedHttp`.  
Finance/inventory/orders routes not registered.
