# P1.6 Connected Moments Security

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## D-08 same-company only

- Catalogue share, stock request, and transfer commands require same `companyId` on both Moments.
- Reject cross-company references even if the user is a member of both companies.
- Tax/statutory gates apply when jurisdictions differ (operational snapshots — **REL-STAT-01**).

## Commands

Connected Moments module commands use standard permission + location scope checks plus company match validation.
