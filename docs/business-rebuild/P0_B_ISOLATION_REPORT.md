# P0-B Isolation Report — Controlled Business Isolation

**Date:** 2026-12-09  
**Approval:** P0.1 PASS WITH GAPS — CONDITIONAL CLEANUP APPROVAL  
**Authoritative baseline:** `250f8d072d362b1d11cb3b1c419bd42db47d067a`  
**Working branch:** `business-v4-clean` (**no cleanup commit yet**)

## Summary

Business domain application code is isolated fail-closed: module deleted, routes return 501, Moment Business writes rejected, workers no longer depend on Business modules, database schema/data preserved, V103 remains gated. Personal/Group introduce no new regressions (Group green; same 3 Personal baseline failures).

## Work completed

1. **Inbound deps** — access-policy + operating-service resolved; shared fail-closed helper extracted (`P0_B_SHARED_DEPENDENCY_RESOLUTION.md`).
2. **Removal manifest** — APPROVE deletions executed; HOLDs cleared with evidence (`P0_B_EXECUTED_REMOVAL_MANIFEST.md`).
3. **Database** — no V103; tables preserved (`P0_B_DATABASE_SAFETY_REPORT.md`).
4. **Workers** — shared runtimes retained; Business signals empty (`P0_B_WORKER_ISOLATION_REPORT.md`).
5. **API** — retired mounts + schema/service guards; Firebase auth preserved.
6. **Baseline assets** — Dec 9 checksums verified.
7. **Regression** — typecheck/build/Personal/Group/Moment/isolation (`P0_B_REGRESSION_REPORT.md`).
8. **Adapters** — documented (`P0_B_REMAINING_COMPATIBILITY_ADAPTERS.md`).

## Mobile client compatibility

| Client call | Expected now |
|---|---|
| `/v1/business/**` | 501 `BUSINESS_UNAVAILABLE` |
| `/v1/companies/**`, `/v1/company/invites/**` | 501 |
| `POST /v1/moments` with `domainCode: BUSINESS` | 400 validation |
| Group invites `/v1/group/invites` + `/j/{code}` | Functional |
| Personal routes | Functional |

## Unresolved risks (non-blocking for isolation gate)

- OpenAPI still documents Business operations (runtime disagrees).
- Admin business-setup report still queries preserved tables.
- Outbox/BullMQ Business backlog not sampled on production Redis.
- Unrelated APK working-tree edits exist outside P0-B backend scope — do not include in cleanup commit without separate review.

## Exit

See `P0_B_EXIT_GATE.md`.
