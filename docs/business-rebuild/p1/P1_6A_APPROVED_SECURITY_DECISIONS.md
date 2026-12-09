# P1.6A Approved Security Decisions

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.6A design-only — no runtime authorization, emergency access, routes, or migrations.

## Verdict

`PASS — SECURITY DECISIONS LOCKED — READY FOR P1.7`

Product owner approval: **P1.6A authorization (2026-12-09)**.

## Approved dispositions

| ID | Topic | Status | Approved disposition |
|---|---|---|---|
| SEC-P16-01 | Owner/Admin restricted Moment bypass | APPROVED_ACTIVE | B — same-company canonical Owner/Admin restricted-Moment acc |
| SEC-P16-02 | Finance role company-wide profit visibility | APPROVED_ACTIVE | A — Finance OPERATIONAL visibility; scoped AR/AP + authorize |
| SEC-P16-03 | Postgres RLS for biz schema | APPROVED_IMPLEMENTATION_PENDING | Application-layer authorization first with database tenant i |
| SEC-P16-04 | Break-glass / impersonation | APPROVED_IMPLEMENTATION_PENDING | B — separate emergency grant; platform admin ≠ company finan |
| SEC-P16-05 | Self-approval defaults | APPROVED_ACTIVE | Mandatory independent approver for all approval-required ope |

Registry: `registries/p16a/approved-security-decisions.json`.
