# P3.4 Remaining Advance / Allocation Contracts

## Frozen commands

| Command | Template | Implemented |
|---|---|---|
| CollectMoney | JT_COLLECTION | Yes (single obligation) |
| PaySomeone | JT_PAYMENT | Yes (single obligation) |
| RecordCustomerAdvance | JT_ADVANCE_IN | **No** |
| AllocateAdvance | (allocation; FX diff blocked) | **No** |
| RecordClientCollection | JT_COLLECTION | **No** (campaign) |

## Advance accounting (design-only)

Customer advances are **not** sales revenue. Supplier advances are **not** purchase expense.

Nine system accounts today: CASH, BANK, AR, AP, SALES, COGS, EXPENSE, EQUITY, SUSPENSE.

| Need | Gap |
|---|---|
| Customer advance liability | No dedicated liability code; EQUITY/SUSPENSE misuse forbidden |
| Supplier advance asset | No dedicated asset code |
| Cash on receipt | JT_ADVANCE_IN implies cash in without revenue |
| Allocate without duplicate cash | AllocateAdvance: no new cash; apply to obligation |

## Multi-obligation allocation

Freeze assigns allocations table + AllocateAdvance. Automatic oldest-first **not** authorized. User-selected vs automatic ordering unresolved. Unallocated remainder / overpayment → advance treatment unresolved.

## Closure dependencies for `business-v1-p3-4-complete`

1. Advance account mapping product decision (or AMD-FIN-002)  
2. RecordCustomerAdvance + AllocateAdvance implementation  
3. Multi-obligation allocation rules  
4. Funding controls decision (optional for collect; material for pay)  
5. Corrections remain P3.7  

Current checkpoint: **settlement-foundation only**.
