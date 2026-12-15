# NXT-01.1E — Android device verification

**Status:** PASS WITH GAPS  
**JDK:** Temurin 21 (Gradle); Temurin 17 portable retained at `~/.local/jdk/jdk-17.0.13+11/`  
**applicationId:** `com.example.momentra` (unchanged)

## Executed

| Step | Result | Evidence |
|------|--------|----------|
| `assembleDebug` | SUCCESS | `evidence/_android_build.log` |
| `testDebugUnitTest` | SUCCESS | same log |
| `adb install -r` | Success | `evidence/_adb_install.log` |
| Navigation to DEBUG references | OK | `visual/android/02_reference_index.png` |
| Personal Pulse composition | OK | `03_personal_pulse.png` |
| Splash / context / business / QA hub | Captured | `04`–`07` |
| Nested sheet capture | Missed in automation (label scroll) | Gap |

## Visual comparison (Personal Pulse)

Android device shot shows Money / Movement / Recovery / Coming Up / bottom nav aligned with HTML Personal V4.5 Pulse structure and colors. PREVIEW_FIXTURE banner visible (not production data).

## Production safety

DEBUG reference entry is `BuildConfig.DEBUG` only on SignIn.
