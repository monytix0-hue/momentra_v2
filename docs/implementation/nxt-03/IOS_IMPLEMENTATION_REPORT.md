# IOS_IMPLEMENTATION_REPORT

SwiftUI Personal sources under `Mobile apps/Momentra_next/Momentra_next/Personal/`:
- PersonalPulseMapper.swift, PersonalAssets.swift, PersonalStory.swift
- PersonalHost.swift (header Create a Moment, gear settings, story player, MyMoney, gated writes, `fullScreenCover` for Quick Add sheets so chrome is covered)
- PersonalPulseLive.swift, PersonalPages.swift
- PersonalSheets.swift (Money / other family Quick Adds, nested Search + 3-col pickers, Wishlist, Add account)
- PersonalChrome.swift (sticky head/foot, one eyebrow, scene art, circular Close, amount chips, mode grid, selectors)
- PersonalTaxonomy.swift, PersonalActivityFilters.swift, PersonalRepository.swift, Data/PersonalAPI.swift

Chrome: `RootShellView` catalogue header and bottom nav. Plus Jakarta TTFs in `Info.plist`. Catalogue SVGs and `ill_*` scenes in `Assets.xcassets`.

This Quick Add pass mirrored last HTML sheet chrome and family bodies:
- Shared `PersonalSheet`: fill `#101b2b`, radius 26, ~88% height, one `PERSONAL / MOMENTRA`, scene art, circular Close, sticky Save
- Money family title + 4-col catalogue mode grid; prompt, `Amount · {currency}`, amount chips, live account selector, `+ Add account`, Category/Subcategory, When, sticky Save
- My day / Make a plan / Life & memories family titles + 3-col mode grids
- Add account title `A place for your money`
- Production accounts stay live/empty; DEBUG fixture may still seed `Bank · ₹24,500`
- Gated writes stay fail closed

| Item | Android | iOS source |
|---|---|---|
| HTML chrome + catalogue nav | Present | Present |
| Quick Add sheet chrome | Device recaptured | Source mirrored |
| Live mapping | Present | Present |
| hide-balances pass-through | Present | Present |
| Pay bill / budgets / bills | Gated 404 | Gated 404 |
| Ask Momentra | Fail-closed | Fail-closed |

**Mac compile / simulator / visual: NOT_EXECUTED.** Source presence is not functional parity. iOS visual PASS is not claimed.
