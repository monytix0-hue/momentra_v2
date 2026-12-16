# FINANCIAL_ACCOUNT_ROOT_CAUSE_REPORT

**Workstream verdict**

| Gate | Result |
|---|---|
| Native request construction | **PASS** — selected UUID is required and always sent |
| Backend financial account correctness | **FAIL** — HEAD rejects `financialAccountId` and would persist Primary Cash if the field were omitted |
| End-to-end selected-account association | **FAIL** — a current native POST cannot succeed against HEAD |

Financial correctness is **not** claimed. The selected account is not associated with the recorded transaction on the live HEAD API.

## Trace

### 1. Native account picker

DEBUG gallery Expense sheet shows the fixture selector `Bank · ₹24,500` (`18_gallery_expense.png`). Nested picker title is `Choose account` with Search and Bank / Cash / Card tiles (`19_gallery_account_picker.png`). Production uses live `GET /v1/financial-accounts`. Disposable GET returned two accounts and **no balance fields**:

- `008e7b98-49cf-4c3d-a582-78a16028a9d5` NXT03 Bank BANK
- `e225295c-237c-4eca-8a19-c4635f04d9cd` Primary Cash CASH

SQL `opening_balance` is `0.0000` on both. Balance-effect verification cannot be claimed from the accounts DTO.

### 2–4. Selected state and request construction

Android `PersonalRepository.createExpense` refuses a missing UUID (`accountUuidOk`) and always writes `financialAccountId` (`PersonalRepository.kt` L140–154). Income and movement use the same fail-closed UUID rule (L182–212). Host submit also requires `accountUuidOk(expense.accountId)` (`PersonalHost.kt` L442).

iOS `PersonalRepository.createExpense` refuses `accountId.count < 32` and always sets `body["financialAccountId"]`. Income and movement match (`PersonalRepository.swift` L135–181).

Native clients no longer omit the selected id and no longer substitute a default account.

### 5. API request schema

HEAD `createPersonalLifeExpenseSchema` is `.strict()` and omits `financialAccountId` (`backend/api/src/modules/personal/life-expense.ts` L36–52).

Disposable probe POST with `financialAccountId` at 11:49 IST:

```json
{"code":"VALIDATION_FAILED","message":"This form sent a field the server doesn't accept: financialAccountId."}
```

HTTP 400. Expense count for the NXT-03 owner remained **4**. The schema gate fired before insert.

### 6–7. Validation and service execution

If the field is omitted, HEAD `createPersonalLifeExpense` calls `resolveUserAccount(client, ctx, currencyCode, null)` (L294). `resolveUserAccount` with a null id selects or creates `Primary Cash` (`financial-account.ts` L57–74). `payment_source` is stored separately from `body.paymentSource`.

Earlier NXT-03 curl omitted `financialAccountId`, so writes succeeded on Primary Cash while `payment_source` held the selected Bank UUID. Current SQL:

| Expense | payment_source | financial_account_id |
|---|---|---|
| Coffee corrected | `008e7b98-…` NXT03 Bank | `e225295c-…` Primary Cash |
| RefundLunch ×2 | empty | Primary Cash |
| VoidTaxi VOIDED | empty | Primary Cash |

HEAD refund also calls `resolveUserAccount(..., null)` (`life-expense.ts` L498), so refunds post to Primary Cash rather than the original `financial_account_id`.

Moment-scoped `finance.createExpense` honours `body.financialAccountId` (`finance/service.ts` L279). Personal income honours `financialAccountId` (`personal-income.ts` L92). Movement honours `accountId` (`movement.ts` L32). The life-expense path is the defect.

### 8–10. Persistence, balances, Activity

`finance.expense.financial_account_id` is Primary Cash for every NXT-03 owner row. Opening balances are zero and the accounts DTO has no current balance, so a cash/bank delta cannot be observed from GET accounts.

`GET /v1/personal/activity` for the owner is `items: []`. Activity representation of the selected account cannot be inspected on this owner until Activity rows exist.

## Origin

The defect is **backend contract + implementation**, not current native request construction.

- Native: sends the selected UUID; fails closed without one.
- HEAD schema: rejects that UUID.
- HEAD service: if the field is absent, silently uses Primary Cash.
- PMA worktree `life-expense.ts` accepts optional `financialAccountId` and falls back to CASH when omitted. That fallback is incompatible with the NXT-03.1 rule against silent default substitution.

## Native correction already applied (write boundary)

- Android and iOS expense / income / movement refuse a missing account UUID.
- Selected id is always sent.
- No default account substitution on the client.
- Fixture id `fx-bank` is rejected by `accountUuidOk`.

## Backend remediation (approval required; files not edited)

Minimum Personal life-expense correction on `backend/api`:

1. Add **required** `financialAccountId: z.string().uuid()` to `createPersonalLifeExpenseSchema`. Do not make it optional.
2. Call `resolveUserAccount(client, ctx, currencyCode, body.financialAccountId)`.
3. Reject unknown, inactive, or wrong-currency accounts. Do not fall back to CASH.
4. Persist that id on `finance.expense.financial_account_id`. Keep `payment_source` as optional display metadata only.
5. Refund must call `resolveUserAccount(..., row.financial_account_id)`, never `null`.
6. Same-transaction `EXPENSE_RECORDED` insert into `projection.recent_activity` with `financialAccountId` in the payload (see Activity report).
7. Confirmation DTO should return the persisted `financialAccountId`.

PMA optional + CASH fallback must **not** be copied as-is.

## Tests required after approval

- POST with selected Bank UUID → row `financial_account_id` equals Bank, not Primary Cash
- POST missing UUID → 400, no insert
- POST foreign / inactive UUID → 404/400, no insert
- Refund posts to original account
- Repeat Idempotency-Key does not create a second expense
- GET accounts still need a balance field or a separate balance read before claiming balance effects

## Do not

- Silently substitute Primary Cash
- Claim financial PASS from native construction alone
- Post the production-targeting debug APK against `https://api.momentra.tech/`
