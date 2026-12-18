import SwiftUI

private let RetailAccent = Color(hex: 0x76D9FA)

/// Unified Retail stock entry (V2.3 / V6.0) — Receive / Adjust / Move / Request.
struct RetailStockHost: View {
    let onBack: () -> Void
    let onAction: (BizQuickAddAction) -> Void

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                Text("STOCK")
                    .font(.jakarta(11, weight: .bold))
                    .foregroundStyle(RetailAccent)
                Text("One place for physical movements.")
                    .font(.jakarta(22, weight: .bold))
                    .foregroundStyle(UnifiedObsidian.textPrimary)
                Text("Balances come from the server inventory ledger. Unsupported request transitions stay unavailable.")
                    .font(.jakarta(13))
                    .foregroundStyle(UnifiedObsidian.textSecondary)

                stockTile("Receive", "Incoming accepted quantity · ReceiveGoods") { onAction(.receiveGoods) }
                stockTile("Adjust", "Count or correct · AdjustStock") { onAction(.adjustStock) }
                stockTile("Move", "Transfer between locations · RequestStockTransfer") { onAction(.transferStock) }
                stockTile("Issue / dispatch", "Tracked outbound where eligible · DispatchGoods") { onAction(.issueStock) }

                Button("Close", action: onBack)
                    .font(.jakarta(14, weight: .semibold))
                    .foregroundStyle(RetailAccent)
                    .padding(.top, 8)
            }
            .padding(16)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .background(UnifiedObsidian.canvas.ignoresSafeArea())
    }

    private func stockTile(_ title: String, _ subtitle: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 4) {
                Text(title).font(.jakarta(16, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
                Text(subtitle).font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
            }
            .padding(16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(UnifiedObsidian.raised)
            .overlay(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .stroke(UnifiedObsidian.border, lineWidth: 1)
            )
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        }
        .buttonStyle(.plain)
    }
}
