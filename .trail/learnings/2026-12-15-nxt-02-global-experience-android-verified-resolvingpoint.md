---
title: NXT-02 Global experience Android verified iOS NOT_EXECUTED
author: Resolvingpoint-dot
date: 2026-12-15
branch: business-v4-clean
id: l-c0ac5854
scope: repo
status: active
src: agent
touches:
  - ".github/dependabot.yml"
  - ".stignore"
  - CLAUDE.md
  - Dockerfile
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/data/auth/FirebaseAuthRepository.kt
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/data/preferences/OnboardingPreferences.kt
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/ui/auth/AuthViewModel.kt
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/ui/auth/SignInScreen.kt
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/ui/shell/MomentraRoot.kt
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/ui/shell/RootShell.kt
---

## Decided
NXT-02 implements Master V1.7 Global categories (68 screens) plus Global App States V1.4 (32) in Mobile apps/APK_NXT and Momentra_next only. Android production navigation: Splash→Welcome→Sign-in/Sign-up/Forgot/Onboarding/Settings/App lock; DEBUG gallery for all 68. assembleDebug + unit tests + device evidence for primary auth paths. HTML captures from Global App States V1.4 at 390×844. iOS SwiftUI sources wired; compile/simulator/visual remain NOT_EXECUTED on Linux. Business fail-closed; V129–V132 gated. Counts are not additive with Layer C 420. Stop before NXT-03.

## Tried and ruled out
Treating DEBUG gallery as production completeness; inventing Global IDs; claiming iOS visual PASS; Master HTML go() captures that produced identical frames (switched to Global V1.4 go()).

## Watch out
In the code: ui/global/* + GlobalNavHost; Nxt02GlobalReferenceHost; MomentraRoot; Momentra_next/Global/*; docs/implementation/nxt-02/; PREVIEW_FIXTURE DEBUG only.
