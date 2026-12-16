---
title: Personal Quick Add sheets need extra Dialog bottom padding on A059
author: Resolvingpoint-dot
date: 2026-12-16
branch: business-v4-clean
id: l-7b07031b
scope: repo
status: active
src: agent
touches:
  - ".github/dependabot.yml"
  - ".stignore"
  - CLAUDE.md
  - Dockerfile
  - Mobile apps/APK_NXT/.gitignore
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/data/api/ApiClient.kt
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/ui/auth/SignInScreen.kt
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/ui/designsystem/MomentraChrome.kt
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/ui/global/GlobalSettingsScreens.kt
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/ui/shell/RootShell.kt
---

## Decided
Last Personal V4.5 Quick Add sheets on APK_NXT use a fullscreen Compose Dialog so the sheet covers bottom nav. Nested account/category pickers are a second Dialog with Search and a 3-col semantic grid. Production account selectors show live name, plus ` · balance` only when `balanceLabel` is present and hide-balances is off. HTML fixture `Bank · ₹24,500` stays DEBUG-only.

## Tried and ruled out
Relying on `WindowInsets.navigationBars` inside the PersonalSheet Dialog. On A059 the Dialog reported 0 inset and clipped sticky Save. `uiautomator dump` never idles on Pulse because the float illustrations keep animating; device walks used screenshot coordinates instead.

## Watch out
In the code: `ui/personal/PersonalChrome.kt` PersonalSheet uses a 48.dp fallback bottom pad so Save sits above the gesture bar. Debug APK still targets production HTTPS — do not submit Save Expense / Add account from the device walk. iOS Quick Add sheets are source-mirrored in Momentra_next; Mac visual remains NOT_EXECUTED.
