# ANDROID_BUILD_TEST_REPORT

- JDK: Temurin 21 `/home/santosh/.gradle/jdks/eclipse_adoptium-21-amd64-linux.2`
- Command: `./gradlew :app:assembleDebug --offline` then `:app:testDebugUnitTest --offline` in `Mobile apps/APK_NXT`
- assembleDebug: **PASS** (`BUILD SUCCESSFUL` on the Quick Add sheet rebuild)
- testDebugUnitTest: **PASS** — 13 tests, 0 failures
  - ExampleUnitTest 1
  - PersonalScreenCatalogTest 1
  - PersonalActivityFiltersTest 2
  - PersonalWriteGuardsTest 1
  - PersonalPulseMapperTest 6
  - GlobalScreenCatalogTest 2
- Test XML timestamps: **2026-12-16 11:01 IST**
- APK artifact: `app/build/outputs/apk/debug/app-debug.apk` (25,423,567 bytes, 2026-12-16 10:58 IST)
- Device install: **EXECUTED** on A059 `00158357G000049`

## PersonalPulseMapperTest
Workout minutes, sleep duration (not recoveryScore), coming-up Plan/Important date, empty coming-up copy, and today-only activity rows all passed against fixture date `2026-12-16`.

## Week window
Unchanged: inclusive rolling window `[today − 6, today]` on Android and iOS. `PersonalActivityFiltersTest` still expects `{Coffee, Calm, Run}` for Week.
