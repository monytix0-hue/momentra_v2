---
title: Personal planning GOAL_CREATE needs a FUTURE moment and isolated outbox leftovers hide 03.2D claims
author: Resolvingpoint-dot
date: 2026-12-16
branch: business-v4-clean
id: l-358b39a6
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
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/data/api/PersonalApi.kt
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/data/repository/PersonalRepository.kt
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/ui/auth/SignInScreen.kt
---

## Decided
NXT-03.2E closed schema-supported Personal budget, bill and goal gaps without a new migration. Budget actualSpend nets POSTED EXPENSE minus POSTED REFUND in the same currency and period. Bill mark-paid creates one BILL_PAYMENT expense when a financial account is selected. Goal progress on GET is milestone-derived INFORMATIONAL_CHECKIN; stored work.goal.progress_percent can remain 0.0000. Pulse attaches planning records at read time. Coming Up stays Plan / Important date.

## Tried and ruled out
Creating goals on LIFE_* Personal moments (GOAL_CREATE is enabled for FUTURE_GOAL, FUTURE_OPPORTUNITY and FUTURE_PIVOT). Treating production APK 404s as isolated API failure. Authoring category, recurrence, reminder or contribution-ledger migrations in this package.

## Watch out
Goal PATCH must bind owner_user_id as $2 even when other update fields are unused. Isolated leftover PENDING/PROCESSING can make claimOutboxBatch(50) miss a new expense row, so 03.2D needs a drained disposable outbox. The debug APK talks to production HTTPS; native planning lists stay empty until NXT-03.2F. Dirty V133/V134 can apply on isolated migrate:install if the dirty order lists them. V131 and V132 stay unrestored.
