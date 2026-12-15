# NXT-01B — Build environment report

## Android — PASS (executed)

| Check | Result | Evidence |
|-------|--------|----------|
| JDK | Temurin **21** (Gradle jdks) used for builds; portable Temurin **17.0.13** also at `~/.local/jdk/jdk-17.0.13+11/` | compile/assemble logs |
| SDK / device | `~/Android/Sdk`; device `00158357G000049` | adb |
| `compileDebugKotlin` | SUCCESS | `_android_compile.log` |
| `assembleDebug` | SUCCESS (rebuilt after SignIn DS) | `_android_assemble2.log` |
| `testDebugUnitTest` | 1 test, 0 failures | `TEST-com.example.momentra.ExampleUnitTest.xml` |
| Install | `adb install -r` Success | `_adb_install2.log` |
| applicationId | Unchanged | `app/build.gradle.kts` |

## iOS — NOT_EXECUTED

Linux host; `xcodebuild` absent. Swift sources updated (tokens, DS components, references, SignIn). Bundle id unchanged. Compile/simulator/XCTest **NOT_EXECUTED**.
