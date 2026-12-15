# NXT-01E — Native architecture report

## Hosts only

- Android: `Mobile apps/APK_NXT`
- iOS: `Mobile apps/Momentra_next`
- No legacy `apk/` / `momentra/` edits for NXT-01 feature work

## Layers

| Concern | Android | iOS |
|---------|---------|-----|
| Navigation / destinations | `ShellDestination`, RootShell | Same model in Swift |
| Context switching | `AppContext` + session generation cancel | `AppContextKind` + `ShellSession` |
| Auth state | `AuthViewModel` / Firebase | `AuthViewModel` |
| API | Typed `APIClient` + bootstrap | `APIClient` + bootstrap models |
| Secure storage / session | Existing NR01 patterns | Existing |
| Feature gates | Business fail-closed on `businessRuntimeActive`; Personal money **V129–V132 gated** in reference expense UI | Mirrored messaging |
| Loading / error | Auth phases + `UnavailablePanel` + `MomentraAppStatePanel` | Same |
| Localization / a11y | Semantics labels on chrome; full i18n TBD | accessibilityLabel on controls |
| Test fixtures | `PREVIEW_FIXTURE` labels; DEBUG catalogue gate | Preview-only copy |
| Design system | Compose DS under `ui/designsystem` | Tokens + reference components |

## Gates

- Personal endpoints needing V129–V132: **explicitly gated** (expense reference shows gate banner; no fabricated live money).
- Business: **fail-closed** when runtime inactive (shell + Business Pulse reference).

## NR03

Reuse only verified components (see component registry). Architecture remains command/projection-aware at API boundary without backend/migration changes in NXT-01.
