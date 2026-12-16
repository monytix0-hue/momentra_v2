# BACKEND_WRITE_ALLOWLIST

**Package:** NXT-03.2A Personal expense and refund financial-account association  
**Published:** 2026-12-16, before any NXT-03.2A backend edit  
**HEAD / checkpoint preserved:** `e43f39ee` (NXT-03.1). NXT-03 `875705d6` and NXT-02 `fe003653` remain.  
**Implementation basis:** `docs/implementation/nxt-03.1/PERSONAL_BACKEND_INTEGRATION_APPROVAL_PACKAGE.md`  
**Related prior repair:** NXT-03.2 working-tree Personal backend repair. This package is the narrower account-association verification and remaining-hole close.  
**Stop rule:** do not integrate V129–V132, do not replay pending outbox events, do not start workers, do not modify Business functionality, do not access production databases.

Backend write authorization is limited to the files in section 2. Dependency files in section 3 are read-only unless a later approval expands the list.

---

## 1. Verified baseline (read-only facts)

| Fact | Evidence |
|---|---|
| Live API is untracked `backend/api` | Working tree `backend/api/`; HEAD has no `life-expense.ts` |
| Disposable Postgres is listening | `127.0.0.1:55432` |
| Approved disposable identity | host `127.0.0.1` or `localhost`, port `55432`, db `momentra_wp_p21_test`, user `momentra_test`, instance `momentra-local-disposable-wp-p21` |
| `MOMENTRA_REQUIRE_TEST_DB=1` forces the disposable URL and never falls back to ordinary `DATABASE_URL` | `backend/api/src/platform/config.ts`; `test-database-safety.ts` |
| Working-tree create schema already requires UUID `financialAccountId` | `life-expense.ts` L38–56 |
| Working-tree create persists the selected owned ACTIVE account | `createPersonalLifeExpense` → `requireOwnedActiveAccount` → `resolveUserAccount` |
| Working-tree refund loads the original `financial_account_id` and rejects a missing original account | `refundPersonalLifeExpense` L731–735 |
| `resolveUserAccount` validates owner + `ACTIVE` + matching currency when an id is truthy | `financial-account.ts` L42–54 |
| `resolveUserAccount` still selects or creates Primary Cash when `accountId` is omitted / `null` / falsey | `financial-account.ts` L57–75 |
| Empty-string selected id is falsey and currently takes the Cash path | `if (accountId)` |
| Life-expense HTTP cannot send `""` because Zod requires a UUID | `createPersonalLifeExpenseSchema` |
| Other finance callers still pass omitted ids as `null` | `finance/service.ts`, `personal-income.ts`, `movement.ts`, `listUserFinancialAccounts` |
| Bill mark-paid refuses a missing account and then calls life-expense with a UUID | `personal-bill.ts` L272–287 |
| Personal expense writes already use `runCommand` + `Idempotency-Key` + ME01 `onReplay` owner check | `router.ts` L1536–1628 |
| Create writes same-transaction Activity `EXPENSE_RECORDED`; refund writes `REFUND_RECORDED` | `life-expense.ts` |
| Pulse spend is updated in-process on create and reversed on refund/void | `bumpPersonalPulseAfterLifeExpense` / `reversePersonalPulseSpendAfterLifeExpense` |
| GET `/v1/financial-accounts` still has no balance field | `FinancialAccountDto` |
| Business remains fail-closed | `/v1/business` → `businessRetiredHttp`; `/v1/biz` inactive → 501 |
| V129–V132 remain unapproved for this tree | `docs/implementation/nxt-03.2/MIGRATION_APPROVAL_PACKAGE.md` |
| Shared outbox PENDING remains unprocessed | `docs/implementation/nxt-03.2/OUTBOX_RECOVERY_APPROVAL_PACKAGE.md` |
| HEAD life-expense omitted-field Cash default was the original defect | `.trail/learnings/2026-12-16-head-life-expense-refuses-financialaccountid-and-resolvingpoint.md` |

Canonical request name: **`financialAccountId`**. Persistence: `finance.expense.financial_account_id`.

Existing vs intended NXT-03.2A contract:

| Behaviour | Working-tree starting point | Intended NXT-03.2A |
|---|---|---|
| POST `/v1/personal/expenses` `financialAccountId` | Required UUID | Keep required UUID |
| Omitted `financialAccountId` | 400; Cash not written | Keep fail-closed |
| Explicit selected account | Validated owner ACTIVE + currency | Keep; never substitute Primary Cash |
| Explicit blank / empty selected id in `resolveUserAccount` | Treated as omitted → Primary Cash | Fail closed |
| Invalid / other-owner / inactive / unknown | 404 | Keep |
| Wrong-currency selected account | 400 | Keep and prove |
| Refund account | Original `financial_account_id` | Keep; fail closed if original missing or no longer owned ACTIVE |
| Create / refund idempotency | `runCommand` | Prove replay does not double-post |
| Cross-user refund | Owner load 404 | Prove |
| Pulse / posted-sum effects | In-process Pulse + expense rows | Prove after expense and refund |

NXT-03.1 rejected PMA optional `financialAccountId` plus Cash fallback on the Personal life-expense route. Omitted-id Cash bootstrap on income, moment-scoped expenses, movement, and account list is **outside this package** unless those callers pass an explicit selected id.

---

## 2. Backend write allowlist

### 2.1 Account association (mandatory for this package)

| File | Intended change |
|---|---|
| `backend/api/src/modules/personal/life-expense.ts` | Keep required UUID `financialAccountId`; persist that id; refund the original account; reject blank selected ids before any Cash path; keep ownership, currency, Pulse, Activity, and `runCommand` behaviour |
| `backend/api/src/modules/finance/financial-account.ts` | When an account id is explicitly provided (including empty string), validate that selected account and never fall through to Primary Cash. Omitted / `null` Cash bootstrap stays for non-life-expense callers that still omit an id |
| `backend/api/tests/nxt-03.2a-personal-account.test.ts` | New disposable acceptance: selected account, omitted/invalid/unknown/cross-user/inactive/wrong-currency, no Cash substitution, Pulse and posted-sum effects, create and refund idempotency, cross-user refund, Business fail-closed |

### 2.2 Explicitly forbidden backend writes

- Any `frds/migrations/**` add, restore, renumber, rewrite, or execute
- `frds/manifest/MIGRATION_ORDER.txt`
- V129–V132 integration
- Worker start, outbox claim, pending-event replay, purge, or acknowledgement
- Business modules, `/v1/biz` runtime flags, `backend/api/src/modules/biz/**`, `platform/business-isolation/**`
- `backend/api/src/modules/finance/service.ts`, `personal-income.ts`, `movement.ts` except a compile break
- `backend/api/src/modules/finance/personal-bill.ts` / `personal-budget.ts` except a compile break on the mark-paid → life-expense path
- `backend/api/src/api/v1/router.ts` unless a missing `onReplay` or route defect is proven
- Native apps, `.env`, Firebase admin JSON, signing keys
- Production / remote databases
- Artificial Activity inserts outside supported financial operations
- Removing omitted-id Cash bootstrap from account list, income, moment expense, or movement

If a compile or test later shows a dependency outside this list, stop and republish the allowlist before editing that file.

---

## 3. Dependency closure (read-only)

### Account validation and ledger

- `resolveUserAccount`, `getAccountType`, `derivePaymentMethodFromAccountType` in `financial-account.ts`
- `finance.financial_account` (`status` CHECK `ACTIVE|INACTIVE|CLOSED|ARCHIVED`; `opening_balance` exists; GET DTO still has no balance)
- `finance.expense`, `finance.personal_expense_context`
- `backend/api/src/modules/personal/life-ops-precision.ts` — `refreshPersonalFinanceSnapshot`
- `backend/api/src/modules/finance/personal-bill.ts` — mark-paid already requires an account and calls `createPersonalLifeExpense`

Balance-effect verification uses existing rows, Pulse widget spend, and posted refund rows. Native clients must not compute balances as a substitute. GET accounts still has no balance field.

### Command, event, Activity, auth

- `backend/api/src/platform/transaction/run-command.ts`
- `backend/api/src/platform/idempotency/store.ts`
- `backend/api/src/platform/events/outbox.ts` — `insertDomainEventAndOutbox`, `insertAudit`
- `backend/api/src/api/middleware/auth.ts` — `ALLOW_DEV_AUTH` only off production
- `backend/api/src/api/v1/router.ts` — Personal expense create / correct / refund / void
- `projection.recent_activity` unique `(user_id, source_event_id)`
- `GET /v1/personal/pulse`, `GET /v1/personal/activity`, `GET /v1/financial-accounts`

### Isolation

- `backend/api/src/platform/database/test-database-safety.ts`
- `backend/api/scripts/wp-p21a-local-db.sh` disposable URL defaults
- Business quarantine mounts: `/v1/business`, `/v1/companies`, `/v1/company/invites`, `/v1/biz`
- Existing regression files: `nxt-03.2-personal-backend.test.ts`, `personal-expense-photo.test.ts`, `financial-account-create.test.ts`, `group-s3-finance.test.ts`, `personal-s1-slice.test.ts`, `personal-s2-slice.test.ts`, `business-local-removal.test.ts`

### Out of this package

- Worker import files under `backend/workers/**`
- Outbox recovery
- Migration restore
- Native E2E
- NXT-04

---

## 4. Docs writes

| Path | Intended change |
|---|---|
| `docs/implementation/nxt-03.2a/**` | Allowlist, implementation and verification report, evidence logs. No secrets. |

---

## 5. Approval gates still in force

1. **Migrations:** do not add, restore, or execute V129–V132 or any other migration. No production migrator.
2. **Existing events:** do not replay, purge, acknowledge, or mutate the current PENDING backlog. Do not start workers.
3. **Business:** no functionality change. Fail-closed behaviour is verification only.
4. **NXT-04:** not started.
5. Stop for review before migration integration and worker recovery.

---

## 6. Proceed / stop

The allowlist matches the NXT-03.2A numbered scope: account association, ownership/currency/balance/idempotency validation, and no silent Cash substitution for an explicitly selected account. Implementation may proceed on the files in section 2 only.
