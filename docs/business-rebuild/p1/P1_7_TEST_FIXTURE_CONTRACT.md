# P1.7 Test Fixture Contract

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7 design-only — unified traceability, QA plan, implementation readiness; `runtimeTestsExecuted=0`.

## Fixtures

Production customer data **forbidden**. Deterministic IDs, timestamps, currency precision required.

| Fixture ID | Scope | Description |
|---|---|---|
| FIX-COMPANY-ALPHA | governance | Company A with Owner + Admin |
| FIX-COMPANY-BETA | security | Company B for cross-tenant denial |
| FIX-ROLE-FINANCE | security | Finance OPERATIONAL without profit permission |
| FIX-ROLE-CASHIER | security | Cashier limited retail/trading sell |
| FIX-ROLE-OPS | security | Operational staff without finance visibility |
| FIX-MOMENT-TRADING | moment | TRADING_DISTRIBUTION with catalogue + parties |
| FIX-MOMENT-MFG | moment | MANUFACTURING with BOM and unknown-cost layers |
| FIX-MOMENT-RETAIL | moment | RETAIL_STORE with on-hand + reservations |
| FIX-MOMENT-CLIENT-CAMP | moment | CLIENT_CAMPAIGN with client + budget |
| FIX-MOMENT-OWN-CAMP | moment | OWN_BUSINESS_CAMPAIGN no client AR |
| FIX-RESTRICTED-MOMENT | security | Restricted moment + Owner/Admin bypass audit path |
| FIX-STOCK-OWNED | inventory | Owned FIFO layers known cost |
| FIX-STOCK-CUSTODY | inventory | Customer/supplier custody stock |
| FIX-STOCK-UNKNOWN-COST | inventory | Unknown-cost layers requiring ack |
| FIX-APPROVAL-INDEP | governance | Pending approvals with independent approvers |
| FIX-EG-EXPIRED | security | Expired emergency grant (fail-closed) |
| FIX-MULTI-CURRENCY | finance | Multi-currency + tax registrations |
| FIX-REVOKED-MEMBER | security | Revoked membership still holding tokens |
| FIX-LEGACY-LINK | migration | Legacy source-linked record quarantine |
