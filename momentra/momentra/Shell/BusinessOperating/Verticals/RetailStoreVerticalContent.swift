import SwiftUI

/// RETAIL_STORE vertical — Pulse / Moments / Life / Memory + Quick Adds, plus the retail
/// "View all" sheet. Owns its own view-all state; shared chrome & sheets stay in the host.
struct RetailStoreVerticalContent: View {
    let ctx: HubContext

    @State private var viewAll: RetailViewAllRequest? = nil

    var body: some View {
        Group {
            if ctx.tab == .quickAdd {
                quickAddForm
            } else {
                VerticalTabScreens(ctx: ctx, onViewAll: openViewAll)
            }
        }
        .sheet(item: $viewAll) { request in
            RetailViewAllSheet(
                widgetId: request.widgetId,
                momentId: ctx.momentId,
                model: ctx.projection,
                onDismiss: { viewAll = nil },
                onFooterAction: { action in
                    viewAll = nil
                    // Let the view-all sheet finish dismissing before presenting the next one.
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) {
                        switch action {
                        case "PAYMENT": ctx.onCapture("PAYMENT")
                        case "ATTENTION": ctx.onCapture("ISSUE")
                        case "MEMORY": ctx.onGenerateStory()
                        default: ctx.onCapture("SALE")
                        }
                    }
                }
            )
        }
    }

    private func openViewAll(_ code: String) {
        viewAll = RetailViewAllRequest(widgetId: code)
    }

    private var quickAddForm: some View {
        OperatingV12HubScreen(
            model: ctx.projection,
            theme: OperatingV12Theme.retailStore(),
            onCapture: { ctx.onCapture($0.uppercased()) },
            onOpenMasters: { ctx.onOpenMasters($0) }
        )
    }
}
