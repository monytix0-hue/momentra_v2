# PERSONAL_QUICK_ADD_REPORT

## Hub
Production Add tab: Capture your life. / 2×2 families / Quick shortcuts Expense, Workout, Add account / Smart Capture. Device: `evidence/visual/android-qa-sheets/01_add.png`. Family cards expand HTML mode tiles (`11`–`13`). Sheet open is from a mode tile or shortcut.

## Expense sequence
Device `02_expense.png` last-HTML order:
1. Family title Money + 4-col icon modes (`Spent` selected)
2. What did you buy? (optional)
3. Amount · INR with bordered +100/+200/+500/+1000 Clear
4. Account live selector (`Primary Cash` on this account; payload omitted a balance suffix)
5. + Add account
6. Category / Subcategory selectors
7. When / impact / More details remain in the scrolling body under the sticky Save Expense

Currency stays in `Amount · {currency}`. Duplicate submit guarded by `saving`. Recoverable errors keep the draft.

Mode tile Received (`03_received.png`) retitled fields to Income source / Received into / Save Income.

## Nested pickers
Device `04_account_picker.png` and `06_category_picker.png`: Search + 3-col semantic `qa-choice` grid. Category labels are live life areas. Nested picker is a second fullscreen sheet.

## Add account
Device `07_add_account.png`: `A place for your money`, type chips, sticky Add account. Unsubmitted.

## Other families
Device `10_workout.png`: My day, 3-col icon modes, activity selector, intensity, When, sticky Save Workout. Unsubmitted.

## Writes
Device did **not** POST from the installed APK. Debug `API_BASE_URL` is production HTTPS.
