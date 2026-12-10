# WP-P2.9-C Regression Reconciliation

## Business suite

| Inventory | Count |
|---|---|
| WP-P2.8-C complete baseline | 139 PASS / 0 FAIL |
| + biz-events-outbox (P2.9) | +15 |
| Subtotal (implementation report) | **154** |
| + biz-events-outbox-checkpoint (P2.9-C) | +6 |
| **This checkpoint** | **160 PASS / 0 FAIL** |

### Exact command

```bash
cd backend/typescript
MOMENTRA_REQUIRE_TEST_DB=1 \
MOMENTRA_TEST_DATABASE_URL='postgresql://momentra_test:momentra_test_only@127.0.0.1:55432/momentra_wp_p21_test' \
MOMENTRA_TEST_DB_INSTANCE_ID='momentra-local-disposable-wp-p21' \
REDIS_URL='redis://127.0.0.1:56379/15' \
ALLOW_DEV_AUTH=1 BIZ_V1_RUNTIME_ENABLED=1 \
BIZ_WORKERS_PRODUCTION_ENABLED=0 BIZ_SCHEDULERS_ENABLED=0 \
npx tsx --test --test-force-exit \
  tests/biz-module-isolation.test.ts \
  tests/biz-database-foundation.test.ts \
  tests/biz-company-workspace.test.ts \
  tests/biz-authorization.test.ts \
  tests/biz-moment-lifecycle.test.ts \
  tests/biz-master-data.test.ts \
  tests/test-database-safety.test.ts \
  tests/biz-command-infrastructure.test.ts \
  tests/biz-approval-foundation.test.ts \
  tests/biz-approval-checkpoint.test.ts \
  tests/biz-events-outbox.test.ts \
  tests/biz-events-outbox-checkpoint.test.ts
# → 160 PASS / 0 FAIL (exit 0)
```

Typecheck: `npx tsc --noEmit` → exit 0  
Build: `npm run build` → exit 0

## S9-E Group expense-path baseline comparison

| Field | WP-P2.8 @ `2f856a49…` | Current WP-P2.9-C tree |
|---|---|---|
| Test | `replay of same domain event does not duplicate obligations or activity` | same |
| File | `tests/s9-e-outbox-delivery.test.ts` | same |
| Failure location | `assert.equal(me.status, 200)` after `GET /v1/me` | same |
| Error signature | `500 !== 200` | `500 !== 200` |
| Log | `column "birth_year" does not exist` | same |
| DB | disposable `momentra_wp_p21_test` | same |
| Classification | **Pre-existing disposable schema limitation** | not a P2.9 regression |

Worktree: detached `2f856a49cc33df5d76dbe880c71324e43b9bbeb4`. No Personal/Group code changed to hide the failure.

Full S9-E file on current tree: **6 PASS / 1 FAIL** (the birth_year Group expense path).

## Personal/Group comparable 50

Command: 12-file suite from WP-P2.4 regression comparison.

| Metric | Value |
|---|---|
| Tests | 50 |
| Pass | **47** |
| Fail | **3** historical |
| Skip | 0 |
| Exit | 1 |

Historical signatures (unchanged):

1. `personal-s1-slice` — `409 !== 201` (Life Ops uniqueness)
2. `personal-s2-slice` — `null !== 0`
3. `personal-three-layer-join` — `REAL_DATA` vs `EMPTY_SUPPORTED`

Separate classifications:

- Missing Vitest family-test dependency: not observed in this run (node:test suite used)
- Disposable `birth_year` schema limitation: S9-E /me path
- S9-E Group expense-path: pre-existing at P2.8 baseline

No new Personal/Group domain regressions.
