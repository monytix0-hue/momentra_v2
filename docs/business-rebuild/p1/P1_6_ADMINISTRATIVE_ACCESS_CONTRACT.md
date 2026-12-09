# P1.6 Administrative Access Contract

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Platform admin

| operationId | financialAuthority | impersonation |
|---|---|---|
| adminListCompanies | False | False |
| adminGetHealth | False | False |
| adminGetJobStatus | False | False |
| adminGetProjectionConsistency | False | False |
| adminGetAudit | False | False |

`X-Admin-Key` ≠ company Owner. No automatic impersonation / break-glass (**SEC-P16-04**).
