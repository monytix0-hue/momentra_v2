# NXT-03.2A Implementation and Verification Report

**Verdict: PASS WITH GAPS. Stop for review before migration integration and worker recovery.**

This package reads the NXT-03.1 Personal backend integration approval, publishes a file-level write allowlist, verifies expense and refund account association, closes silent Primary Cash substitution for an explicitly selected account, and re-runs disposable acceptance. V129–V132 were not integrated. Pending outbox events were not replayed. Business functionality was not modified. Production databases were not accessed. Nothing was pushed.

## 1. Approval basis

Source: `docs/implementation/nxt-03.1/PERSONAL_BACKEND_INTEGRATION_APPROVAL_PACKAGE.md`

Mandatory Personal money gates used by this package:

| Gate | 03.1 requirement | 03.2A result |
|---|---|---|
| Life-expense `financialAccountId` | Required; no Cash fallback on this route | **PASS** — schema requires UUID; omitted POST is 400 |
| Refund original account | Use original `financial_account_id` | **PASS** — refund row stays on the Bank account |
| Silent default account | Forbidden | **PASS** on life-expense and on any explicit selected id |
| Activity / budgets / bills / workers | Mandatory in 03.1, already claimed by NXT-03.2 | Re-verified only where the regression suite covers them. Workers were not started. |
| Business fail-closed | Keep `/v1/business` and `/v1/biz` 501 | **PASS** |
| Disposable tests | No production DB | **PASS** — `momentra_wp_p21_test` on `127.0.0.1:55432` |
| V129–V132 | Separate approval | **Not integrated** |

PMA optional `financialAccountId` plus Cash fallback remains rejected.

## 2. Allowlist and closure

Published before backend edits: `docs/implementation/nxt-03.2a/BACKEND_WRITE_ALLOWLIST.md`

Writes used:

| File | Change |
|---|---|
| `backend/api/src/modules/personal/life-expense.ts` | Blank selected ids fail closed before `resolveUserAccount` |
| `backend/api/src/modules/finance/financial-account.ts` | An explicit account id, including `""` / whitespace, never falls through to Primary Cash |
| `backend/api/tests/nxt-03.2a-personal-account.test.ts` | New disposable acceptance suite |
| `docs/implementation/nxt-03.2a/**` | Allowlist, this report, evidence |

Read-only closure used: `runCommand`, idempotency store, outbox/audit insert, auth middleware, bill mark-paid → life-expense, Pulse GET, Business quarantine mounts, existing 03.2 / Group / Business tests.

Forbidden and unused: migrations, worker start, outbox drain, Business modules, production DB, native apps.

`backend/api` remains untracked on `business-v4-clean`. HEAD checkpoint is still NXT-03.1 `e43f39ee`.

## 3. Implementation

Working-tree life-expense already required UUID `financialAccountId`, persisted the selected owned ACTIVE account, and refunded the original account. NXT-03.2A kept that contract and closed the remaining selected-id hole:

1. `createPersonalLifeExpense` still requires and persists the selected account.
2. `refundPersonalLifeExpense` still rejects a missing original account, then re-validates that original id as owned ACTIVE with matching currency.
3. `requireOwnedActiveAccount` now trims the selected id and rejects a blank value.
4. `resolveUserAccount` treats any non-null provided id as an explicit selection. Blank selection is 400. Unknown, other-owner, or inactive selection is 404. Currency mismatch is 400. Primary Cash is selected or created only when the caller omitted the id (`undefined` / `null`).

Omitted-id Cash bootstrap remains for account list, personal income, moment-scoped expense, and movement. Those callers are outside this package unless they pass an explicit id. When they do pass an id, they now share the fail-closed selected-account path.

No Business files were edited.

## 4. Disposable environment

Evidence: `docs/implementation/nxt-03.2a/evidence/backend/disposable-identity.json`

| Check | Result |
|---|---|
| Safety guard | `ok` |
| Host / port | `127.0.0.1:55432` |
| Database / user | `momentra_wp_p21_test` / `momentra_test` |
| Marker | `momentra-local-disposable-wp-p21` |
| `MOMENTRA_REQUIRE_TEST_DB` | `1` |
| Production / remote host | not used |

Outbox census:

| When | PENDING | PROCESSING | PUBLISHED |
|---|---|---|---|
| Before 03.2A tests | 409 | not recorded | not recorded |
| After 03.2A + regression | 498 | 0 | 0 |

The PENDING increase is from disposable test writes. Workers were not started. Existing PENDING rows were not claimed, replayed, purged, or acknowledged.

## 5. NXT-03.2A acceptance

Log: `docs/implementation/nxt-03.2a/evidence/backend/nxt-03.2a-acceptance.log`

**7 pass / 0 fail.**

| Check | Result |
|---|---|
| Explicit blank selected id | 400; Cash account count unchanged |
| Omitted `financialAccountId` | 400; no new Cash account; no expense row |
| Selected Bank vs Cash | Bank posted 125.50; Cash spend unchanged; confirmation returns Bank id |
| Pulse after selected expense | INR spend increased by 125.50 |
| Audit | one `EXPENSE_CREATE` row for the new expense |
| Unknown / other-user / INACTIVE account | 404; no Cash substitution; expense count unchanged |
| USD account on INR expense | 400 `Account currency does not match transaction currency.` |
| Invalid UUID | 400 |
| Create idempotency replay | same expense id; posted sum stays 18.00 |
| Same create key, different body | 409 `IDEMPOTENCY_CONFLICT` |
| Cross-actor create replay | 403 `Idempotency replay denied for this actor.` |
| Refund original account | refund row on Bank; Cash refunds remain 0 |
| Pulse after refund | INR spend decreased by 30.00 |
| Refund idempotency replay | same refund id; one POSTED refund; Pulse unchanged on replay |
| Cross-user refund | 404 `Expense not found.` |
| Refund after original account CLOSED | 404 `Financial account not found.`; no extra refund; Cash refunds remain 0 |
| Business | GET `/v1/business/companies` 501; POST `/v1/biz/commands` 501 |

GET `/v1/financial-accounts` still has no balance field. Balance effects were verified from posted expense/refund sums and Pulse `spendByCurrency`.

## 6. Personal, Group, and Business regression

Log: `docs/implementation/nxt-03.2a/evidence/backend/nxt-03.2a-regression.log`

Combined run: **44 pass / 2 fail of 46.**

Passing slices:

- NXT-03.2A Personal account association
- NXT-03.2 Personal backend acceptance, including budgets/bills mark-paid on the selected account
- Personal expense photo contract
- Financial account create
- S3 Group finance foundations
- Moment Story access guard
- Local Business removal

Historical fails, unchanged from NXT-03.2:

1. `personal-s1-slice.test.ts` — create Life Operations moment returned 409 `You already have an active Life Operations moment.`
2. `personal-s2-slice.test.ts` — GET `/personal/life` score `null !== 0`

These two fails were not rewritten as 03.2A regressions.

Business fail-closed held on the 03.2A suite, the 03.2 suite, local Business removal, and story-access Business reads. Business implementation files were not edited. `BIZ_V1_RUNTIME` was not enabled.

## 7. Security notes

Sensitive routes remain behind `/v1` auth. Disposable tests used `X-Dev-Firebase-Uid` only with `ALLOW_DEV_AUTH=1` against the local disposable database. Production fail-closed still rejects `ALLOW_DEV_AUTH`. Life-expense bodies stay `.strict()`. Selected accounts are scoped by `owner_user_id` and `ACTIVE`. Create writes `audit.audit_record` `EXPENSE_CREATE`. Idempotency keys stay global per operation and deny cross-actor replay. No secrets, connection strings, or production rows were written into this report.

## 8. Not done

- V129–V132 restore, order change, or migrate
- Worker start or outbox recovery
- Native Android / iOS re-run
- GET account current-balance DTO
- Removing omitted-id Cash bootstrap from income, moment expense, movement, or account list
- Historical Personal S1 / S2 fails
- Commit or remote push
- NXT-04

## 9. Stop

Review this package before:

1. Migration integration (`docs/implementation/nxt-03.2/MIGRATION_APPROVAL_PACKAGE.md`)
2. Worker recovery (`docs/implementation/nxt-03.2/OUTBOX_RECOVERY_APPROVAL_PACKAGE.md`)

Shared disposable PENDING is now **498**. Do not process that backlog until a later approved recovery pass.
