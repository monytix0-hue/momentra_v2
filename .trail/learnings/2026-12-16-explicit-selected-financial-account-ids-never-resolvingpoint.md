---
title: Explicit selected financial account ids never fall back to Primary Cash
author: Resolvingpoint-dot
date: 2026-12-16
branch: business-v4-clean
id: l-48f7feb9
scope: repo
status: active
src: agent
touches:
  - ".github/dependabot.yml"
  - ".stignore"
  - CLAUDE.md
  - Dockerfile
  - Mobile apps/APK_NXT/app/build.gradle.kts
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/data/api/ApiClient.kt
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/data/api/BootstrapModels.kt
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/ui/auth/SignInScreen.kt
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/ui/global/AuthFlowScreens.kt
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/ui/global/GlobalAppStateScreens.kt
---

## Decided
NXT-03.2A keeps Personal life-expense financialAccountId required and refunds the original account. resolveUserAccount now treats any provided account id, including blank string, as an explicit selection and fails closed. Primary Cash is selected or created only when the caller omitted the id.

Omitted-account fallback remains supported only where the verified API contract still permits an omitted id: personal income, moment-scoped expense create/update, movement, and financial-account list bootstrap. Personal life-expense create, refund, and bill mark-paid do not omit an account and must not substitute Primary Cash.

## Tried and ruled out
Leaving if (accountId) in place, which treated empty string as omitted and substituted Primary Cash. Removing omitted-id Cash bootstrap from income, moment expense, movement, and account list in the 03.2A slice.

## Watch out
In the code: backend/api/src/modules/finance/financial-account.ts resolveUserAccount; backend/api/src/modules/personal/life-expense.ts requireOwnedActiveAccount. Disposable tests must set MOMENTRA_REQUIRE_TEST_DB=1 and the approved test URL. Do not start workers or integrate V129–V132 from this package.
