# PERSONAL_SCREEN_STATE_REGISTRY

Counts are **not additive** with Master 191 or Layer C 420.

Authorities: Master Unified V1.7, Personal Unified V4.5 HTML last overrides, Global App States V1.4, approved Personal functional specifications.

NXT-03 brief **Live** maps to Personal V4.5 **Life** (`life=` wrap37).

Inventory JSON: `docs/implementation/nxt-03/evidence/personal_inventory.json`.

Visual verdict after the HTML-parity source rewrite: **PARTIAL**. Android device recapture and iOS visual remain **NOT_EXECUTED** until a device and macOS run. Pixel COMPLETE is not claimed.

## HTML last-override pages

| ID | Title (last override) | Locator | Offset |
|---|---|---|---|
| PG-01 | Life in motion. | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html pulse= wrap37` | 122481 |
| PG-02 | Moments / Your journeys, big and small. | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html momentPage wrap37(mom37)` | 128425 |
| PG-03 | Capture your life. | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html addPage qaGroups` | 74187 |
| PG-04 | Your Life | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html life= wrap37 period Today/Week/Month/Year` | 125173 |
| PG-05 | Memory | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html memory= wrap37` | 127279 |

Inventory JSON still records PG-02 title from an earlier override (`Things worth living for.`). Last HTML assignment is wrap37(mom37) **Moments**.

## Quick Add families (29 tiles)

### Money
Subtitle: Spend, receive and save
Locator: `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaGroups`

| Action | Locator |
|---|---|
| Expense | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Expense)` |
| Income | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Income)` |
| Transfer | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Transfer)` |
| Save money | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Save money)` |
| Pay bill | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Pay bill)` |
| Refund | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Refund)` |
| Investment | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Investment)` |
| Add account | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Add account)` |
| Adjust balance | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Adjust balance)` |

### My day
Subtitle: Move, rest and reflect
Locator: `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaGroups`

| Action | Locator |
|---|---|
| Workout | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Workout)` |
| Mood | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Mood)` |
| Sleep | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Sleep)` |
| Habit | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Habit)` |
| Recovery | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Recovery)` |
| Meditation | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Meditation)` |

### Make a plan
Subtitle: Things you want to do
Locator: `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaGroups`

| Action | Locator |
|---|---|
| Plan | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Plan)` |
| Wishlist | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Wishlist)` |
| New goal | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(New goal)` |
| Challenge | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Challenge)` |
| Important date | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Important date)` |

### Life & memories
Subtitle: Things worth remembering
Locator: `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaGroups`

| Action | Locator |
|---|---|
| Experience | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Experience)` |
| Memory | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Memory)` |
| Connection | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Connection)` |
| Learning | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Learning)` |
| Milestone | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Milestone)` |
| Reflection | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Reflection)` |
| Gift | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Gift)` |
| Travel | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Travel)` |
| Hobby | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html qaTile entry(Hobby)` |

Shortcuts: Expense, Workout, Add account — locator `momentra screens/personal/Momentra_Personal_Unified_V4_5.html Quick shortcuts`.

Smart Capture: placeholder `Spent 450 on dinner`, action `Interpret & review`, auto_post `False` — locator `momentra screens/personal/Momentra_Personal_Unified_V4_5.html Smart Capture Interpret & review`.

## Sheets / nested pickers

| ID | Function / locator | Offset |
|---|---|---|
| SH-expense | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html entry Expense` | 60962 |
| SH-addAccount | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html addAccount A place for your money` | 81871 |
| SH-picker34 | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html picker34` | 104839 |
| SH-myMoney | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html myMoney / module42 Money` | 148381 |
| SH-activity | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html activity Activity center search4+type4` | 133548 |
| SH-record4 | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html record4 Activity details` | 132818 |
| SH-accounts4 | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html accounts4` | 134825 |
| SH-master4 | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html master4 Budgets/Bills/Subscriptions/Loans` | 135178 |
| SH-report4 | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html report4` | 135983 |
| SH-inbox | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html inbox Money inbox` | 90967 |
| SH-decision | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html decision Can I make this happen?` | 49934 |
| SH-story | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html story` | 65878 |
| SH-newMoment | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html newMoment Create a Moment` | 136634 |
| SH-reviewMoment4 | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html reviewMoment4` | 137204 |
| SH-detail | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html detail` | 113564 |
| SH-wish | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html wish` | 53206 |
| SH-domain35 | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html domain35 / open42` | 112117 |
| SH-prefs4 | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html prefs4` | 138888 |
| SH-privacy4 | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html privacy4` | 139532 |
| SH-connections4 | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html connections4` | 138272 |
| SH-actions4 | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html actions4` | 138642 |

## Expense capture sequences

HTML first-viewport capture sequence:
1. What did you buy? (optional)
2. Amount +100/+200/+500/+1000 Clear
3. Account
4. Category picker34
5. Subcategory
6. Date Today/Yesterday/Custom
7. impact card
8. More details Link to Moment + Notes
9. Save Expense

NXT-03 production labels mapped onto V4.5 fields:
1. Description
2. Amount
3. Category
4. Subcategory
5. Paid from (HTML Account)
6. When (HTML Date)
7. Compact impact
8. More details

HTML visual-only categories vs production `P[1-8]` / `P[1-8].[1-6]`: production pickers use Personal taxonomy. HTML Food & Dining labels remain DEBUG fixture only.

## Activity filters

- HTML Activity center: search `search4`, type select `type4 All + recorded types` — locator `momentra screens/personal/Momentra_Personal_Unified_V4_5.html activity=function Activity center`
- Memory chips (HTML): All, Money, Fitness, Recovery, Time, Growth, People, Experiences, Future
- NXT-03 / DOCX ch.26 domain: All / Money / Lifestyle / Relationships / Future
- Date: Today / Yesterday / Week / Month / Year
- Kind: Expenses / Experiences / Mood / Learning / Investments / Milestones
- Binding: PMA C-07: proposal, not already on V4.5 Activity center. NXT-03 item 10 requests this taxonomy; implemented as additional filters without removing HTML search+type select.

## Master 191 Personal rows (18)

Source: `docs/audit/a01-a04/screen_registry_191_from_master_v1_7.csv`. These are design/test locators, not production routes.

| screenId | Category | Title | When shown |
|---|---|---|---|
| `personal-empty-Pulse` | Personal · First use | Pulse · First use | Personal workspace has no records for this surface |
| `personal-empty-Moments` | Personal · First use | Moments · First use | Personal workspace has no records for this surface |
| `personal-empty-Add` | Personal · First use | Quick Adds · First use | Personal workspace has no records for this surface |
| `personal-empty-Life` | Personal · First use | Life · First use | Personal workspace has no records for this surface |
| `personal-empty-Memory` | Personal · First use | Memory · First use | Personal workspace has no records for this surface |
| `personal-record-accounts` | Personal · Record states | No accounts yet | Authorized Personal collection is empty |
| `personal-record-expenses` | Personal · Record states | No expenses recorded | Authorized Personal collection is empty |
| `personal-record-income` | Personal · Record states | No income recorded | Authorized Personal collection is empty |
| `personal-record-bills` | Personal · Record states | No upcoming bills | Authorized Personal collection is empty |
| `personal-record-budgets` | Personal · Record states | No spending plan | Authorized Personal collection is empty |
| `personal-record-goals` | Personal · Record states | No personal goals | Authorized Personal collection is empty |
| `personal-record-plans` | Personal · Record states | No upcoming plans | Authorized Personal collection is empty |
| `personal-record-habits` | Personal · Record states | No habits tracked | Authorized Personal collection is empty |
| `personal-record-activity` | Personal · Record states | No activity recorded | Authorized Personal collection is empty |
| `personal-record-workouts` | Personal · Record states | No workouts recorded | Authorized Personal collection is empty |
| `personal-record-sleep` | Personal · Record states | No sleep history | Authorized Personal collection is empty |
| `personal-record-memories` | Personal · Record states | No memories saved | Authorized Personal collection is empty |
| `personal-record-wishlist` | Personal · Record states | Your wishlist is empty | Authorized Personal collection is empty |

## Layer C Personal-related rows (61 of 420)

Source: `docs/implementation/nxt-01/evidence/layer_c_enumeration.json`. Expanded 420 total is not added to 191.

| screenId | state_kind | prototype_source | title | from |
|---|---|---|---|---|
| `onIntroPersonal` | screen | Global V1.4 | 02 · Your everyday life | csv_191 |
| `personal-empty-Pulse` | screen | Personal V4.5 | Pulse · First use | csv_191 |
| `personal-empty-Pulse` | empty | Personal V4.5 | Pulse · First use | html_keyword+csv |
| `personal-empty-Pulse` | sheet | Personal V4.5 | Pulse · First use | html_keyword+csv |
| `personal-empty-Pulse` | nested | Personal V4.5 | Pulse · First use | html_keyword+csv |
| `personal-empty-Pulse` | modal | Personal V4.5 | Pulse · First use | html_keyword+csv |
| `personal-empty-Pulse` | picker | Personal V4.5 | Pulse · First use | html_keyword+csv |
| `personal-empty-Moments` | screen | Personal V4.5 | Moments · First use | csv_191 |
| `personal-empty-Moments` | empty | Personal V4.5 | Moments · First use | html_keyword+csv |
| `personal-empty-Moments` | sheet | Personal V4.5 | Moments · First use | html_keyword+csv |
| `personal-empty-Moments` | nested | Personal V4.5 | Moments · First use | html_keyword+csv |
| `personal-empty-Moments` | modal | Personal V4.5 | Moments · First use | html_keyword+csv |
| `personal-empty-Moments` | picker | Personal V4.5 | Moments · First use | html_keyword+csv |
| `personal-empty-Add` | screen | Personal V4.5 | Quick Adds · First use | csv_191 |
| `personal-empty-Add` | empty | Personal V4.5 | Quick Adds · First use | html_keyword+csv |
| `personal-empty-Add` | sheet | Personal V4.5 | Quick Adds · First use | html_keyword+csv |
| `personal-empty-Add` | nested | Personal V4.5 | Quick Adds · First use | html_keyword+csv |
| `personal-empty-Add` | modal | Personal V4.5 | Quick Adds · First use | html_keyword+csv |
| `personal-empty-Add` | picker | Personal V4.5 | Quick Adds · First use | html_keyword+csv |
| `personal-empty-Life` | screen | Personal V4.5 | Life · First use | csv_191 |
| `personal-empty-Life` | empty | Personal V4.5 | Life · First use | html_keyword+csv |
| `personal-empty-Life` | sheet | Personal V4.5 | Life · First use | html_keyword+csv |
| `personal-empty-Life` | nested | Personal V4.5 | Life · First use | html_keyword+csv |
| `personal-empty-Life` | modal | Personal V4.5 | Life · First use | html_keyword+csv |
| `personal-empty-Life` | picker | Personal V4.5 | Life · First use | html_keyword+csv |
| `personal-empty-Memory` | screen | Personal V4.5 | Memory · First use | csv_191 |
| `personal-empty-Memory` | empty | Personal V4.5 | Memory · First use | html_keyword+csv |
| `personal-empty-Memory` | sheet | Personal V4.5 | Memory · First use | html_keyword+csv |
| `personal-empty-Memory` | nested | Personal V4.5 | Memory · First use | html_keyword+csv |
| `personal-empty-Memory` | modal | Personal V4.5 | Memory · First use | html_keyword+csv |
| `personal-empty-Memory` | picker | Personal V4.5 | Memory · First use | html_keyword+csv |
| `personal-record-accounts` | screen | Personal V4.5 | No accounts yet | csv_191 |
| `personal-record-accounts` | empty | Personal V4.5 | No accounts yet | html_keyword+csv |
| `personal-record-expenses` | screen | Personal V4.5 | No expenses recorded | csv_191 |
| `personal-record-expenses` | empty | Personal V4.5 | No expenses recorded | html_keyword+csv |
| `personal-record-income` | screen | Personal V4.5 | No income recorded | csv_191 |
| `personal-record-income` | empty | Personal V4.5 | No income recorded | html_keyword+csv |
| `personal-record-bills` | screen | Personal V4.5 | No upcoming bills | csv_191 |
| `personal-record-bills` | empty | Personal V4.5 | No upcoming bills | html_keyword+csv |
| `personal-record-budgets` | screen | Personal V4.5 | No spending plan | csv_191 |
| `personal-record-budgets` | empty | Personal V4.5 | No spending plan | html_keyword+csv |
| `personal-record-goals` | screen | Personal V4.5 | No personal goals | csv_191 |
| `personal-record-goals` | empty | Personal V4.5 | No personal goals | html_keyword+csv |
| `personal-record-plans` | screen | Personal V4.5 | No upcoming plans | csv_191 |
| `personal-record-plans` | empty | Personal V4.5 | No upcoming plans | html_keyword+csv |
| `personal-record-habits` | screen | Personal V4.5 | No habits tracked | csv_191 |
| `personal-record-habits` | empty | Personal V4.5 | No habits tracked | html_keyword+csv |
| `personal-record-activity` | screen | Personal V4.5 | No activity recorded | csv_191 |
| `personal-record-activity` | empty | Personal V4.5 | No activity recorded | html_keyword+csv |
| `personal-record-workouts` | screen | Personal V4.5 | No workouts recorded | csv_191 |
| `personal-record-workouts` | empty | Personal V4.5 | No workouts recorded | html_keyword+csv |
| `personal-record-sleep` | screen | Personal V4.5 | No sleep history | csv_191 |
| `personal-record-sleep` | empty | Personal V4.5 | No sleep history | html_keyword+csv |
| `personal-record-sleep` | story | Personal V4.5 | No sleep history | html_keyword+csv |
| `personal-record-memories` | screen | Personal V4.5 | No memories saved | csv_191 |
| `personal-record-memories` | empty | Personal V4.5 | No memories saved | html_keyword+csv |
| `personal-record-wishlist` | screen | Personal V4.5 | Your wishlist is empty | csv_191 |
| `personal-record-wishlist` | empty | Personal V4.5 | Your wishlist is empty | html_keyword+csv |
| `state-loadPersonal` | screen | Master V1.7 | Personal loading skeleton | csv_191 |
| `state-loadPersonal` | loading | Master V1.7 | Personal loading skeleton | html_keyword+csv |
| `state-loadPersonal` | skeleton | Master V1.7 | Personal loading skeleton | html_keyword+csv |

## HTML functions enumerated

122 named functions extracted from Personal V4.5.

| Function | Locator |
|---|---|
| `accountInline` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function accountInline` |
| `accountPick34` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function accountPick34` |
| `accounts4` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function accounts4` |
| `actions4` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function actions4` |
| `activity` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function activity` |
| `add` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function add` |
| `addAccount` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function addAccount` |
| `addPage` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function addPage` |
| `ask` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function ask` |
| `back42` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function back42` |
| `build44` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function build44` |
| `calc` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function calc` |
| `captureDraft` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function captureDraft` |
| `catIcon` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function catIcon` |
| `chips` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function chips` |
| `choose` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function choose` |
| `chooseTax` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function chooseTax` |
| `chosen` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function chosen` |
| `closeAll34` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function closeAll34` |
| `closeSheet` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function closeSheet` |
| `commitAccount` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function commitAccount` |
| `commitTax` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function commitTax` |
| `confirmRecord` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function confirmRecord` |
| `connections4` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function connections4` |
| `contextPreview` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function contextPreview` |
| `copy44` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function copy44` |
| `create34` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function create34` |
| `decision` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function decision` |
| `detail` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function detail` |
| `dismissRecord` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function dismissRecord` |
| `domain35` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function domain35` |
| `draw` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function draw` |
| `drawTax` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function drawTax` |
| `entry` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function entry` |
| `evidence44` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function evidence44` |
| `exit44` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function exit44` |
| `extraPreview` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function extraPreview` |
| `field` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function field` |
| `filter4` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function filter4` |
| `globalForm41` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function globalForm41` |
| `go` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function go` |
| `icon` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function icon` |
| `ill` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function ill` |
| `impact` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function impact` |
| `inbox` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function inbox` |
| `info41` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function info41` |
| `jump44` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function jump44` |
| `life` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function life` |
| `manage44` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function manage44` |
| `mapIcon` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function mapIcon` |
| `master4` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function master4` |
| `memory` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function memory` |
| `modal` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function modal` |
| `module42` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function module42` |
| `momentCards` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function momentCards` |
| `momentPage` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function momentPage` |
| `myMoney` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function myMoney` |
| `newMoment` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function newMoment` |
| `newTax` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function newTax` |
| `onboard4` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function onboard4` |
| `open35` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function open35` |
| `open42` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function open42` |
| `openFamily` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function openFamily` |
| `opts` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function opts` |
| `overlay44` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function overlay44` |
| `pause44` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function pause44` |
| `persist` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function persist` |
| `personalSettings41` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function personalSettings41` |
| `pickChip` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function pickChip` |
| `picker34` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function picker34` |
| `pop34` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function pop34` |
| `prefs4` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function prefs4` |
| `privacy4` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function privacy4` |
| `pulse` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function pulse` |
| `push34` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function push34` |
| `qaTile` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function qaTile` |
| `range36` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function range36` |
| `record4` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function record4` |
| `refresh` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function refresh` |
| `render` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function render` |
| `replay44` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function replay44` |
| `report4` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function report4` |
| `resetDemo` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function resetDemo` |
| `review32` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function review32` |
| `reviewMoment4` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function reviewMoment4` |
| `save44` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function save44` |
| `saveEntry` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function saveEntry` |
| `saveGlobal41` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function saveGlobal41` |
| `saveMaster4` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function saveMaster4` |
| `saveMenu44` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function saveMenu44` |
| `scene` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function scene` |
| `sceneKey` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function sceneKey` |
| `section35` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function section35` |
| `section4` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function section4` |
| `seed39` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function seed39` |
| `select` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function select` |
| `sem` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function sem` |
| `settings` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function settings` |
| `share44` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function share44` |
| `show44` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function show44` |
| `smart` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function smart` |
| `story` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function story` |
| `story35` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function story35` |
| `storyOpen42` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function storyOpen42` |
| `storyPage` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function storyPage` |
| `storyRows42` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function storyRows42` |
| `storyView42` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function storyView42` |
| `studio4` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function studio4` |
| `switchMode` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function switchMode` |
| `taxPick34` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function taxPick34` |
| `taxSave` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function taxSave` |
| `taxUI` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function taxUI` |
| `toast` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function toast` |
| `toggles41` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function toggles41` |
| `updateSub` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function updateSub` |
| `vaccounts` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function vaccounts` |
| `vchoices` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function vchoices` |
| `vdate` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function vdate` |
| `vduration` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function vduration` |
| `vicon` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function vicon` |
| `vset` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function vset` |
| `wish` | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html function wish` |

## App interaction states implemented as native states

- `STATE-loading` — `momentra screens/personal/Momentra_Personal_Unified_V4_5.html interaction loading`
- `STATE-empty` — `momentra screens/personal/Momentra_Personal_Unified_V4_5.html interaction empty`
- `STATE-error` — `momentra screens/personal/Momentra_Personal_Unified_V4_5.html interaction error`
- `STATE-success` — `momentra screens/personal/Momentra_Personal_Unified_V4_5.html interaction success`
- `STATE-confirmation` — `momentra screens/personal/Momentra_Personal_Unified_V4_5.html interaction confirmation`
- `STATE-nested-picker` — `momentra screens/personal/Momentra_Personal_Unified_V4_5.html interaction nested-picker`
- `STATE-saving` — `momentra screens/personal/Momentra_Personal_Unified_V4_5.html interaction saving`
- `STATE-duplicate-submit-guard` — `momentra screens/personal/Momentra_Personal_Unified_V4_5.html interaction duplicate-submit-guard`

