# P1.6A Tenant Isolation Policy

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.6A design-only — no runtime authorization, emergency access, routes, or migrations.

## Posture (SEC-P16-03)

| Control layer | Status |
|---|---|
| Application-layer authorization | Required first |
| Database tenant integrity | Mandatory |
| PostgreSQL RLS | **Deferred** — not claimed at initial release |

## Application controls

- server_derived_actor_identity
- verified_company_membership
- company_scoped_repositories
- object_moment_location_source_authorization
- central_permission_evaluation
- transaction_level_revalidation
- scope_aware_caching
- worker_service_authorization

## Database controls

- company_aware_foreign_keys
- company_scoped_uniqueness
- cross_company_reference_prevention
- scoped_service_role_privileges
- explicit_company_predicates

**Biz tables referenced:** 76

Canonical: `registries/p16a/tenant-isolation-policy.json`.
