# BUSINESS_PICKER_IMPLEMENTATION_REPORT

## Component

`BusinessSearchablePickerSheet` (Android Compose + SwiftUI)

## Behaviors

| Behavior | Status |
|---|---|
| Search by name / identifiers | PASS (debounce ~180ms) |
| Company scope filter on results | PASS (`companyId` must match workspace) |
| Party / product / account pickers | PASS (wired from Quick Add) |
| Category / location / unit / currency / source-tx | PARTIAL — reusable sheet ready; location/unit/currency/source pickers bind as callers add lambdas |
| Inline Add | PASS → MasterDataHost |
| Empty / loading / error | PASS |
| Nested Back | PASS (picker → form → chooser) |
| Preserve form draft while picking | PASS (state retained under host) |
| Keyboard-safe Save | PASS (`imePadding` Android; scroll on iOS) |
| Cross-company cache leak | Static PASS (filter + generation bump on company switch) |

## Live picker authorization

**BLOCKED** — requires disposable companies and master fixtures.
