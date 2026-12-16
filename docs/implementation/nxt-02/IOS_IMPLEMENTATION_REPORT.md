# IOS_IMPLEMENTATION_REPORT

SwiftUI Global sources under `Mobile apps/Momentra_next/Momentra_next/Global/`:
- GlobalScreenCatalog.swift (68 + 32)
- GlobalAuthViews.swift
- GlobalSettingsViews.swift (includes signed-out host)

Root wiring: `MomentraRootView` → GlobalSignedOutHostView / settings / device lock; `RootShellView` opens settings + Personal Pulse.

Xcode synchronized root group auto-includes new files.
