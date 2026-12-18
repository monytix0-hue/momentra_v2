# QUICK_ADD_COMPLETE_REGISTRY

Authority: Personal V4.5 HTML + `PersonalScreenCatalog` / `liveQaFamilies` in APK_NXT.

## Add-page families (mounted)

| Family | Modes |
|---|---|
| Money | Expense, Income, Transfer, Save money, Pay bill, Refund, Investment, Add account, Adjust balance |
| My day | Workout, Mood, Sleep, Habit, Recovery, Meditation |
| Make a plan | Plan, Wishlist, New goal, Challenge, Important date |
| Life & memories | Experience, Memory, Connection, Learning, Milestone, Reflection, Gift, Travel, Hobby |

NXT-03.4 Life Ops tab names (Money / Attention / Recovery / Mood / Adjust) map onto these families and related Pulse/Life drilldowns — not a separate fifth Add host.

## Status

- Pay bill sequential duplicate Save: device PASS (prior).
- Concurrent mark-paid: backend PASS — claim-before-expense + TX rollback (no void orphans).
- New goal: Target unit/currency/Complete/Archive source; IME Save footer lift Android+iOS source; device amount Save reverify pending.
- Gated modes without HEAD routes remain fail-closed with copy (Investment, Adjust balance, Plan, etc.).
