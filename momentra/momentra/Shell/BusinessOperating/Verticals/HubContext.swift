import SwiftUI

/// Shared inputs every business vertical view needs, bundled so the per-vertical files in
/// `Verticals/` take one value instead of a dozen parameters.
///
/// The host (`OperatingMomentHubView`) owns the shared state — projection, loading, the capture /
/// masters / activity sheets — and exposes it here as values + action closures. Each vertical owns
/// only its own view-all sheet + quick-add mode filter.
struct HubContext {
    let momentId: String
    let momentTypeCode: String?
    let companyId: String?
    let tab: OperatingHubTab
    let projection: OperatingProjectionPayload
    let widgets: WidgetsProjectionPayload?
    let palette: HubPalette

    // MARK: Actions back into the host's shared sheets / state.
    /// Open the capture sheet for a code (host sets `captureCode`).
    let onCapture: (String) -> Void
    /// Open the masters sheet on a tab (host sets `mastersTab`).
    let onOpenMasters: (String) -> Void
    /// Open the activity action row (host sets `activityActionRow`).
    let onOpenRow: (OperatingActivityPayload) -> Void
    /// Route a quick-add code out to the shell (host sets the pending code).
    let onQuickAddCode: (String) -> Void
    /// Generate the moment story (host opens the story config sheet).
    let onGenerateStory: () -> Void
    /// Switch the shell to Pulse (Saved-toast "View").
    let onOpenPulse: () -> Void
    /// Open the full attention list.
    let onViewAllAttention: () -> Void
    /// Jump to the Quick Adds tab.
    let onOpenQuickAdd: () -> Void
    /// Surface a background save failure banner in the host.
    let onBackgroundFailure: (String) -> Void
    /// A capture saved — host bumps `tick` and may show the Saved toast.
    let onSaved: () -> Void

    /// The resolved vertical for this context (subtype → enum).
    var vertical: BusinessOperatingVertical {
        BusinessOperatingVertical.forSubtype(momentTypeCode ?? projection.subtype)
            ?? .tradingWholesale
    }

    /// V12 theme for the current tab. Kept here so every vertical shares one lookup.
    var theme: OperatingV12Theme {
        OperatingV12Theme.forSubtype(projection.subtype ?? momentTypeCode, tab: tab)
    }

    /// Standard Production + Made-to-Order prepend the Manufacturing board strip to Pulse/Life.
    var showsBoardStrip: Bool {
        vertical == .standardProduction || vertical == .madeToOrder
    }
}
