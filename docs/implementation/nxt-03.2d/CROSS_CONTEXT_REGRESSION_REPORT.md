# CROSS_CONTEXT_REGRESSION_REPORT

**Package:** NXT-03.2D  
**Target:** isolated disposable `momentra_wp_p21_test` on `momentra-nxt032d-postgres`  
**Identity before regression:** `momentra_test` / marker `momentra-local-disposable-wp-p21` / start `2026-12-16 08:38:15.227665+00`  
**Workers during regression:** stopped (`evidence/runtime/08_workers_stopped_before_regression.txt`)  
**Original 498 PENDING database:** unused during these tests

## 1. NXT-03.2A financial account acceptance

Log: `evidence/regression/nxt-03.2a-acceptance.log`

**7 pass / 0 fail.**

Business probes in that suite: GET `/v1/business/companies` 501 and POST `/v1/biz/commands` 501.

## 2. Personal and Group regression

Log: `evidence/regression/personal-group-regression.log`

This run executed the same 03.2C Personal/Group file set **without** repeating the 03.2A suite in the same process:

- `business-local-removal.test.ts`
- `financial-account-create.test.ts`
- `group-s3-finance.test.ts`
- `moment-story-access.test.ts`
- `nxt-03.2-personal-backend.test.ts`
- `personal-expense-photo.test.ts`
- `personal-s1-slice.test.ts`
- `personal-s2-slice.test.ts`

Result: **37 pass / 2 fail of 39.**

Combined with the separately executed 03.2A **7/0**, the historical 03.2C combined set remains **44 pass / 2 fail of 46.**

Historical Personal fails, unchanged and not weakened:

1. `personal-s1-slice.test.ts` — second Life Operations create returned **409** `You already have an active Life Operations moment.` Assertion still expects 201.
2. `personal-s2-slice.test.ts` — GET `/personal/life` score **`null !== 0`**.

These two fails match NXT-03.2B.1 / NXT-03.2C. Assertions stayed unchanged.

## 3. NXT-03.2D Activity suite

Log: `evidence/runtime/04_nxt032d_activity.log`

**6 pass / 0 fail.**

## 4. Business fail-closed

| Probe | Result |
|---|---|
| 03.2A suite GET `/v1/business/companies` | 501 |
| 03.2A suite POST `/v1/biz/commands` | 501 |
| 03.2D suite Business case | 501 / 501 |
| local Business removal suite | PASS |
| Story access Business reads | PASS |
| Business module edits | none |

## 5. Worker runtime suite

NXT-03.2C worker runtime tests were **not re-run** in this package. Those tests used isolated Redis `56380`. NXT-03.2D isolated Redis is `56381`. 03.2C isolated startup files `shared/runtime.ts` and the dispatcher checksums remain unchanged. Projection worker isolated boot was observed in `evidence/runtime/08_projection.log`.

## 6. New unexplained failures

The Personal/Group regression produced the same historical 44/2 combined result. No new fail appeared in that set.

Carry-forward defects remain: S7 DELETE `/me` 500, V033 `push_token` NOT NULL, migrator skip-by-basename, dirty V133, historical S1 409, historical S2 `null !== 0`, bills/budgets completeness, Personal visual fidelity, iOS Mac NOT_EXECUTED.

## 7. Verdict

Personal and Group regression stayed at the historical 44/2 result on the isolated 03.2D database. Business remained fail-closed. Activity implementation did not change those assertions.
