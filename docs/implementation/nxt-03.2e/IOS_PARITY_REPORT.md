# IOS_PARITY_REPORT

**Package:** NXT-03.2E  
**App:** `Mobile apps/Momentra_next`  
**Compilation:** `NOT_EXECUTED` — no macOS execution  
**Device verification:** `NOT_EXECUTED`

## Source parity with Android

| Behavior | iOS source |
|---|---|
| Budget / bill / goal GET | `PersonalRepository.swift` loads `v1/personal/budgets`, `bills`, `goals` |
| Resource ids | `PersonalAPI.swift` parses `budgetId` and `billId` |
| Pulse remaining | `planningBudgets[0].remainingAmount` maps to `remainingLabel` |
| master4 Budgets / Bills | `PersonalMasterPlanningSheet` live list, Save, Archive/Cancel |
| Pay bill | create bill then mark-paid with selected account |
| New goal | posts `targetAt` and optional `targetAmount` |
| Preview isolation | preview fixture returns empty planning records and blocks Save |
| Unsupported collections | Subscriptions / Loans / Investments stay gated |

## Not claimed

- Xcode compile
- Simulator or device run
- Screenshot comparison from an iOS device

## Out of allowlist

Dirty `PersonalPages.swift` MoneyFormat replacements are unrelated to this package and remain uncommitted.
