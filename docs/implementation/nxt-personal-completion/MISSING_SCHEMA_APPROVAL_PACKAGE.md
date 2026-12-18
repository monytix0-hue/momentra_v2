# Missing-schema / API approval package (Personal)

**Status:** Awaiting authorization — do not migrate.  
**Program:** NXT-03.4 Personal Full Closure (continued from 03.3)  
**Date:** 2026-12-18  
**Status unchanged:** awaiting authorization — do not migrate.

## Classification

| Requirement | Approved functional spec | Classification | Notes |
|---|---|---|---|
| Budget categories and subcategories | Personal V4.5 MyMoney / Budgets category pickers | MISSING_SCHEMA | No authorized FRDS columns for budget↔category binding beyond current amount/period fields |
| Bill recurrence | Personal V4.5 Bills recurrence controls | MISSING_SCHEMA | Current `personal.bill` supports due/status/payment only |
| Bill reminders | Personal V4.5 reminder affordances | MISSING_SCHEMA / MISSING_API | Needs schedule + notification contract |
| Expense amount correction | Personal V4.5 edit/correct expense | MISSING_API (or APPROVED_DEFERRED if void+repost only) | Refund/void exist; in-place amount correction not on HEAD |
| Savings / goal contribution ledger | Explicit financial transfers into goals | APPROVED_DEFERRED | Preserve INFORMATIONAL_CHECKIN; milestones drive progress; no contribution ledger |

## Minimum-scope ask (when approved)

1. **Budget taxonomy bind** — optional `category_code` / `subcategory_code` on `personal.budget` (or join table), plus GET/PATCH surface.
2. **Bill recurrence** — recurrence rule + next due computation; no silent bill spawning without command.
3. **Bill reminders** — reminder offsets tied to bill; notification worker contract.
4. **Expense amount correction** — authorized command that preserves audit (correct vs void+repost decision required).
5. **Goal contributions** — remain deferred; do not invent transfers.

## Non-goals

- No V103 / destructive migrations.
- No Group/Business schema in this package.
- No unauthorized apply against disposable or original DBs.

## Continue meanwhile

Unaffected Personal surfaces (Pulse, Quick Adds that already map to HEAD commands, Bills mark-paid, Goals informational lifecycle, Activity, Memory compositions that already load) continue on existing schema.
