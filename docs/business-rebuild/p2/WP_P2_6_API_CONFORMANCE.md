# WP-P2.6 API Conformance

Namespace: `/v1/biz` (+ `/api/v1/biz` compatibility mount unchanged)

| operationId | Method | Path | Status |
|---|---|---|---|
| executeBizCommand | POST | /v1/biz/commands | Registered (P2.6 master subset only) |
| searchProducts | GET | /v1/biz/moments/{momentId}/products | Registered |
| searchCategories | GET | /v1/biz/moments/{momentId}/categories | Registered |
| searchParties | GET | /v1/biz/moments/{momentId}/parties | Registered |
| searchLocations | GET | /v1/biz/moments/{momentId}/locations | Registered |
| listChannels | GET | /v1/biz/moments/{momentId}/channels | Registered |
| listUoms | GET | /v1/biz/companies/{companyId}/uoms | Registered |

Preserved: foundation, company workspace, AssignRole, Moment lifecycle routes, legacy `/v1/business/*` quarantine, fail-closed catch-all.

Not registered: finance, inventory, orders, industry operational APIs, unrestricted master exports.

Foundation status: `MASTER_DATA_READY`; `operationalCommandsRegistered=24` (14 prior + 10 master).
