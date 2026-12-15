# NXT-00.1 — Application identity audit

**Policy:** Document conflicts only. **Do not change identifiers without approval.**

---

## Android

| Field | NR01 (authority) | NR03 (reference) |
|-------|------------------|------------------|
| `namespace` | `com.example.momentra` | `com.example.momentra` |
| `applicationId` | **`com.example.momentra`** | **`resolvingpoint.momentra.next`** |
| `versionName` | `0.1.0-nr01` | `0.3.0-nr03` |
| `versionCode` | 1 | 3 |

### Firebase Android (`google-services.json`, project `momentra-v2`)

| Package in JSON | `mobilesdk_app_id` | Present in |
|-----------------|-------------------|------------|
| `com.example.momentra` | `1:315259659778:android:1e5714d69fcbc5be88291b` | NR01 + NR03 |
| `resolvingpoint.momentra` | `1:315259659778:android:d0bed8d293b07c9488291b` | NR01 + NR03 |
| `resolvingpoint.momentra.next` | `1:315259659778:android:4d1530db73bb310d88291b` | **NR03 only** |

**NR01 runtime id** matches first client (`com.example.momentra`) — consistent with its `applicationId`.  
**NR03 runtime id** matches third client (`.next`) — registered separately (NR03 BUILD_IDENTIFIERS).

**Conflict:** Switching NR01 to `.next` without updating Gradle + ensuring SHA/Firebase app registration breaks Google Sign-In. Switching NR03 patterns onto NR01 without approval is forbidden.

Legacy `apk/app/google-services.json` is **deleted in dirty WT** — do not assume legacy file on disk.

---

## iOS

| Field | NR01 (authority) | NR03 (reference) |
|-------|------------------|------------------|
| `PRODUCT_BUNDLE_IDENTIFIER` | **`resolvingpoint.momentra`** | **`resolvingpoint.momentra.next`** (NR03 pbx/plist) |
| `GoogleService-Info` `BUNDLE_ID` | `resolvingpoint.momentra` | `resolvingpoint.momentra.next` |
| `GOOGLE_APP_ID` | `1:315259659778:ios:872acd1035c2f2e888291b` | `1:315259659778:ios:d6e4b88ad14a9ca388291b` |
| `PROJECT_ID` | `momentra-v2` | `momentra-v2` |

**Conflict:** NR01 bundle equals typical **legacy** product id → side-by-side install / keychain / push collision risk with `Mobile apps/momentra`.  
NR03 already uses `.next` + distinct `GOOGLE_APP_ID` — attractive long-term, but **not applied** under NR01 authority without approval.

---

## Decision for NXT start

| Platform | Keep |
|----------|------|
| Android | `com.example.momentra` / `0.1.0-nr01` |
| iOS | `resolvingpoint.momentra` + matching plist |

Any move to `*.next` is a **separate approval** (Firebase console + Gradle/pbx + GSI SHA + docs).

---

## Hashes (identity-related)

| File | SHA-256 |
|------|---------|
| NR01 `app/build.gradle.kts` | `71939a2c3ea216acd19bbaa94fb63c42a78581d4aa6e67e685a0903fc854a892` |
| NR01 `app/google-services.json` | `bf6a6bdbb6251a414149d34d2202726d3d29d4e64b58b61af6110dbd350de312` |
| NR01 `project.pbxproj` | `20aaadf8b55899bc714d71b5555d966c86c2aff368cd88f3bbc24ca003ea8482` |
