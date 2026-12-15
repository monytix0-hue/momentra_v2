# NXT-00.1 — NR01 vs NR03 component comparison

**NR01 (implementation authority):** `/mnt/Coding/momentra/Mobile apps/{APK_NXT,Momentra_next}`  
**NR03 (reference only):** `.worktrees/native-rebuild-nr00/Mobile apps/{APK_NXT,Momentra_next}`  
**Rule:** Do **not** copy entire NR03 directories. Reuse only after verification.

Scale: Android config/source files ≈51 (NR01) vs ≈185 (NR03); Swift 15 vs 27.

---

## Classification legend

| Class | Meaning |
|-------|---------|
| **RETAIN** | Keep NR01 implementation as-is for NXT start |
| **REUSE AFTER VERIFICATION** | NR03 has useful code — port selectively after review |
| **REIMPLEMENT** | Need new work aligned to HTML authority; NR03 not authoritative |
| **DEFER** | Out of scope until later NXT phase |

---

## Component matrix

| Component | NR01 evidence | NR03 evidence | Classification | Notes |
|-----------|---------------|---------------|----------------|-------|
| **Build configuration** | `versionName` `0.1.0-nr01`, `versionCode` 1, compileSdk 36 | `0.3.0-nr03`, `versionCode` 3; different `build.gradle.kts` / `libs.versions.toml` hashes | **RETAIN** NR01 | Diff both Gradle files; do not wholesale replace |
| **Application ID (Android)** | `com.example.momentra` | `resolvingpoint.momentra.next` | **RETAIN** (no change w/o approval) | See identity audit; NR03 id registered in Firebase |
| **Bundle ID (iOS)** | `resolvingpoint.momentra` (pbx + plist) | `resolvingpoint.momentra.next` | **RETAIN** | Collision risk with legacy; change only with approval |
| **Navigation / shell** | `MomentraRoot`, `RootShell`, `ShellSession`, bottom nav + context switcher | Expanded shell + empty states + window size | **RETAIN** core; **REUSE AFTER VERIFICATION** empty-state helpers | NR01 is start; empty kits later |
| **Authentication** | Email/password + Google; `AuthViewModel` / `SignInScreen`/`SignInView` | + `CreateAccountScreen`/`CreateAccountView`, welcome/tour wiring | **RETAIN** sign-in; **REUSE AFTER VERIFICATION** create-account / welcome | Diff AuthViewModel / SignIn* |
| **API clients** | Minimal `ApiClient`/`APIClient` (`/v1/me`) | Extended account models/repos | **RETAIN** minimal; **REUSE AFTER VERIFICATION** account DTOs | Expand per NXT slice |
| **Secure storage** | **Absent** (no EncryptedSharedPreferences / Keychain helpers found) | **Absent** | **DEFER** | Design later; do not invent in 00.1 |
| **State management** | VM + `ShellSession` generation; auth phases | Same + prefs / global resolver | **RETAIN** NR01 pattern; **REUSE AFTER VERIFICATION** `GlobalStateResolver`, onboarding prefs | |
| **Design tokens** | `MomentraTokens`, `MomentraNextTheme` | Tokens + `Type.kt` + DesignSystem package | **RETAIN** NR01 tokens; **REUSE AFTER VERIFICATION** design-system widgets | HTML remains visual authority |
| **Shared components** | Bootstrap failed panel, shell chrome | Catalogue, cards, charts, sheets, icons, stacked sheets | **REUSE AFTER VERIFICATION** (selective) | Port components one-by-one vs Master/Global HTML — not NR02 catalogue as product UI |
| **Onboarding / welcome** | Not on NR01 main | `Welcome*`, `OnboardingTour*`, `TourCopy`, first-use prefs | **REUSE AFTER VERIFICATION** | Against Global V1.4 / Master |
| **Settings / notifications** | Stub / absent | `GlobalSettings*`, `NotificationsInbox*` | **REUSE AFTER VERIFICATION** / **DEFER** Business | |
| **Testing infrastructure** | Example unit + instrumented; iOS XCTest scaffolds | Broader NR03 evidence packs | **RETAIN** scaffolds; **REIMPLEMENT** real coverage in NXT | Android compile blocked (no Java) |
| **Firebase integration** | FirebaseAuth init; `google-services.json` multi-client; iOS SPM Auth+Core+GSI | Same + `.next` client entries | **RETAIN** NR01 configs | Do not swap to NR03 plist/json without approval |
| **Feature screens (Personal/Group/Business)** | Unavailable / shell only | Still mostly shell + global | **DEFER** / **REIMPLEMENT** from HTML | Business fail-closed |
| **NR02 component catalogue gate** | Absent | `Nr02CatalogueGate`, catalogue screens | **DEFER** | Dev catalogue ≠ production |

---

## Files only on NR03 (illustrative — Android)

Design system / global / prefs / notifications / create-account / many `ic_cat_*.xml` drawables / catalogue icons — full list in audit temp `comm` output. **Selective reuse only.**

## Files only on NR01

Primarily `.idea/*` IDE metadata + shell sources that also exist on NR03 but **differ by hash**.

## Common files with content DIFF (must not blind-overwrite)

**Android:** `app/build.gradle.kts`, `google-services.json`, `ApiClient.kt`, `FirebaseAuthRepository.kt`, `AuthViewModel.kt`, `SignInScreen.kt`, `BootstrapFailedPanel.kt`, `MomentraNextTheme.kt`, `MomentraTokens.kt`, `libs.versions.toml`, (+ shell files if compared after path normalize)

**iOS:** `AuthViewModel.swift`, `SignInView.swift`, `APIClient.swift`, `MomentraRootView.swift`, `RootShellView.swift`, `MomentraTokens.swift`

---

## Decision summary

| Policy | Choice |
|--------|--------|
| Implementation host | **NR01 main-tree shells** |
| NR03 role | Reference library for verified ports |
| Default for conflicts | **Keep NR01** |
| Identifier changes | **Blocked** pending approval |
