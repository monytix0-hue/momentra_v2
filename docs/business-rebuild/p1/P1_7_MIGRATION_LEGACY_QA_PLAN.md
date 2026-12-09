# P1.7 Migration and Legacy QA Plan

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7 design-only — unified traceability, QA plan, implementation readiness; `runtimeTestsExecuted=0`.

## Design checks (not executed)

- Additive `biz` migration order and dependencies  
- Legacy `business.*` preservation; no V103; no destructive migration  
- No unauthorized legacy backfill/read/write/dual-write/event replay  
- Personal and Group compatibility  
- Rollback / forward-recovery strategy  

Do **not** execute migrations in P1.7.
