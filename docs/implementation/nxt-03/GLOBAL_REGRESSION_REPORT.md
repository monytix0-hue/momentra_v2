# GLOBAL_REGRESSION_REPORT

Checked on Android production session after NXT-03 Personal wiring.

| Check | Result |
|---|---|
| Personal / Group / Business switcher | Present on Pulse/Moments/Add/Life/Memory |
| Business fail-closed | Device `21_business_fail_closed.png`; continuation API 501 BUSINESS_UNAVAILABLE |
| Personal QR | Absent on Pulse dump and screenshots |
| Profile | Opens Global settings hub (`09_production_settings.png`) |
| Application id | `com.example.momentra` unchanged |
| DEBUG fixtures in production | Production Pulse live empty/live sleep, not fixture ₹6,000. `RootShell` `previewFixture = false`. iOS `PersonalHost(..., previewFixture: false)` |
| Global auth | Session remained signed in; settings reachable on the earlier device pass |
| Legacy `apk/` / `momentra/` | Not modified for NXT-03 |
| Backend / migrations | Not modified |
| Production database | Not accessed |

NXT-02 Global screens were not re-walked exhaustively. No Personal change reintroduced a Personal QR. Group remains deferred.

Continuation: A059 disconnected, so Global regression was not re-walked on device this pass. Existing production shots remain the Android evidence.

iOS Global regression: NOT_EXECUTED.
