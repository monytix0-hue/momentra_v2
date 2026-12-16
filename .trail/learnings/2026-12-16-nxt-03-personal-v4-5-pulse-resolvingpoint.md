---
title: NXT-03 Personal V4.5 Pulse Quick Add Activity Android device verified
author: Resolvingpoint-dot
date: 2026-12-16
branch: business-v4-clean
id: l-868cc163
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
NXT-03 Personal V4.5 complete native compositions live in Mobile apps/APK_NXT and Momentra_next. Production Android Pulse, Moments, Add, Life, and Memory were device-verified on A059 with live API data and no Personal QR. Profile opens Global settings. Activity keeps HTML search and type select, then adds the NXT-03 domain, date, and kind chips requested in this package (PMA C-07 proposal). The brief word Live maps to the HTML Life tab. iOS sources were updated for JsonArray accounts, production P-codes, Pulse extra rows, and Money mode tiles; Mac compile, simulator, and visual remain NOT_EXECUTED. Exit verdict PASS WITH GAPS. Stop before NXT-04. NXT-02 checkpoint remains fe003653; NXT-03 itself is uncommitted.

## Tried and ruled out
Posting production writes from the debug APK (it targets production HTTPS). Starting outbox or projection workers (backend/workers import backend/typescript, which is absent; live API is backend/api). Treating the DEBUG gallery as production completeness. Claiming iOS visual PASS on Linux. Merging PMA or applying V129–V132 without approval. Inventing a Personal QR action.

## Watch out
In the code: ui/personal/*, PersonalHost, Nxt03PersonalReferenceHost, RootShell previewFixture=false, Momentra_next/Personal/*, docs/implementation/nxt-03/. GET /v1/financial-accounts returns data as JsonArray. Production POST /v1/personal/expenses requires P[1-8] life codes, not FOOD-*. createPersonalLifeExpense still calls resolveUserAccount(..., null), so paymentSource can persist while financial_account_id stays the default cash account. This disposable DB already has V129–V132 in its ledger, while HEAD MIGRATION_ORDER.txt still ends at V128 and /v1/personal/bills plus /budgets remain 404. GET /v1/personal/activity can stay items:[] after a persisted expense until projection workers run.
