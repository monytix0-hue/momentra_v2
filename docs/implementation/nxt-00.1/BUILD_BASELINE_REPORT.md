# NXT-00.1 — Build baseline report

**Hosts:** NR01 `Mobile apps/APK_NXT`, `Mobile apps/Momentra_next`  
**Host OS for this audit:** Linux (no Xcode)

---

## Android

| Check | Result | Evidence |
|-------|--------|----------|
| Gradle project present | **YES** | `settings.gradle.kts`, `app/build.gradle.kts`, `gradle/libs.versions.toml` |
| `local.properties` | **YES** | `sdk.dir=/home/santosh/Android/Sdk` |
| JDK / `JAVA_HOME` | **MISSING** | `java` not on PATH; `./gradlew :app:compileDebugKotlin` → *JAVA_HOME is not set* |
| `compileDebugKotlin` | **NOT_EXECUTED** (blocked) | Log attempt failed before compile; see note below |
| Unit tests present | **YES (scaffold)** | `ExampleUnitTest.kt` |
| Instrumented tests present | **YES (scaffold)** | `ExampleInstrumentedTest.kt` |
| Meaningful Next coverage | **NO** | Examples only — not product acceptance |
| Firebase config | **YES** | `app/google-services.json` present |
| Release https guard | **YES** | Gradle refuses non-https `API_BASE_URL` on release tasks |

**Note:** Do **not** mark Android compile as PASS. Re-run when JDK 17+ is installed and `JAVA_HOME` set.

---

## iOS

| Check | Result | Evidence |
|-------|--------|----------|
| Xcode project | **YES** | `Momentra_next.xcodeproj` under `Mobile apps/Momentra_next/` |
| Sources | **YES** | 15 Swift files (auth, shell, API, tokens) |
| SPM deps | **YES** | `firebase-ios-sdk` (Auth, Core), `GoogleSignIn-iOS` in pbxproj |
| `GoogleService-Info.plist` | **YES** | Bundle `resolvingpoint.momentra` |
| Info / entitlements | **YES** | `Info.plist`, entitlements present |
| `xcodebuild` / simulator | **NOT_EXECUTED** | Linux host — no Xcode |
| XCTest targets | **Scaffold only** | `Momentra_nextTests`, `Momentra_nextUITests` (template launch test) |
| Visual / device acceptance | **NOT_EXECUTED** | Requires Mac |

**Rule:** Unavailable iOS compilation and simulator tests are **NOT_EXECUTED**, not PASS.

---

## Cross-platform readiness for NXT-01

| Item | Status |
|------|--------|
| Shell + auth source compiles (Android) | Unknown until JDK available |
| Shell + auth source compiles (iOS) | NOT_EXECUTED |
| Test pyramid | Scaffold only on both |
| Identity configs present | YES (see `APPLICATION_IDENTITY_AUDIT.md`) |

---

## Blockers for a green build baseline

1. Install/configure **JDK 17+** and `JAVA_HOME` for Android Gradle.  
2. Mac + Xcode for iOS compile/UI tests.  
3. Optional: approve tracking `Mobile apps/**` in git so CI can check out hosts.
