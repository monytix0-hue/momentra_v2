import SwiftUI

/// DEBUG-only gallery of all Global V1.1 catalogue screens for visual verification.
struct GlobalV11GalleryView: View {
    var onClose: () -> Void
    @State private var selected: String?

    var body: some View {
        if let selected {
            VStack(spacing: 0) {
                Button("← Gallery") { self.selected = nil }
                    .font(.jakarta(14, weight: .bold))
                    .foregroundStyle(GlobalV11Tokens.gold)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, 16)
                    .padding(.vertical, 8)
                GlobalV11Host(initialId: selected, preview: true, onClose: { self.selected = nil })
            }
            .background(GlobalV11Tokens.canvas.ignoresSafeArea())
        } else {
            VStack(alignment: .leading, spacing: 8) {
                Text("Global V1.1 references")
                    .font(.jakarta(22, weight: .bold))
                    .foregroundStyle(GlobalV11Tokens.text)
                Text("\(GlobalScreenCatalog.screens.count) V1.1 Global screens · DEBUG · PREVIEW_FIXTURE")
                    .font(.jakarta(13))
                    .foregroundStyle(GlobalV11Tokens.muted)
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 0) {
                        ForEach(GlobalScreenCatalog.screens) { entry in
                            Button {
                                selected = entry.screenId
                            } label: {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(entry.title).font(.jakarta(15, weight: .semibold)).foregroundStyle(GlobalV11Tokens.text)
                                    Text("\(entry.category) · \(entry.screenId)").font(.jakarta(12)).foregroundStyle(GlobalV11Tokens.muted)
                                }
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .padding(.vertical, 10)
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
                Button("Close", action: onClose)
                    .font(.jakarta(14, weight: .bold))
                    .foregroundStyle(GlobalV11Tokens.light)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 12)
                    .background(GlobalV11Tokens.secondaryBtn)
                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
            }
            .padding(16)
            .background(GlobalV11Tokens.canvas.ignoresSafeArea())
        }
    }
}
