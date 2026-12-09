# P1.6 Separation of Duties

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Defaults

| Control | Contract |
|---|---|
| Submitter vs approver | Configurable per company; default deny self-approval unless policy allows |
| Single-owner company | Exception **configurable** — must emit audit, not silent weaken |
| Finance correction | Requires `PERM-FIN-CORRECT` + approval when policy triggers |
| Role assignment | Cannot grant higher authority than delegator |
