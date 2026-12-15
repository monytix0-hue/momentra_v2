# NXT-01 — Asset registry

## Fonts

| Asset | Android | iOS | Prototype |
|-------|---------|-----|-----------|
| Plus Jakarta Sans (family) | Bundled under `app/src/main/res/font/` + `Type.kt` / `PlusJakartaSans` | **GAP** — system font until files added to Assets | Business V6 / Master type |

## Icons

| Source | Location | Notes |
|--------|----------|-------|
| Personal catalogue drawables | `APK_NXT/.../res/drawable*` + `MomentraIconRegistry` | Mapped IDs (`navigation-pulse`, `action-add`, …) |
| iOS SF Symbols (temporary chrome) | RootShell / bottom nav | Prototype catalogue icons not yet ported — **GAP** |

## Illustrations

| ID family | Android | iOS |
|-----------|---------|-----|
| Catalogue illustrations (`money`, `fitness`, …) | `MomentraIllustration` + drawables | Not ported — **GAP** |
| Logo wordmark | `R.drawable.momentra_logo` | `Image("MomentraLogo")` |

## Charts / motion

| Item | Status |
|------|--------|
| Donut / bar / trend / progress | Android `MomentraCharts.kt` present |
| Sheet transitions | Android `MomentraFormSheet` / stacked sheets; iOS `.sheet` detents |
| Prototype CSS keyframes | Mapped at high level; duration parity TBD in visual pass |

Do not substitute Material/SF defaults where catalogue assets exist.
