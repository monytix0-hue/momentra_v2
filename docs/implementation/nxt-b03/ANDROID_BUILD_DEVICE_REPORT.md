# ANDROID_BUILD_DEVICE_REPORT

**App:** Mobile apps/APK_NXT  
**Gradle home:** `/tmp/nxt-b01-gradle-home`  
**JDK:** 17 (`/home/santosh/.local/jdk/jdk-17.0.13+11`)

| Gate | Result | Evidence |
|---|---|---|
| compileDebugKotlin | **PASS** | `evidence/compileDebugKotlin.log` |
| testDebugUnitTest | **PASS** | includes `BusinessCommandEligibilityTest` |
| assembleDebug | **PASS** | `app/build/outputs/apk/debug/app-debug.apk` (~26MB) |
| Device install A059 | **NOT_EXECUTED** | device not attached this session |
| Nested sheet / keyboard screenshots | **NOT_EXECUTED** | |

Timestamp: see `evidence/build_timestamp.txt`.
