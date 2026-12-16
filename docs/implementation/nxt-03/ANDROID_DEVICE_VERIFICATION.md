# ANDROID_DEVICE_VERIFICATION

Device: physical A059 `00158357G000049`, 1080×2392, applicationId `com.example.momentra`. Debug APK installed at 10:58 IST. Signed-in Pulse was live (`0.00`, `0 minutes`, `No record`). Fixture `₹6,000` was absent.

Production writes were **not** executed. Save Expense, Save Workout, and Add account were left unsubmitted.

## This Quick Add sheet pass

| Shot | File | Result |
|---|---|---|
| Pulse launch | `evidence/visual/android-qa-sheets/00_launch.png` | Live signed-in Pulse |
| Add hub | `01_add.png` | Capture your life. families + shortcuts |
| Expense | `02_expense.png` | Last-HTML Money sheet: one eyebrow, `✕` Close, 4-col icon modes, HTML field order, sticky Save Expense. Bottom nav covered by the fullscreen Dialog. Header remains dimmed above the sheet. |
| Received mode | `03_received.png` | Mode tile switched fields to Income source / Received into / Save Income |
| Account picker | `04_account_picker.png` | Search + 3-col semantic grid, live `Primary Cash`, `+ Add account` |
| Close picker | `05_back_expense.png` | Returned to Expense |
| Category picker | `06_category_picker.png` | Search + live life-area 3-col grid |
| Add account | `07_add_account.png` | `A place for your money`, sticky Add account. Unsubmitted. Close returned to Add hub. |
| Workout | `10_workout.png` | My day family chrome, icon mode grid, sticky Save Workout. Unsubmitted. |
| Family tiles | `11_money_family.png`, `12_make_a_plan.png`, `13_life_memories.png` | Add hub expands HTML mode tiles for Money / Make a plan / Life & memories |

`uiautomator dump` still fails idle because Pulse float animations never idle. Navigation used tap coordinates from screenshots.

## Checks

| Check | Result |
|---|---|
| assembleDebug + unit tests | PASS, 13 tests, 0 failures at 11:01 IST |
| Device walk Add → Expense | EXECUTED |
| Mode / account / category / Add account / Close | EXECUTED |
| Confirm no fixture amounts on signed-in Personal | PASS on Pulse (`0.00`) |
| Production writes from debug APK | Not executed |
| iOS visual | NOT_EXECUTED on Linux |

Do not treat this recapture as pixel COMPLETE. Verdict remains **PARTIAL**.
