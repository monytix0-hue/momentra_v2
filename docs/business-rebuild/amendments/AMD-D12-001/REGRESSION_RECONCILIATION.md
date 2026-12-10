# AMD-D12-001 — Regression Reconciliation

Baseline P2.10-C: **169 PASS / 0 FAIL**.

This package adds:
- `biz-d12-approval-amendment.test.ts`
- `biz-journal-foundation.test.ts`
- Event inventory: extension evidence 1→2 (`ApprovedCommandExecuted`); foundationDefined 28→29
- Catalog expect: ≥20 tables; D-12 rule columns

Comparable suite + additions executed: **176 PASS / 0 FAIL** (169 baseline + 7 new amendment/journal cases).

Typecheck: PASS. Build: PASS.

Personal/Group (50-test suite): **47 PASS / 3 historical FAIL / 0 SKIP** — signatures preserved:
1. `personal-s1-slice` — Life Ops `409 !== 201`
2. `personal-s2-slice` — `null !== 0`
3. `personal-three-layer-join` — `REAL_DATA` vs `EMPTY_SUPPORTED`

No unrelated Personal/Group fixes. Separately noted env limitations (Vitest family-test dep; disposable birth_year schema; S9-E Group expense at P2.8) remain outside this amendment scope.

Environment: disposable PG 55432 / `momentra_wp_p21_test` / instance `momentra-local-disposable-wp-p21`; disposable Redis 56379; V103=0; remote DB/Redis=0.
