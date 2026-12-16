# ANDROID_DEVICE_E2E_REPORT

**Device:** A059 `00158357G000049`, 1080×2392  
**Package:** `com.example.momentra` `0.1.0-nr01`  
**Install bind:** lastUpdateTime 2026-12-16 11:43:54  
**APK used for this walk:** sha256 `e6258887fdc718432118bd9727a426117373d971bc91bccd6ce5b59c68259bef` (11:40 assembleDebug, 26,219,339 bytes)  
**Gradle this continuation:** not rerun. Personal source for that bind was last written at 11:40. Later Group/Global edits and a disk APK rebuild at 11:49 were not installed.

## Build evidence preserved

| Artifact | Result |
|---|---|
| Historical 10:21 NXT-03 APK | assembleDebug PASS, 7 tests PASS (accepted checkpoint evidence) |
| NXT-03.1 rebuild 11:40 | assembleDebug PASS, **14** unit tests, **0** failures |
| XML | `docs/implementation/nxt-03.1/evidence/android/test-results/` |

Tests: Example 1, Global 3, PersonalActivityFilters 2, PersonalPulseMapper 6, PersonalScreenCatalog 1, PersonalWriteGuards 1.

## What ran

1. Installed the 11:40 APK at 11:43.
2. Device session was **unsigned** Welcome / Sign-in. Google account picker was not used.
3. DEBUG NXT-03 gallery opened from Welcome.
4. Recaptured Pulse, Moments, New Moment, Add, Expense (unsubmitted), nested account picker, nested category picker, Add account (unsubmitted), Workout (unsubmitted), Life, Memory, Story, Activity + scroll, gallery list + scroll.
5. Force-stop + relaunch returned unsigned Welcome (`32_relaunch_after_force_stop.png`).

No Save Expense, Add account, Workout save, or production POST was submitted.

## Production write verification

| Check | Result |
|---|---|
| Signed-in production navigation this pass | **NOT_EXECUTED** — device unsigned |
| Native account→expense against disposable local backend | **NOT_EXECUTED** — debug APK `BuildConfig.API_BASE_URL` is production HTTPS; `usesCleartextTraffic=false`; `local.properties` was not edited |
| Correct account association on a native POST | **NOT_EXECUTED** on device. Disposable curl shows HEAD 400 if native sent `financialAccountId` |
| Confirmed expense submission | NOT_EXECUTED |
| Duplicate submission prevention | NOT_EXECUTED on device |
| Backend persistence from native | NOT_EXECUTED |
| Balance effects | NOT_EXECUTED; accounts DTO has no balance |
| Activity refresh after write | NOT_EXECUTED; owner GET already empty |
| Edit / refund / void | NOT_EXECUTED |
| Application restart persistence of signed-in data | NOT_EXECUTED; unsigned Welcome persisted |
| Error recovery | NOT_EXECUTED on a live write |

Prior NXT-03 signed-in A059 Pulse/Moments/Add/Life/Memory evidence remains historical. This pass did not restore a signed-in session because that would require credentials, and production writes are forbidden.

## Safety

- Production database not accessed
- Disposable probes only on `127.0.0.1:3000` / `momentra_wp_p21_test`
- Business 501 confirmed
- No production writes
