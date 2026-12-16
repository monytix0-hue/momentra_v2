# CROSS_CONTEXT_REGRESSION_REPORT

**Package:** NXT-03.2B.1  
**Target:** rehearsal disposable `momentra_wp_p21_test`  
**Workers:** stopped  
**Original 498 PENDING database:** unused during these tests

## 1. NXT-03.2A financial account acceptance

Log: `evidence/regression/nxt-03.2a-acceptance.log`

**7 pass / 0 fail.**

| Check | Result |
|---|---|
| Explicit blank selected account | PASS — 400; Primary Cash count unchanged |
| Omitted `financialAccountId` | PASS — 400; no Cash create |
| Selected Bank persistence | PASS — expense stored on the selected account |
| Unknown / other-user / INACTIVE account | PASS — 404; no Cash substitution |
| Currency mismatch | PASS — 400 |
| Invalid UUID | PASS — 400 |
| Create idempotency | PASS — replay same id; different body 409; cross-actor 403 |
| Refund original account | PASS — refund stays on Bank |
| Cross-user refund | PASS — 404 |
| Refund after original account CLOSED | PASS — 404 |
| Business fail-closed | PASS — GET `/v1/business/companies` 501; POST `/v1/biz/commands` 501 |

The seven acceptance cases are the seven `it(...)` blocks in `nxt-03.2a-personal-account.test.ts`. Combined regression re-ran the same seven cases with the same pass result.

## 2. Personal and Group regression

Log: `evidence/regression/nxt-03.2b.1-regression.log`

Combined run, same set as NXT-03.2A: **44 pass / 2 fail of 46.**

Passing slices:

- local Business removal
- financial account create
- S3 Group finance foundations
- Moment Story access guard
- NXT-03.2 Personal backend acceptance, including budgets/bills mark-paid
- NXT-03.2A Personal account association
- personal expense photo

Historical Personal fails, unchanged:

1. `personal-s1-slice.test.ts` — second Life Operations create returned **409** `You already have an active Life Operations moment.` Assertion still expects 201.
2. `personal-s2-slice.test.ts` — GET `/personal/life` score **`null !== 0`**.

These two fails match the NXT-03.2A regression log. Assertions stayed unchanged.

## 3. Business fail-closed

| Probe | Result |
|---|---|
| 03.2A suite GET `/v1/business/companies` | 501 |
| 03.2A suite POST `/v1/biz/commands` | 501 |
| 03.2 suite Business fail-closed case | PASS |
| local Business removal suite | PASS |
| Story access Business reads | PASS |
| Business module edits | none |

## 4. New unexplained failures

The 03.2A regression set produced the same 44/2 result as NXT-03.2A. No new fail appeared in that set.

S7 `/v1/me` profile cases passed. The S7 DELETE erasure 500 is recorded in the API report as a pre-existing V033 `push_token NOT NULL` mismatch with account erase. That case is outside the 03.2A regression set.

## 5. Verdict

NXT-03.2A financial correctness held on the restored schema. Personal and Group regression stayed at the historical 44/2 result. Business remained fail-closed. The two historical Personal fails were retained.
