---
title: "NXT Personal completion resumed: S1/S2 and bill dup-pay closed; Personal not COMPLETE"
author: Resolvingpoint-dot
date: 2026-12-18
branch: business-v4-clean
cost: { minutes: 59, tokens: 742519 }
id: l-5e1168ea
scope: repo
status: active
src: agent
touches:
  - Mobile apps/APK_NXT/app/build.gradle.kts
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/MainActivity.kt
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/data/api/ApiClient.kt
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/data/api/BootstrapModels.kt
  - Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/data/api/PersonalApi.kt
  - backend/api/src/modules/moment/service.ts
  - backend/api/src/modules/projection/service.ts
  - backend/api/tests/personal-s1-slice.test.ts
  - docs/implementation/nxt-personal-completion/ANDROID_FINAL_ACCEPTANCE_REPORT.md
  - docs/implementation/nxt-personal-completion/CARRY_FORWARD_DEFECT_REGISTER.md
---

## Decided
Resumed from NXT-03.2F review into nxt-personal-completion. Closed S1 409 (life-system uniqueness via life_system_setup + matching moment types) and S2 empty Life score=0 without weakening assertions. Closed sequential Pay bill duplicates by keeping confirmed idempotency until sheet close, disabling Save after success, on Android and iOS source. Device A059 verified one new BILL_PAYMENT (100) and no second payment after Saved. Built/installed debug APK SHA-256 ee74ea2da202cd89b2c49fc1118339fe4a47937a52a85d60d2a891d96984b1f4 with loopback API. Original backlog stayed 498|0|40489f42212fcb4e17f5809956b979aa. Overall Personal NOT COMPLETE; iOS device gates NOT_EXECUTED; do not start NXT-04. NXT-03.3 local checkpoint commits backend S1/S2 + Personal evidence docs; Android/iOS Personal dup-pay/MyMoney source already present on HEAD from prior baseline; do not push.
Committed the Group + Community foundation as a clean baseline (32a6b671). Trip and Wedding are accepted as complete per user — not re-proven on this branch — so Community V2.3 Slice 1 builds only the Community delta on proven shared pillars (V8.9 roles, Trip V3.9 form system, V135 group_record).

Slicing: one Community template end-to-end, backend-led, Android leads iOS per team learning (Dec 16). Slice 1 = Community workspace + setup + Quick Add via existing generic create path. Slice 2+ = dedicated record-entry sheets (Fund/Fee/Claim/Contribution/Split/RSVP/Poll/Committee/Update/Attendance) + backend ledger enforcement.

## Tried and ruled out
Treating Add-page Money text nodes as clickable — labels are clickable=false; tap the card illustration / subtitle region or Quick shortcut. Opening category picker via the first Choose when Account already shows NXT Bank.
Re-running the 11 failing group tests to "prove" Trip/Wedding green — ruled out as out of scope; failures are a stale disposable-test-DB topology issue (host 55432 is momentra-nxt032f-postgres, not momentra-test-postgres), not code regression.

## Watch out
JAVA_HOME may be unset in bare shells; use /home/santosh/.local/jdk/jdk-17.0.13+11. Isolated API process must be restarted after backend fixes. Wireless ADB 192.168.29.36:38053. Title typing via keyevents often fails on Pay bill — amount chips are reliable.
Disposable test DB mismatch: ledger max V133 but schema drift on older provisioning; migrate:install reported V134-V136 "SKIP (ledger)" while tables were actually missing on the container serving host 55432. Re-provision the test DB before trusting group test greenness on any branch.

In the code: commit 32a6b671 excludes old apk/ + momentra/ copies, .trail, and docs/evidence backups (deliberately uncommitted).
