# PERSONAL_VISUAL_FIDELITY_REPORT

**Workstream verdict: PARTIAL**

HTML authority: `momentra screens/personal/Momentra_Personal_Unified_V4_5.html`  
Capture pipeline: Chrome/Puppeteer 390×844  
HTML captures: `docs/implementation/nxt-03.1/evidence/visual/html/` (14/14 ok)  
Android captures: `docs/implementation/nxt-03.1/evidence/visual/android/` DEBUG NXT-03 gallery on A059, installed APK from 11:43 IST  
iOS visual: **NOT_EXECUTED**

DEBUG gallery is not production completeness. Production signed-in visual this pass was not recaptured because the device was unsigned.

## Compared screens

| Screen | HTML | Android DEBUG | Difference |
|---|---|---|---|
| Pulse | `01_pulse` fixture ₹6,000 / 45 min / 7h 24m / Dinner 18 | `14_gallery_pulse` same values under PREVIEW_FIXTURE banners | Chrome: HTML has Personal/Group/Business + bottom nav; gallery has Back + DEBUG banner. Pulse widgets close. |
| Moments | `02_moments` progress bars, wishlist Family birthday | `15_gallery_moments` journeys; wishlist empty + Add a wish | Progress bars and wishlist rows differ |
| Add | `03_add` family tiles + shortcuts | `17_gallery_add` same tiles + Smart Capture block | Smart Capture extra on native Add; HTML bottom nav present |
| Life | `04_life` ₹680, Food & / Transpo bars, MyMoney ₹55,000, bottom nav | `23_gallery_life` ₹680, truncated Food & / Transpo labels, MyMoney “3 accounts” | Label truncation; fixture money copy differs; DEBUG chrome |
| Memory | `05_memory` 62 activities · 1 milestone, bottom nav | `24_gallery_memory` 6 activities · 0 milestones + fixture note | Counts, fixture copy, DEBUG chrome |
| Expense | `06_expense` Bank · ₹24,500, Save Expense | `18_gallery_expense` same fields | Close. DEBUG banner behind sheet. Save visible above gesture bar |
| Nested category | `07_nested_category` capture stayed mostly on Expense with `cat` sheet | `20_gallery_category_picker` Choose category 3-col grid | Native picker is a full nested sheet; HTML capture did not complete the same grid |
| Nested account | HTML expense selector | `19_gallery_account_picker` Choose account | Search + 3 tiles present |
| Add account | `08_add_account` Name / Account type select / Opening balance / Create & select | `21_gallery_add_account` “A place for your money”, type chips, INR/USD/JPY, schema note, Add account | Composition differs from last HTML Add account sheet |
| Workout | `09_workout` duration slider | `22_gallery_workout` duration 45 + Light/Moderate/Intense | Slider missing; intensity chips extra |
| Activity | `12_activity` icon, title, type · date, amount, View | `27` / `28` same card anatomy after scroll | First gallery frame truncates the Family birthday date; after scroll cards match HTML anatomy. Extra domain/date/kind chips remain the NXT-03 C-07 addition |
| Story | `13_story` modal Your story, lavender card “Your captured journey”, Previous 1/4 Next | `26_gallery_story` lavender card Family birthday, Play/Details/Save/Share, Previous 1/6 Next | Last HTML capture is the intermediate modal. Last JS `show44` is a full-screen player. Native is neither fully |
| New Moment | `14_new_moment` Name / Template select / Target / Target date / Review | `16_gallery_new_moment` same fields plus Template chips | Extra chips; Review present |
| DEBUG gallery list | n/a | `13_gallery`, `29`/`30` scroll | References captured: Pulse, Moments, Add, Life, Memory, QA families |

## Corrections already in source

- New Moment fields Name / Template / Target / Target date / Review
- Story sheet title Your story, lavender card, Previous / n/N / Next
- Activity cards icon + amount + View
- Moments art by type
- Memory Growth / Future icons

## Remaining tracked differences

- Add account HTML vs native “A place for your money”
- New Moment extra Template chips
- Workout duration slider
- Life bar label truncation on A059
- Story HTML capture vs `show44` vs native player controls
- HTML Personal/Group/Business chrome and bottom nav vs DEBUG gallery chrome
- Production signed-in visual this pass NOT_EXECUTED
- iOS visual NOT_EXECUTED
- Concurrent source edits after recapture removed `Nxt03PersonalReferenceHost.kt` from the working tree; gallery evidence is from the installed 11:43 APK, not from a later uninstalled disk APK

Visual COMPLETE is not claimed.
