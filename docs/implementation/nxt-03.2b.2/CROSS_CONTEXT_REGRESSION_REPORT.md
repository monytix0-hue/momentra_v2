# CROSS_CONTEXT_REGRESSION_REPORT

**Package:** NXT-03.2B.2  
**Target:** isolated disposable `momentra_wp_p21_test` on `momentra-nxt032b2-postgres`  
**Clean identity before Activity:** start `2026-12-16 09:20:26.572211+00`, outbox 0  
**Original 498 PENDING database:** unused during these tests  
**V129 sha256:** `45381d31f5ad0de4c6a7de2d201b81ef427fe59a99492c6b960c7d82135cd31f`  
**V130 sha256:** `7d72e71f552c4bdfc5d09c1cb32da385f8a76afb89f2592b9c1e69ca56591977`

## 1. NXT-03.2D Activity acceptance

Log: `evidence/regression/nxt-03.2d-activity-clean.log`

**6 pass / 0 fail.**

Command-side Activity authority stayed in place. Workers still verify then ACK and do not write `projection.recent_activity`.

An earlier isolated rerun printed the same 6/6 pass, then hung on teardown and was stopped. Evidence: `evidence/regression/nxt-03.2d-activity-first-hang.txt`.

## 2. NXT-03.2A financial account acceptance

Log: `evidence/regression/nxt-03.2a-acceptance-clean.log`

**7 pass / 0 fail.**

Selected-account and refund-association assertions were not weakened. Blank or omitted `financialAccountId` still fails closed and does not substitute Primary Cash.

## 3. Account deletion

- S7: **10 pass / 0 fail** — `evidence/api/s7-account-clean.log`
- 03.2B.2 deletion: **16 pass / 0 fail** — `evidence/api/account-deletion-acceptance-clean.log`

## 4. Personal and Group regression

Log: `evidence/regression/personal-group-regression-clean.log`

Same historical file set as NXT-03.2D:

- `business-local-removal.test.ts`
- `financial-account-create.test.ts`
- `group-s3-finance.test.ts`
- `moment-story-access.test.ts`
- `nxt-03.2-personal-backend.test.ts`
- `personal-expense-photo.test.ts`
- `personal-s1-slice.test.ts`
- `personal-s2-slice.test.ts`

Result: **37 pass / 2 fail of 39.**

Combined with the separately executed 03.2A **7/0**, the historical combined set remains **44 pass / 2 fail of 46.**

Historical Personal fails, unchanged and not weakened:

1. `personal-s1-slice.test.ts` — second Life Operations create returned **409** `You already have an active Life Operations moment.` Assertion still expects 201.
2. `personal-s2-slice.test.ts` — GET `/personal/life` score **`null !== 0`**.

## 5. Business isolation

Log: `evidence/regression/business-isolation-clean.log`

| Probe | Result |
|---|---|
| GET `/v1/business/companies` in 03.2A / 03.2D / deletion suites | 501 |
| POST `/v1/biz/commands` in 03.2A / 03.2D / deletion suites | 501 |
| `business-removal-boundary.test.ts` | 2 pass / 0 fail |
| `business-local-removal.test.ts` | PASS |
| Business module edits | none |

## 6. Dirty worktree note

During this package, `frds/manifest/MIGRATION_ORDER.txt` already listed V133 and V134 from another dirty change. Isolated remigrate applied those files. This package did not author that order change. V129 and V130 source bytes stayed original.
