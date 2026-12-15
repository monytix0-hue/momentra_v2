# NXT-00 — Native architecture plan (Android + iOS)

**Status:** Proposal for review — **no implementation in NXT-00**.  
**Hosts:** `Mobile apps/APK_NXT` ↔ `Mobile apps/Momentra_next` only.  
**Reuse:** Firebase, API base, debug keystore / Info.plist patterns from audited Next/legacy — **do not** import legacy navigation hosts, competing themes, WebView shells, or full feature trees.

Builds on NR01 boundaries (`docs/implementation/native-rebuild/nr00-nr01/11_SHARED_NATIVE_MODULE_BOUNDARIES.md`) and F05 global-state contracts.

---

## 1. Design tokens & reusable components

| Layer | Approach |
|-------|----------|
| Tokens | Single semantic map: canvas `#081426`, global primary `#FF9B32`, context fills Personal/Group/Business; mirror `MomentraTokens` (Android) / `MomentraTokens` (iOS) — expand from `design/tokens/*.json` + design pipeline, not hand-edit Generated |
| Components | Shared catalogue: buttons, cards, list rows, charts (later), form fields, sheets, empty/error/loading — parity names Android↔iOS |
| Icons / logo | Approved Momentra logo asset; Personal icon catalogue as locator for Personal; no emoji chrome |
| Fonts / motion | **Gap today** — no design font files found; adopt explicit font package when product supplies; motion via Compose/SwiftUI, not Lottie until assets land |

---

## 2. Navigation & context switching

| Concern | Contract |
|---------|----------|
| Shell | Exactly one Master chrome: logo, context switcher (Personal/Group/Business), bottom nav Pulse / Moments / Add / Life / Memory |
| Context switch | Bump `ShellSession` generation; cancel in-flight loads; no cross-context state bleed |
| Feature routes | Per-context NavHost / NavigationStack; screen IDs from 191 registry as test tags / analytics locators — **not** 191 route objects |
| Deeplinks | Manifest/Info.plist already declares invite/`j`/`c` patterns on Android Next — keep Group `/j/` vs company `/c/` distinct |

---

## 3. Authentication & session

| Phase | UI | Rules |
|-------|----|-------|
| Checking / Authenticating / Bootstrapping | Canvas spinner | No fake success |
| SignedOut | Sign-in (email/password + Google; Apple when configured) | Real Firebase only |
| BootstrapFailed | Retry / Sign out | Keep Firebase session; no invented identity |
| Authenticated | Root shell | Identity from `GET /v1/me` (+ bootstrap flags) |

Secure storage / biometric: defer until NR/NXT security slice; reuse audited patterns.

---

## 4. API client & typed contracts

| Item | Plan |
|------|------|
| Transport | HTTPS only in release; OkHttp/URLSession + Retrofit or typed fetch |
| Auth header | Firebase ID token bearer |
| Contracts | Prefer OpenAPI-generated types **or** hand-maintained DTOs kept in lockstep with `openapi/momentra-v1*.yaml` — regenerate; do not drift |
| Errors | Map HTTP + `code` to F05 recovery; Business inactive → dedicated unavailable panel |
| Idempotency | Commands use server idempotency keys when mutating (ME/runCommand lineage) |

Main Next today: minimal `ApiClient` / `APIClient` for `/v1/me` only — expand per slice.

---

## 5. State management

| Platform | Proposal |
|----------|----------|
| Android | `ViewModel` + `StateFlow` / Compose; shell session as shared holder; feature VMs scoped to nav graph |
| iOS | `ObservableObject` / `@Observable` + `@StateObject` at root; shell session generation |
| Cross-cutting | Unidirectional: intent → VM → repository → API/DB cache; no dual write to legacy hosts |

Avoid module-level mutable request state.

---

## 6. Local persistence & offline

| Capability | Plan |
|------------|------|
| Session | Firebase persistence |
| Drafts / durable recovery | F07 register patterns — local draft store before server ack |
| Read cache | Optional Room / SwiftData for projections — **after** online correctness; LIVE-DATA-01 forbids fake fills |
| Offline UI | Explicit offline/error states (Global V1.4); airplane evidence already in NR packs |

---

## 7. Error, loading, empty

| State | Authority | Behavior |
|-------|-----------|----------|
| Loading | Global V1.4 | Non-blocking where possible; shell spinner only for auth bootstrap |
| Empty | Context empty kits (Personal/Group/Business) | CTA from registry `primaryAction`; no placeholder metrics |
| Error / retry | F05 resolver | Retry, sign-out, or unavailable — never silent coerce |
| Business inactive | R03 | Fail-closed copy; no legacy `/v1/business` calls |

---

## 8. Bottom sheets & Quick Adds

| Item | Plan |
|------|------|
| Host | Center Add tab opens context-aware sheet stack |
| Personal Quick Adds | Wire to `/v1/personal/*` only after PMA migrations present |
| Group / Business | Deferred slices; Business sheets stay unavailable while runtime off |
| Acceptance | Sheet matches vertical HTML + Master chrome; no WebView |

---

## 9. Feature gates

| Gate | Client behavior |
|------|-----------------|
| Bootstrap `featureFlags` | Hide/disable incomplete capabilities |
| `businessRuntimeActive` | Business tab content → unavailable |
| Apple Sign-In Android | `APPLE_SIGNIN_ENABLED` BuildConfig (default false) |
| Dev auth | Never in release builds |

---

## 10. Testing architecture

| Layer | Android | iOS |
|-------|---------|-----|
| Unit | JUnit + VM/repository tests | XCTest |
| UI | Compose / Espresso; Maestro later for flows | XCUITest (scaffold present) |
| Contract | API tests against disposable DB only | Same backend suites |
| Visual | Screenshot triplets vs Master HTML (NR01 pattern) | Mac required — Linux = NOT_EXECUTED |
| Locators | `screenId` from 191 registry as test tags | Same IDs |

Do not claim iOS visual parity from Linux.

---

## 11. Accessibility & localization

| Concern | Plan |
|---------|------|
| Touch targets | ≥48dp / ≥44pt (Add already called out in NR01) |
| Semantics | Content descriptions / accessibility labels on nav and CTAs |
| Dynamic type | Prefer scalable text styles |
| Localization | String tables from day one of feature slices; en baseline first |
| Color | Maintain contrast on dark canvas; context fills with dark ink on switcher |

---

## Module boundary map (target)

```
app entry → auth gateway → root shell
                ├─ theme / tokens / components
                ├─ session / context
                ├─ data (api, auth, local)
                └─ features/
                     personal/ | group/ | business/ | global/
```

Feature modules start as unavailable stubs until their NXT slice opens.

---

## Explicit non-goals (NXT-00 / early NXT)

- Kotlin Multiplatform shared UI (optional later; not required to start)  
- Importing legacy `apk/` or `momentra/` screen trees  
- Enabling Business runtime to “finish” the architecture  
- Treating 191 IDs as 191 Nav destinations  
