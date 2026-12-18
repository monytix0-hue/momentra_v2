# BUSINESS_TENANT_ISOLATION_REPORT

## Controls implemented

1. All master/search APIs called with explicit `companyId` (+ `momentId` where required).
2. Picker results filtered so `item.companyId == workspace companyId`.
3. Company switch calls `bumpGeneration()` clearing moments/memberships/selection before refresh.
4. Quick Add / Master Data overlays require selected company + active Moment.

## Live two-company proof

**BLOCKED** — disposable dual-company fixture not available (Docker unavailable).

## Authorization

Client visibility is not proof of authz. Server `assertActiveCompanyMember` / capability checks remain authoritative. Live cross-company denial **BLOCKED**.
