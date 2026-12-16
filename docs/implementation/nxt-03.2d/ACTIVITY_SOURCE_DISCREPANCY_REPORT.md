# ACTIVITY_SOURCE_DISCREPANCY_REPORT

**Package:** NXT-03.2D  
**Question:** Why did earlier reports say life-expense did not populate `recent_activity`, while the latest report says current Personal Activity comes from in-transaction life-expense writes?

## Resolution

The two statements describe **different repository states**, not two simultaneous truths.

| Time | Source inspected | `recent_activity` write in life-expense | Evidence |
|---|---|---|---|
| NXT-03 / NXT-03.1 | Live Personal life-expense path then in use | **Absent.** `rg recent_activity` on life-expense: no match | `docs/implementation/nxt-03.1/ACTIVITY_PROJECTION_ROOT_CAUSE_REPORT.md` L47–57; disposable owner had 4 expenses and 0 Activity rows |
| NXT-03.2 repair | Live `backend/api/src/modules/personal/life-expense.ts` after approved same-transaction Activity repair | **Present.** Create/refund insert; edit/void update | `docs/implementation/nxt-03.2/ACTIVITY_PROJECTION_IMPLEMENTATION_REPORT.md` |
| NXT-03.2A checkpoint `3c0b3e49` | First git tracking of `backend/api/.../life-expense.ts` | **Present.** `writeExpenseActivity` at L249–277, create L524, edit L661, refund L777, void L825/L856 | `git show 3c0b3e49:backend/api/src/modules/personal/life-expense.ts`; blame on those lines is `3c0b3e49` |
| NXT-03.2C | Same repaired life-expense, worker runtime recovered | **Present.** Workers still ACK-only | `docs/implementation/nxt-03.2c/ACTIVITY_PROJECTION_DEPENDENCY_REPORT.md` |
| NXT-03.2D checkpoint `7d2e1aeb` | HEAD after 03.2C | Same repaired writes remain | `evidence/checkpoint/03_head_life_expense_activity_writes.txt` |

NXT-03.1 also recorded the then-current fact that starting workers would not populate Personal life-expense Activity, because the projection worker only ACKs. That worker fact is still true. The command-side write fact changed in NXT-03.2.

## Why HEAD looked empty in NXT-03.1

- Initial commit `2c2ac653` did not contain `backend/api`. Live API files were later untracked working-tree sources.
- NXT-03.1 inspected that then-live life-expense path and found no `recent_activity` insert.
- NXT-03.2 implemented the PMA-style same-transaction write on the live API.
- NXT-03.2A checkpoint `3c0b3e49` committed that repaired `life-expense.ts`, including Activity writes.
- Moment expense `finance.createExpense` and `personal-income.ts` already wrote `EXPENSE_RECORDED` / `INCOME_RECORDED` in-transaction. Those writers were never the missing life-expense path.

## What did not change

- `GET /v1/personal/activity` still reads `projection.recent_activity`.
- Projection worker still logs `consumer_ack_bounded` and does not insert Activity.
- Unique identity remains `uq_recent_activity__user_event (user_id, source_event_id)`.
- Historical owner expenses that were posted before the 03.2 repair were not backfilled. Backfill remains unapproved.

## Current executed tests

NXT-03.2 backend suite already asserted that a disposable life-expense write creates one `EXPENSE_RECORDED` row and that GET returns `recentActivityId` (`backend/api/tests/nxt-03.2-personal-backend.test.ts` L167–190). NXT-03.2C reconfirmed Activity row counts stayed unchanged after duplicate worker delivery. Those tests prove the repaired command path. They do not prove worker Activity projection.

NXT-03.2D re-executes the command path on a new isolated database. See later 03.2D verification reports.
