---
title: Worker runtime recovery is independently verified; ACK-only projection completion does not establish Activity projection correctness.
author: Resolvingpoint-dot
date: 2026-12-16
branch: business-v4-clean
id: l-11a20637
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
Worker runtime recovery for NXT-03.2C is independently verified on isolated Postgres and Redis. Projection worker `consumer_ack_bounded` / `event_consumer_state` SUCCEEDED does not establish that `projection.recent_activity` was written, updated, or kept idempotent.

## Tried and ruled out
Treating isolated worker ACK, queue drain, or consumer-state success as Personal Activity projection correctness.

## Watch out
Life-expense in-transaction Activity writes are a separate path from the ACK-only projection worker. Do not replay the original 498 PENDING backlog as part of Activity work.
