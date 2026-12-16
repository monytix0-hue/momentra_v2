# PERSONAL_IMPLEMENTATION_MATRIX

Status vocabulary: **IMPLEMENTED** (native composition present), **PARTIAL** (present with recorded gaps), **GATED** (unsupported backend/route), **NOT_EXECUTED** (device recapture or iOS Mac).

Hosts: Android `Mobile apps/APK_NXT`; iOS `Mobile apps/Momentra_next`. No WebViews. No legacy `apk/` or `momentra/` edits.

| Surface | Android | iOS source | Production route | Notes |
|---|---|---|---|---|
| HTML Personal chrome | IMPLEMENTED | IMPLEMENTED (Mac NOT_EXECUTED) | shell | Logo 48 crop, cyan `+` Create a Moment, Profile catalogue SVG, no Alerts, no Personal QR |
| Bottom nav catalogue | IMPLEMENTED | IMPLEMENTED | shell destinations | Pulse / Moments / Add / Life / Memory; Add 44px cyan circle |
| Gear beside H1 | IMPLEMENTED | IMPLEMENTED | `personalSettings41` | Pulse, Moments, Life, Memory |
| Plus Jakarta | IMPLEMENTED | IMPLEMENTED | fonts | Android `PlusJakartaSans`; iOS PostScript names from bundled TTFs |
| PG-01 Pulse wrap37 | IMPLEMENTED | IMPLEMENTED | GET `/v1/personal/pulse` + experience + activity | Live spend; workout minutes from today's Workout; sleep from Sleep duration; coming up Plan/Important date |
| PG-02 Moments wrap37 | IMPLEMENTED | IMPLEMENTED | GET `/v1/personal/moments` | Distinct journey art; progress only when payload has it |
| PG-03 Add qaGroups | IMPLEMENTED | IMPLEMENTED | none (client hub) | Live families hide Gift/Travel/Hobby; catalogue SVGs; Smart Capture interpret-only |
| PG-04 Life wrap37 | IMPLEMENTED | IMPLEMENTED | GET `/v1/personal/life` + activity | Period filter; 7-bar chart; L236 plural/duration copy |
| PG-05 Memory wrap37 | IMPLEMENTED | IMPLEMENTED | GET `/v1/personal/memory` + activity | Theme tray, recap period, Saved Stories |
| Expense Quick Add | IMPLEMENTED | IMPLEMENTED | POST `/v1/personal/expenses` | HTML sequence; production P[1-8]; selected account id sent when present |
| Nested category/subcategory/account | IMPLEMENTED | IMPLEMENTED | GET categories / accounts | Search + semantic tag overlay |
| Add account | IMPLEMENTED | IMPLEMENTED | POST `/v1/financial-accounts` | `A place for your money` |
| Income / Transfer / Save money | PARTIAL | PARTIAL | POST movements/income | Requires active moment |
| Pay bill / Budgets / Bills | GATED | GATED | `/v1/personal/bills` `/budgets` 404 on HEAD | master4 chrome; save gated |
| Refund / void / PATCH expense | IMPLEMENTED | IMPLEMENTED | POST refund/void; PATCH correct | Success only after confirmed resource id |
| Mood / Workout / Sleep / Recovery / Meditation | IMPLEMENTED | IMPLEMENTED | POST observations | Dedicated sheets |
| Personal settings / prefs / privacy / onboard | IMPLEMENTED | IMPLEMENTED | local prefs + NXT-02 lock | Demo restore omitted on production |
| Ask Momentra | GATED | GATED | no Personal AI command | Fail-closed; no invented narrative |
| Connections | GATED | GATED | no mounted connector | Honest disconnected copy |
| Stories | IMPLEMENTED | IMPLEMENTED | memory projection + live rows | Player + Details/Save/Share/Manage |
| MyMoney module42 | IMPLEMENTED | IMPLEMENTED | accounts + activity | Live/empty; no production fixture amounts |
| Business | FAIL-CLOSED | FAIL-CLOSED | 501 | Unchanged |

DEBUG gallery `Nxt03PersonalReferenceHost` uses `PREVIEW_FIXTURE` only. Production `RootShell` / `RootShellView` pass `previewFixture=false`.

Device visual recapture for this pass: **NOT_EXECUTED** (no adb device). iOS compile/simulator/visual: **NOT_EXECUTED**.
