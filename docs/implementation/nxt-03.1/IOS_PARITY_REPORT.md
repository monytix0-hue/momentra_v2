# IOS_PARITY_REPORT

**Workstream verdict: SOURCE PARITY ONLY — Mac gates NOT_EXECUTED**

Platform: Linux. No macOS compile, simulator or visual run.

## Identifiers

- Bundle: `resolvingpoint.momentra`
- Default API: `https://api.momentra.tech/` (`Info.plist`, `APIClient.swift`)
- Production `previewFixture: false` (`RootShellView.swift` L228)

## Request contract parity

| Contract | Android | iOS |
|---|---|---|
| Expense requires account UUID | `accountUuidOk` + always `financialAccountId` | `accountId.count >= 32` + always `financialAccountId` |
| Missing account | Fail closed, no POST | Fail closed, no POST |
| Income `financialAccountId` | Required | Required |
| Movement `accountId` | Required | Required |
| Expense POST path | `v1/personal/expenses` | `v1/personal/expenses` |
| Activity GET | `v1/personal/activity?limit=100` | same |
| Activity Week | `[today-6, today]` inclusive | same (`PersonalActivityFilters.swift` L69–71) |
| Refund / void | Native commands exist | Source commands exist; Mac E2E NOT_EXECUTED |
| Error recovery | HTTP body message | `PersonalAPI.writeMessage` |
| Financial refresh | reload after write in source | `reload()` in source |

HEAD will 400 a correct native iOS expense POST for the same schema reason as Android. Source parity does not equal backend correctness.

## Composition parity (source)

Story, New Moment, Moments, Life, Memory, Activity cards and Quick Add sheets were updated in `Momentra_next/Personal/*` to follow the same Personal V4.5 authorities as Android. iOS visual comparison was not executed.

## Reproducible macOS verification (not run)

```text
open "Mobile apps/Momentra_next/Momentra_next.xcodeproj"
# scheme Momentra_next, simulator iPhone
xcodebuild -project "Mobile apps/Momentra_next/Momentra_next.xcodeproj" -scheme Momentra_next -destination 'platform=iOS Simulator,name=iPhone 16' build
```

Until that run happens on a Mac:

- Compile: **NOT_EXECUTED**
- Simulator: **NOT_EXECUTED**
- Visual: **NOT_EXECUTED**
- Signed-in expense E2E: **NOT_EXECUTED**

## Week filter

iOS Week is the rolling seven-day `occurredAt` window, matching Android and the saved convention learning.
