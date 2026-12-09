# P1.6 Database Security Contract

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## biz schema (76 tables in P1.3 registry)

- All business rows carry `companyId` FK semantics per P1.3.
- **RLS not present today** — **SEC-P16-03** proposes defense-in-depth RLS at implementation.
- Workers use least-privilege DB roles (see FRDS VAL-SEC-* validation intent).
- No client direct DML on canonical schemas.
