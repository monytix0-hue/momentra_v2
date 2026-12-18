# Business Search Isolation — Report (NXT-B08)

## Endpoint

`GET /v1/biz/companies/:companyId/search?q=&momentId=&limit=`

Implemented entity types (authorized Moments only):

| Entity | Status |
|---|---|
| Business Moments | IMPLEMENTED |
| Products | IMPLEMENTED (moment master search) |
| Customers | IMPLEMENTED |
| Suppliers | IMPLEMENTED |
| Locations | IMPLEMENTED |
| Financial accounts | **NOT in company search** (separate accounts GETs) |
| Orders / sales / purchases | **NOT IMPLEMENTED** — do not claim |
| Payments / collections / obligations | **NOT IMPLEMENTED** in search (Action Center covers obligations) |
| Inventory / production / campaign activity | **NOT IMPLEMENTED** |
| Documents | **BLOCKED** |
| Requests / approvals | **NOT in search** (Action Center / approval-queue) |

OpenAPI: routes live in `router.ts`; **not** yet exported in OpenAPI inventory (NOT_EXPORTED — same as other B08 shared GETs).

## Isolation tests (Journey G / L)

| Case | Result |
|---|---|
| Cross-company search | No foreign company hits |
| Restricted Moment access | Records omitted (not counted) |
| Revoked membership | Empty / 403 fail-closed |
| Result counts | Do **not** leak restricted existence |
| Workspace switch stale | Client hosts clear prior company results on scope change |

## Native

`BusinessSharedModulesHost` Search tab binds the company query; errors surface retry without inventing hits.
