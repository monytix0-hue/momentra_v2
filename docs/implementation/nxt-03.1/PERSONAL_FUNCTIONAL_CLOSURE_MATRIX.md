# PERSONAL_FUNCTIONAL_CLOSURE_MATRIX

NXT-03.1. Unresolved functionality is not marked PASS.

| Surface | Native composition | Production data | Writes | Visual | Closure |
|---|---|---|---|---|---|
| Pulse | Implemented both platforms | Live GET pulse `widgetPayload` empty; experience totals exist | n/a | Gallery fixture Pulse close to HTML; production Pulse this pass NOT_EXECUTED (unsigned) | PARTIAL |
| Moments | Cards + New Moment sheet | Live GET moments | Create Moment not submitted on device | Gallery Moments PARTIAL vs HTML (progress bars / wishlist rows) | PARTIAL |
| New Moment | Name / Template / Target / Target date / Review | Schema depends on live moments | Not submitted | Extra Template chips vs HTML select | PARTIAL |
| Add hub | Family tiles + shortcuts | n/a | n/a | Gallery Add PARTIAL (DEBUG banner, Smart Capture extra) | PARTIAL |
| Expense sheet | Modes, amount chips, account, category, Save | Live accounts DTO has no balances | Native fail-closed UUID; HEAD 400 on `financialAccountId` | Gallery Expense close to HTML | FUNCTIONAL FAIL on backend |
| Nested account picker | Search + Bank/Cash/Card | Fixture in gallery | n/a | PARTIAL vs HTML nested chrome | PARTIAL |
| Nested category picker | Search + 3-col grid | Live taxonomy | n/a | Native picker opened; HTML capture 07 stayed on Expense with a `cat` sheet peek | PARTIAL |
| Add account | Name / type chips / opening / currencies | POST accounts exists | Not submitted | Native title `A place for your money` vs HTML `Add account` / `Create & select` | PARTIAL + schema note |
| Workout | My day modes, duration, intensity, Save | Observation POST exists | Not submitted | Duration slider missing vs HTML | PARTIAL |
| Activity | Search, type, domain/date/kind chips, cards | Production GET owner `items: []` | n/a | Gallery fixture cards scroll with icon/title/amount/View | FAIL production Activity |
| Week filter | Rolling 7-day `occurredAt` | Source + unit tests | n/a | Chip visible on Activity gallery | PASS source/tests; production Activity empty |
| Life / Live | Life tab; brief Live maps to Life | Live GET life / experience | n/a | Gallery Life truncates Food & / Transpo labels | PARTIAL |
| Memory | Recap, themes, Relive, timeline | Live GET memory | n/a | Gallery Memory PARTIAL (fixture note, 6 activities vs HTML 62) | PARTIAL |
| Story | Relive opens story sheet | Fixture gallery | Save not used as production write | Gallery modal 1/6 Family birthday vs HTML 1/4 “Your captured journey”; last JS `show44` is full-screen player | PARTIAL |
| Budgets | Gated | 404 | Save fail-closed | Prototype composition preserved | NOT READY |
| Bills / Pay bill | Gated | 404 | Save fail-closed | Prototype composition preserved | NOT READY |
| Refund / void | Native commands exist | HEAD routes exist | Device E2E NOT_EXECUTED; HEAD refund defaults Cash | n/a | FAIL backend account + E2E |
| Income / movement | Native UUID fail-closed | HEAD honours account ids | Device E2E NOT_EXECUTED | n/a | Backend account path exists; native E2E not run |
| DEBUG gallery | Recaptured on installed 11:43 APK | PREVIEW_FIXTURE banner | No Save | Gallery references captured | DEBUG only, not production completeness |
| Business | Fail-closed panel | 501 | n/a | n/a | PASS isolation |
| iOS parity | Source mirrored | Mac NOT_EXECUTED | Same request contract | Visual NOT_EXECUTED | SOURCE ONLY |

## Account-to-expense journey

| Step | Result |
|---|---|
| Native selected account UUID required | PASS source |
| Native POST body includes `financialAccountId` | PASS source |
| HEAD accepts field | FAIL 400 |
| Persist selected account | FAIL historical rows on Primary Cash |
| Duplicate submit prevention | Native idempotency key present; device E2E NOT_EXECUTED |
| Balance effects | NOT CLAIMED (no balance DTO; opening 0) |
| Activity refresh | FAIL empty projection |
| Restart persistence | Unsigned Welcome persisted after force-stop; signed-in data persistence NOT_EXECUTED |
| Error recovery | Native surfaces HTTP message; device production error path NOT_EXECUTED |

## Android bind used for gallery recapture

- assembleDebug 11:40 IST, 14 tests, 0 failures
- APK sha256 `e6258887fdc718432118bd9727a426117373d971bc91bccd6ce5b59c68259bef`
- Installed 11:43:54 on A059
- A later disk APK `b61bf9f82dbc1f9174d2d53a160a582b938ec8fc8187014d71928c9b8742423c` at 11:49 was **not** the installed bind. Concurrent Group/Global edits continued after recapture.

NXT-04 is not started.
