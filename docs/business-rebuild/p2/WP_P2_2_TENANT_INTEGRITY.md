# WP-P2.2 Tenant Integrity Verification

Architecture: application-layer-first + database tenant integrity (RLS deferred).

| Check | Result |
|---|---|
| Child rows carry `company_id` | PASS (membership, invite, moment, capability, grant, threshold) |
| Composite FK `(company_id, moment_id)` | PASS on moment_capability + moment_grant |
| Cross-company child insert rejected | PASS (DB-ATC-001) |
| Company-scoped uniqueness | PASS `(company_id, user_id)` membership |
| `UNIQUE(company_id, moment_id)` on business_moment | PASS |
| ON DELETE RESTRICT on tenant FKs | PASS |
| RLS enabled on biz | **false** (deferred) |
