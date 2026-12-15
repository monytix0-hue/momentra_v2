# NXT-00 — Repository audit

**Audited:** 2026-12-15  
**HEAD:** `227f476945d3080304c19a3a41cdab30c8d6a429` (`business-v4-clean`)  
**Method:** `git` + on-disk inspection of exclusive Next hosts + Trail graph + prior NR/PMA packs. No production DB access.

---

## 1. Git status, branch, worktrees

| Item | Evidence |
|------|----------|
| Branch | `business-v4-clean` |
| HEAD | `227f4769` |
| Porcelain count | ≈ **3669** (`git status --porcelain \| wc -l`) |
| Dominant churn | Deleted/renamed under `momentra/` (~1475 paths), `apk/` (~1154), `backend/` (~454) — **legacy**, not Next hosts |
| Staged/untracked noise | Includes `.trail/` adds, docs, founder assets; do not inventory from WT |

### Worktrees (`git worktree list`)

| Path | Commit | Branch |
|------|--------|--------|
| `/mnt/Coding/momentra` | `227f4769` | `business-v4-clean` |
| `.worktrees/native-rebuild-nr00` | `227f4769` | `native/rebuild-nr00-nr01` |
| `.worktrees/native-rebuild-nr01r` | `b0540b94` | `native/rebuild-nr01-reconcile` |
| `.worktrees/native-rebuild-on-pma01` | `8ad219eb` | `native/rebuild-on-pma01` |
| `.worktrees/r01-personal-expense-e2e` | `18215f0c` | `audit/r01-personal-expense-e2e` |
| `.worktrees/p02-fc01-android-baseline` | `65749be5` | detached |

**Learning check:** Resolvingpoint-dot NR00/NR01 learning still holds for *worktree authority* of advanced Next hosts; main disk also has mirrored Next hosts but they are **behind** the NR worktree (see §2).

---

## 2. Native target baselines

### Android — `Mobile apps/APK_NXT`

| Attribute | Main disk (NXT-00 target) | NR00 worktree (advanced) |
|-----------|---------------------------|--------------------------|
| Kotlin sources | **18** | **48** |
| `namespace` | `com.example.momentra` | (advanced host) |
| `applicationId` | `com.example.momentra` | `resolvingpoint.momentra.next` |
| `versionName` | `0.1.0-nr01` | `0.3.0-nr03` |
| `compileSdk` / `minSdk` / `targetSdk` | 36 / 24 / 36 | (NR03 build evidence) |
| Firebase | `FirebaseApp` in `MomentraNextApp`; `google-services.json` present | Firebase app id `…4d1530db73bb310d88291b` (BUILD_IDENTIFIERS.json) |
| Default API | `https://api.momentra.tech/` via `local.properties` / BuildConfig | same pattern |
| Cleartext | `usesCleartextTraffic="false"` | — |
| Stack | Compose Material3, Navigation, Lifecycle, Retrofit/OkHttp, Firebase Auth, Credential Manager / Google ID | expanded shell/onboarding/settings |

**Main `.kt` surface (complete list):**  
`ApiClient`, `AuthViewModel`, `BootstrapFailedPanel`, `BootstrapModels`, `FirebaseAuthRepository`, `GoogleSignInClient`, `MainActivity`, `MeRepository`, `MomentraNextApp`, `MomentraNextTheme`, `MomentraRoot`, `MomentraTokens`, `RootShell`, `ShellModels`, `ShellSession`, `SignInScreen`, + example unit/instrumented tests.

**`build.gradle.kts` SHA-256 differs** main vs NR00 worktree — hosts are not identical.

### iOS — `Mobile apps/Momentra_next`

| Attribute | Main disk | NR00 worktree |
|-----------|-----------|---------------|
| Swift sources | **15** | **27** |
| Xcode project | `Momentra_next.xcodeproj` under `Mobile apps/Momentra_next/` | same layout |
| `PRODUCT_BUNDLE_IDENTIFIER` | `resolvingpoint.momentra` | (advanced; collision risk vs legacy) |
| Marketing version | `1.0` | — |
| SPM | `firebase-ios-sdk` (Auth, Core), `GoogleSignIn-iOS` | extended |
| Entry | `Momentra_nextApp` → `MomentraRootView` + `AuthViewModel`; Firebase configure; preferred dark | — |
| Device build on this Linux host | **NOT_EXECUTED** | NR03 evidence: `ios_xcode: NOT_EXECUTED_on_linux_host` |

**Main `.swift` surface:** Auth (`AuthViewModel`, `SignInView`, `BootstrapFailedView`, models), Shell (`MomentraRootView`, `RootShellView`, `ShellSession`, tokens), `APIClient`, app entry, scaffold tests/UITests.

### Legacy hosts (do not modify for NXT)

| Path | Role |
|------|------|
| `Mobile apps/apk` | Legacy Android |
| `Mobile apps/momentra` | Legacy iOS |

---

## 3. Build configurations & identifiers

| Platform | Identifiers | Notes |
|----------|-------------|-------|
| Android Next (main) | `com.example.momentra` | Comment in Gradle: side-by-side with legacy; shares debug keystore |
| Android Next (NR03) | `resolvingpoint.momentra.next` | Distinct Firebase Android app registration |
| iOS Next (main) | `resolvingpoint.momentra` | **Same pattern as legacy product id** — side-by-side install risk |
| API | `https://api.momentra.tech/` default | Overridable via `API_BASE_URL` |
| Google Web Client ID | BuildConfig / local.properties default present | Do not commit secrets beyond tracked client config |

---

## 4. Backend, auth, migrations, feature gates (summary)

Full matrix: `BACKEND_READINESS_MATRIX.md`.

| Area | On HEAD `227f4769` |
|------|---------------------|
| Live API | `backend/api` (Express `/v1`, `/admin/api`) — also `backend/typescript` tree present historically |
| Auth | Firebase Auth middleware; `ALLOW_DEV_AUTH` local bypass |
| Bootstrap | Device/bootstrap + `FEATURE_FLAGS` env JSON |
| Business | Legacy `/v1/business|/companies|/company/invites` fail-closed; `/v1/biz` gated by `BIZ_V1_RUNTIME` (default off) |
| FRDS | Through **V128** in `frds/manifest/MIGRATION_ORDER.txt` |
| V129–V132 | **Missing on HEAD**; present on PMA01 tip `692a7f75` |

---

## 5. Reusable assets

| Asset class | Location | Status |
|-------------|----------|--------|
| Design tokens (source) | `design/tokens/{personal,business}.tokens.json` | Present |
| Artwork | `design/assets/personal/artwork`, `design/assets/business/*` | Present |
| Official logo | `design/momentra-official-logo.png`, theme drawables in Next hosts | Present |
| Fonts (design/) | No `.ttf`/`.otf` under `design/` found in this audit | **Gap** — system/Compose defaults on Next |
| Lottie / motion JSON | No dedicated lottie tree found under `design/` | **Gap** |
| Generated design outputs | `tools/design-pipeline` → committed Generated paths | Do not hand-edit Generated |
| HTML prototypes | `momentra screens/` (~73MB) | Visual authority only — not WebView UI |

---

## 6. Approved functional docs & HTML authorities

| Kind | Path |
|------|------|
| Master HTML V1.7 | `momentra screens/complete/Momentra_Master_Unified_V1_7_Complete.html` |
| Master functional DOCX | `momentra screens/complete/Momentra_Master_V1_7_Complete_Functional_UI_UX_Backend_Contract.docx` |
| Global V1.4 | `momentra screens/complete/Momentra_Global_App_States_V1_4_Complete.html` |
| Personal V4.5 | `momentra screens/personal/Momentra_Personal_Unified_V4_5.html` |
| Personal icon catalogue | `momentra screens/personal/Momentra_Personal_Icon_Catalogue.html` |
| Group V9.0 / Community V2.3 | `momentra screens/group/commnunity/Momentra_Group_Unified_V9_0_Community_V2_3_Roles.html` (+ companion DOCX/handbook) |
| Business V6 | `momentra screens/momentra business screens/momentra_business_unified_v6.html` |
| 191 registry | `docs/audit/a01-a04/screen_registry_191_from_master_v1_7.csv` |
| PMA93 | `docs/implementation/personal-master-acceptance/` |
| F05 global states | `docs/implementation/f05/` |
| Prior NR pack | `docs/implementation/native-rebuild/nr00-nr01/` (+ worktree NR03) |

Hashes: see `DESIGN_AUTHORITY_MANIFEST.md`.

---

## 7. 191-screen registry verification

| Check | Result |
|-------|--------|
| File | `docs/audit/a01-a04/screen_registry_191_from_master_v1_7.csv` |
| Data rows | **191** |
| Unique `screenId` | **191** |
| Columns | `category,title,screenId,whenShown,primaryAction,functionalRule` |
| Category spread | App states 32; Group Shared Experiences/Living 20 each; … Master index 1 |

**R02 rule retained:** IDs are design/test locators (KEEP/ADAPT/DEFER dispositions in prior audits) — **not** 191 production routes.

Implementation matrix: `SCREEN_IMPLEMENTATION_REGISTRY.md`.
