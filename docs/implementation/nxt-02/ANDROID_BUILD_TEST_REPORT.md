# ANDROID_BUILD_TEST_REPORT

- JDK: Temurin 21 (Gradle portable)
- `./gradlew :app:assembleDebug` — **PASS**
- `./gradlew :app:testDebugUnitTest` — **PASS** (includes `GlobalScreenCatalogTest` 68/32/9)
- Install: `adb install -r` — **PASS** (device A059)
