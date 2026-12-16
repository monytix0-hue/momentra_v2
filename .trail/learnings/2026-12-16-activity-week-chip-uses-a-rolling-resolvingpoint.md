---
title: Activity Week chip uses a rolling seven-day occurredAt window
author: Resolvingpoint-dot
date: 2026-12-16
branch: business-v4-clean
id: l-afda0963
scope: repo
status: active
src: agent
touches:
  - ".github/dependabot.yml"
  - ".stignore"
  - CLAUDE.md
  - Dockerfile
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/data/api/ApiClient.kt
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/ui/auth/SignInScreen.kt
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/ui/global/GlobalSettingsScreens.kt
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/ui/shell/RootShell.kt
  - Mobile apps/Momentra_next/Momentra_next/Auth/SignInView.swift
  - Mobile apps/Momentra_next/Momentra_next/Global/GlobalSettingsViews.swift
---

## Decided
NXT-03 Activity date chip Week keeps occurredAt dates inside a rolling seven-day window that ends on the local evaluation date, inclusive. Month and Year stay calendar month and calendar year. Life and Memory Week chips stay the HTML period control and are not this Activity filter. The first PersonalActivityFiltersTest Week assertion omitted Run because fixture date 2026-12-10 sits six days before fixture evaluation date 2026-12-16; the corrected set is Coffee, Calm, and Run. DOCX chapter 26 and PMA C-07 name Week without ISO-week language, so the rolling window is the implemented contract on Android and iOS. iOS Personal refunds through POST /v1/personal/expenses/:id/refund, stores activityPayload strings including expenseId, and reloads after a confirmed write.

## Tried and ruled out
Treating the first Week assertion failure as an unresolved assembleDebug failure. Binding Week to ISO or Monday-Sunday week, which the approved authorities do not specify. Rerunning Gradle when Android source was unchanged after the successful assemble and unit-test pass. Posting writes from the debug APK against production HTTPS. Starting projection workers while backend/typescript contains only scripts and the pool module is absent.

## Watch out
In the code: PersonalActivityFilters.kt/.swift Week branch; PersonalScreenCatalogTest.kt Week set; Momentra_next/Personal/PersonalHost.swift Refund; PersonalRepository.swift reload and refundExpense. GET /v1/personal/activity can stay empty until workers can import the missing typescript pool. Device recapture needs the physical A059 attached.
