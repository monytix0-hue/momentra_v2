# AMD-D12-001 — Security Verification

| Control | Status |
|---|---|
| Tenant isolation (company-scoped FKs/queries) | PRESERVED |
| Independent approval SEC-P16-05 | PRESERVED (no Owner/Admin/self exception) |
| Client risk/role not authoritative | ENFORCED |
| Policy config authz | PRESERVED company governance |
| Financial visibility | No new journal public writes |
| Service identity / audit redaction | Shared outbox path reused |
| Legacy quarantine | PRESERVED |
| RLS | Still deferred |
| Workers/schedulers | DISABLED |
