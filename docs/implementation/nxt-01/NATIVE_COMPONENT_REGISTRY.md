# NXT-01D — Native component registry

## Foundation (Android — designsystem package)

| Component | File | Prototype alignment |
|-----------|------|---------------------|
| DesignSystemTheme / colors | `DesignSystemTheme.kt` | Context fills |
| Primary / Secondary / Tertiary / Destructive buttons | `MomentraDesignComponents` / `MomentraButtonsExtra` | Dark ink on accent |
| Text / amount inputs, chips, selection rows | `MomentraDesignComponents` | Personal forms |
| Fields (notes, quantity, split, …) | `MomentraFields.kt` | Quick Add |
| Cards / banners / memory tile | `MomentraCards.kt` | Pulse / Memory |
| Charts | `MomentraCharts.kt` | Analytics widgets |
| Sheet host / form sheet / discard | `MomentraSheetHost.kt` | Bottom sheets |
| Stacked / draft-aware sheets | `MomentraStackedSheets.kt` | Nested sheets |
| App state panel | `MomentraAppStates.kt` | Empty/error/loading |
| Icons / illustrations | `MomentraIconRegistry.kt` | Personal catalogue |
| Segmented / filter chips | `MomentraButtonsExtra.kt` | Chrome |
| Catalogue (DEBUG) | `Nr02ComponentCatalogue.kt` | Internal QA |
| Window size helpers | `shell/components/WindowSizeSupport.kt` | Responsive sheets |

## Momentra shell

| Component | Android | iOS |
|-----------|---------|-----|
| Context switcher | `RootShell.ContextSwitcher` | `ContextSwitcher` |
| Bottom nav | `ShellBottomNav` | `ShellBottomNav` |
| Root / auth | `MomentraRoot` / SignIn | `MomentraRootView` / SignInView |
| NXT-01 references | `Nxt01ReferenceHost` | `Nxt01ReferenceHost` |

## iOS foundation status

Tokens expanded in `Theme/MomentraTokens.swift`. Primary/secondary buttons + preview cards in reference module. Full DS port of every Android component = **IN_PROGRESS / GAP** (blocked on macOS compile verification).

## NR03 reuse policy

Selective copy after fidelity check (fonts, tokens, designsystem, global tour, catalogue drawables, WindowSizeSupport). **No wholesale NR03 tree copy.**
