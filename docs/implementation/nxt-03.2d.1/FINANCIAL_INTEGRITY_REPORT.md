# FINANCIAL_INTEGRITY_REPORT

**Package:** NXT-03.2D.1  
**Scope:** isolated recovery clone  
**Worker writes to finance or Activity:** none observed

## Before rehearsal

| Record | Count / hash |
|---|---|
| Expenses | 74 |
| Non-refund expenses | 66 |
| Refund rows | 8 |
| Voided expenses | 13 |
| Financial accounts | 71 |
| Financial movements | 4 posted |
| Account hash | `05cfbf11efc36cc1e60423e0b528fba4` |
| Account opening-balance hash | `094dbcfa7dfe63580b7641c772aa5143` |
| Expense hash | `c84aea69189d16310c1ea2c680a25a78` |
| Movement hash | `b8d936d201f366ee3575fab62372413f` |
| Activity hash | `99e8334cd06bb1e00053257a01833f84` |
| Refunds missing original | 0 |
| Posted Personal non-refund without account | 0 |
| Duplicate Activity `(user_id, source_event_id)` | 0 |
| Outbox | 498 PENDING |
| Consumer state | empty |

Expense hash method: `md5(string_agg(expense_id || financial_account_id || status || amount || reversed_expense_id))`.  
Account hash method includes owner, type, status, currency. Opening-balance hash includes `opening_balance`.

Evidence: `evidence/finance/01_*`, `evidence/sql/01_*`.

## After wave 1, full drain, retry, and Business probe

| Check | After |
|---|---|
| Expenses | 74 |
| Refund rows | 8 |
| Accounts | 71 |
| Movements | 4 |
| Account hash | unchanged |
| Expense hash | unchanged |
| Movement hash | unchanged |
| Activity hash | unchanged |
| Opening-balance hash | unchanged |
| Refund association | 0 missing originals |
| Account association | 0 posted Personal expenses without account |
| Duplicate Activity | 0 |

Evidence: `evidence/finance/03_wave1_*`, `evidence/finance/04_expand_*`, `evidence/finance/05_retry_*`, `evidence/finance/06_clone_final_*`, `evidence/sql/04_expand_*`, `evidence/sql/05_retry_activity_hash.txt`, `evidence/sql/06_clone_final_activity_hash.txt`.

## Recovery did not

- Create additional expenses
- Create additional refunds
- Change financial account associations
- Repeat financial effects
- Duplicate Activity
- Change opening balances or movement amounts

The projection worker verified existing Activity and acknowledged. It did not INSERT or UPDATE `projection.recent_activity`.

## Ownership

Personal Activity rows used for verification are keyed by the event actor. Pre-existing Group invite-redeem Activity is stored for the joining member (`GROUP_MEMBER_JOINED` 50 mismatches versus invite actor). That census was unchanged by rehearsal.

Business probe on the clone returned 501 / 501 and left the expense hash unchanged.

## Original database

After restore, original expense hash remained `c84aea69189d16310c1ea2c680a25a78` with 74 expenses and 71 accounts. Original finance was not processed.
