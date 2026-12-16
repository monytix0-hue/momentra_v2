# NATIVE_PROTOTYPE_PARITY_REPORT

**Package:** NXT-03.2E  
**Visual authority:** Personal V4.5 HTML  
**Android:** `Mobile apps/APK_NXT`  
**iOS:** `Mobile apps/Momentra_next`  
**WebView:** not used  
**Layouts redesigned:** no

## Binding V4.5 surfaces

| Surface | Android evidence | iOS source |
|---|---|---|
| Personal Pulse money card | `50_personal.png`, `71_pulse.png` | Pulse composition preserved in `PersonalHost.swift` |
| Coming Up | Make a little plan / Nothing scheduled | Same Plan / Important date mapping retained |
| MyMoney | `51_explore.png`, `54_mymoney.png`, `59_mymoney.png` | `PersonalPages.swift` MyMoney home; remaining mapping lives in repository |
| Budgets tile / master4 | `55_budgets.png` | `PersonalMasterPlanningSheet` |
| Bills tile / master4 | `60_bills.png` | `PersonalMasterPlanningSheet` |
| Quick Add Money group | `63_money_group.png`, `75_money_group.png` | Money family list includes Pay bill |
| Pay bill sheet | `76_pay_bill.png` | Pay bill write ungated in `PersonalHost.swift` |
| Make a plan group | `68_plan_group.png` | Plan family list includes New goal |
| New goal sheet | `69_new_goal.png` | Target fields posted from existing generic draft |

## Empty / loading / error

Pulse loading captured in `48_relaunch.png`. Production load errors appeared as `budgets HTTP 404`, `bills HTTP 404` and `goals HTTP 404`. Master empty copy on device: `No spending plan` and `No upcoming bills`.

## Data source

Native planning lists and remaining labels bind to live routes when those routes return data. The installed debug APK talks to production HTTPS, so planning lists were empty. Isolated API dump remains the authoritative planning evidence. Preview fixture copy stays on the preview path.

## Gaps

- Device Save was not posted, because production planning writes were out of isolated scope and full native backend E2E remains NXT-03.2F.
- iOS screens were not compiled or captured.
- Unrelated dirty iOS `PersonalPages.swift` MoneyFormat change is outside this package allowlist.
