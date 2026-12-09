# P1.6 Approval Execution Integrity

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Execution-time revalidation

1. Membership still active.
2. Approval record **not stale** (source, stock, policy version unchanged).
3. Approver still holds `PERM-APPR-ACT`.
4. Submitter separation-of-duties per company policy (**SEC-P16-05**).
5. Stock/nonnegative constraints (**D-09**) — approval cannot bypass.

Duplicate execution rejected via idempotency + aggregate versioning.
