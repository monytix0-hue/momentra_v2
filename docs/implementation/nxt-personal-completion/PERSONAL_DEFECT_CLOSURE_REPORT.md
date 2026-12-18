# PERSONAL_DEFECT_CLOSURE_REPORT

**Program:** NXT Personal Completion (resume from NXT-03.2F)  
**HEAD at start:** `f5799b2c`  
**Committed:** no  
**Push:** not performed  
**NXT-04:** not started

## C — Historical S1 / S2

| Defect | Root cause | Fix | Verification |
|---|---|---|---|
| S1 Life Operations returns 409 | `assertNoActivePersonalSystem` keyed off moment-type category while the S1 path created FUTURE_BUILDING with the first PERSONAL type (often LIFE_OPERATIONS). Second create collided on category, not life-system. | Assert uniqueness on `personalSetup.systemCode` via `life_system_setup`, with category fallback only for moments that have no setup. S1 test now picks types per system. | `npx tsx --test tests/personal-s1-slice.test.ts tests/personal-s2-slice.test.ts` — **10/10 PASS** on isolated `127.0.0.1:55432`. Evidence: `evidence/tests/s1-s2-pass.log` |
| S2 life score `null !== 0` | `honestEmptyLife` returned `score: null` for EMPTY_SUPPORTED empties. Acceptance contract expects confirmed zero. | `honestEmptyLife.score = 0`. | Same S2 suite PASS (`GET /personal/life` score 0). |

Assertions were not weakened.

## Native defects closed in source (device re-verify BLOCKED)

| Defect | Fix |
|---|---|
| Sequential Pay bill duplicate (two 800 BILL_PAYMENT) | Keep confirmed idempotency key until sheet close; block `startWrite` while `successId` set; disable Save after confirm (Android + iOS). |
| Blank refund amount rejected | `amountOk` / `personalAmountOk` treat blank as valid when `allowZero`. |
| Refund targets first EXPENSE row | Prefer title/merchant match, else latest non-void expense / pay-bill row. |
| MyMoney Spent mixes currencies / ignores refunds | Primary-currency filter; include Pay bill; subtract Refund; void excluded. |
| Missing Saved banner / re-submit after success | Save label becomes `Saved`; button disabled until mode change / close rotates idem. |
| `paymentExpenseId` ignored in resource extraction | Prefer `paymentExpenseId` after `expenseId`. |

## C1 — Requirement classification

| Requirement | Classification |
|---|---|
| Category-specific budgets | MISSING_SCHEMA |
| Subcategory-specific budgets | MISSING_SCHEMA |
| Bill recurrence | MISSING_SCHEMA |
| Bill reminders | MISSING_SCHEMA |
| Expense amount correction | APPROVED_DEFERRED (classification patch only on HEAD) |
| Savings / financial goal contribution ledger | APPROVED_DEFERRED (milestones remain informational) |
| Budget / bill / goal CRUD (supported fields) | IMPLEMENTED |
| Bill mark-paid with account association | IMPLEMENTED (native duplicate guard added) |

No new migrations introduced.

## Remaining native gaps (carry forward)

- Concurrent mark-paid on device `NOT_EXECUTED` (device fingerprint lock)
- Pulse remaining first-budget ordering
- Goal amount/currency persistence + edit/archive navigation
- Cached offline UI / timeout session loss
- Accounts list balance display
- iOS compile / simulator / device `NOT_EXECUTED` (no macOS)
