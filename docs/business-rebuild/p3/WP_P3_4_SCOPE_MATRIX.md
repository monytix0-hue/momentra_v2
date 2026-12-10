# WP-P3.4 Scope Matrix

Frozen title: **Collections, payments and allocations** (Batch F3).

| Area | Frozen assignment | This batch |
|---|---|---|
| Commands | CollectMoney, PaySomeone, AllocateAdvance (+ related) | **CollectMoney**, **PaySomeone** EXECUTABLE; AllocateAdvance **BLOCKED** |
| Tables | settlement, settlement_allocation (+ obligation/journal) | V117 `biz.settlement`, `biz.settlement_allocation` |
| Templates | JT_COLLECTION, JT_PAYMENT, JT_ADVANCE_IN; JT_FX_DIFFERENCE_BLOCKED | JT_COLLECTION / JT_PAYMENT implemented; advances/FX **BLOCKED** |
| Queries | Eligible sources / outstanding | Runtime eligibility via `assertObligationSettlementEligible` |
| API | Typed `/v1/biz/commands` | Same gateway; no new public routes |
| Permissions | PERM-FIN-POST / finance maps | `SettleObligation` + PERM-FIN-POST |
| Events | MoneyCollected / MoneyPaid | REGISTERED producers |
| Acceptance | AT-CMD-CollectMoney / PaySomeone / Allocate* | Collect/Pay covered; Allocate* deferred |
| Corrections | Reversal/void | **DEFERRED** (P3.7+) |

## Explicitly out of scope

- WP-P3.5 tax engines
- Sales / purchase / inventory posting
- AllocateAdvance / multi-obligation unmatched advances
- Production posting activation
- Opening cash/bank templates (P3.2 residual)
