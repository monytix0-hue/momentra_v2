# NXT-01C — Design token mapping (cross-platform)

**Source:** Approved HTML/CSS (NXT-00.1 extract) + native wrappers.  
**Rule:** Do not invent tokens where prototype values exist.

| Token | Prototype | Android (`MomentraTokens` / `MasterTokens`) | iOS (`MomentraTokens`) |
|-------|-----------|---------------------------------------------|------------------------|
| Canvas | `#081426` | `Canvas` / `Surfaces.Bg` | `canvas` |
| Canvas deep | `#070E19` | `Surfaces.BgDeep` | `canvasDeep` |
| Sheet / panel | `#10243A` | `Sheet` / `Surfaces.Sheet`/`Panel` | `sheet` |
| Card / surface | `#19354B` | `Card` / `Surfaces.Card`/`Surface` | `card` |
| Border | `#304D64` | `Border.Default` | `border` |
| Text primary | `#F4F7FC` | `Text` / `Ink.Primary` | `text` |
| Muted | `#94A3B8` | `Muted` | `muted` |
| Ink on accent | `#081426` | `InkOnAccent` | `inkOnAccent` |
| Personal | `#76D9FA` | `Personal` | `personal` |
| Group | `#BCA8FA` | `Group` | `group` |
| Business | `#00DCA0` | `Business` | `business` |
| Global / brand orange | `#FF9B32` | `GlobalPrimary` | `globalPrimary` |
| Success mint | `#79E9BC` | `Signal.Success` | `success` |
| Warning | `#FFCF71` | `Signal.Warning` | `warning` |
| Error | `#FF9CAE` | `Signal.Error` | `error` |
| Radius panel | 20px | `Radius.Panel` | `Radius.panel` |
| Radius card | 16px | `Radius.Card` | `Radius.card` |
| Radius control | 14px | `Radius.Control` | `Radius.control` |
| Typeface | Plus Jakarta Sans (Business/Master family) | `PlusJakartaSans` font family | System for now — **GAP:** bundle Jakarta on iOS next |

Context themes: `DesignSystemThemeId` PERSONAL / GROUP / BUSINESS / GLOBAL on Android; accent helpers on iOS.

Evidence swatch: `evidence/visual/token_swatch_native.png`.
