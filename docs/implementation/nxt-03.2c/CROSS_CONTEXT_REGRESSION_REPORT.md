# CROSS_CONTEXT_REGRESSION_REPORT

**Package:** NXT-03.2C  
**Target:** isolated disposable `momentra_wp_p21_test` on `momentra-nxt032c-postgres`  
**Workers during regression:** stopped  
**Original 498 PENDING database:** unused during these tests

## 1. NXT-03.2A financial account acceptance

Log: `evidence/regression/nxt-03.2a-acceptance.log`

**7 pass / 0 fail.**

Business probes in that suite: GET `/v1/business/companies` 501 and POST `/v1/biz/commands` 501.

## 2. Personal and Group regression

Log: `evidence/regression/nxt-03.2c-regression.log`

Combined run, same set as NXT-03.2A / NXT-03.2B.1: **44 pass / 2 fail of 46.**

Passing slices:

- local Business removal
- financial account create
- S3 Group finance foundations
- Moment Story access guard
- NXT-03.2 Personal backend acceptance
- NXT-03.2A Personal account association
- personal expense photo

Historical Personal fails, unchanged:

1. `personal-s1-slice.test.ts` — second Life Operations create returned **409** `You already have an active Life Operations moment.` Assertion still expects 201.
2. `personal-s2-slice.test.ts` — GET `/personal/life` score **`null !== 0`**.

These two fails match the NXT-03.2B.1 regression log. Assertions stayed unchanged.

## 3. Business fail-closed

| Probe | Result |
|---|---|
| 03.2A suite GET `/v1/business/companies` | 501 |
| 03.2A suite POST `/v1/biz/commands` | 501 |
| 03.2C worker suite Business case | 501 / 501 |
| local Business removal suite | PASS |
| Story access Business reads | PASS |
| Business module edits | none |

## 4. New unexplained failures

The 03.2A regression set produced the same 44/2 result as NXT-03.2B.1. No new fail appeared in that set.

Carry-forward defects remain: S7 DELETE `/me` 500, migrator skip-by-basename, dirty V133 outside the checkpoint, bills completeness unverified.

## 5. Verdict

Personal and Group regression stayed at the historical 44/2 result on the isolated recovered-schema database. Business remained fail-closed. Worker recovery did not change those assertions.
