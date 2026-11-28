import SwiftUI

/// Shared Pulse / Moments / Life / Memory composition for every V12 business vertical.
///
/// Extracted from `OperatingMomentHubView.operatingV12Body` so each vertical file in `Verticals/`
/// reuses one screen composition instead of re-stating the four `OperatingV12*Screen` calls. The
/// only per-vertical variation is the `onViewAll` routing (which sheet to open) and the
/// Manufacturing board-strip wrapper, both passed in.
struct VerticalTabScreens: View {
    let ctx: HubContext
    /// Vertical-specific: routes a "View all" code to that vertical's sheet.
    let onViewAll: (String) -> Void

    private var theme: OperatingV12Theme { ctx.theme }

    /// Shared capture routing: the V12 hub verticals open the capture sheet.
    private func onCapture(_ code: String) {
        BusinessMomentFamilyConfig.setPendingQuickAdd(momentId: ctx.momentId, code: code)
        ctx.onCapture(code.uppercased())
    }

    /// Wrap Pulse/Life in the Manufacturing board strip when the vertical needs it.
    @ViewBuilder
    private func withBoardStrip(_ screen: some View) -> some View {
        if ctx.showsBoardStrip {
            VStack(alignment: .leading, spacing: 16) {
                ManufacturingBoardStrip(model: ctx.projection, onViewAll: onViewAll)
                screen
            }
        } else {
            screen
        }
    }

    var body: some View {
        switch ctx.tab {
        case .pulse:
            withBoardStrip(
                OperatingV12PulseScreen(
                    model: ctx.projection,
                    theme: theme,
                    onCapture: onCapture,
                    onViewAll: onViewAll,
                    onOpenRow: { ctx.onOpenRow($0) }
                )
            )
        case .moments:
            OperatingV12MomentsScreen(
                model: ctx.projection,
                theme: theme,
                onCapture: onCapture,
                onViewAll: onViewAll,
                onOpenRow: { ctx.onOpenRow($0) }
            )
        case .life:
            withBoardStrip(
                OperatingV12LifeScreen(
                    model: ctx.projection,
                    theme: theme,
                    onCapture: onCapture,
                    onViewAll: onViewAll,
                    onOpenRow: { ctx.onOpenRow($0) }
                )
            )
        case .memory:
            OperatingV12MemoryScreen(
                model: ctx.projection,
                theme: theme,
                onCapture: onCapture,
                onStory: { ctx.onGenerateStory() },
                onViewAll: onViewAll,
                onOpenRow: { ctx.onOpenRow($0) }
            )
        case .quickAdd:
            EmptyView()
        }
    }
}
