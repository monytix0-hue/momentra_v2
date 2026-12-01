import SwiftUI

/// Preview a company invite before the parent redeems it.
struct CompanyJoinConfirmSheet: View {
    let code: String
    var onClose: () -> Void
    /// Redeem the invite. Throw to keep the sheet open and show the error.
    var onJoin: () async throws -> Void

    @StateObject private var createModel = MomentCreateModel()
    @State private var preview: CompanyInvite?
    @State private var loading = true
    @State private var submitting = false
    @State private var error: String?

    private let bg = Color(hex: "#161B26")
    private let field = Color(hex: "#252230")
    /// TradingInvitePalette accent — business teal (APK `TradingInvitePalette`), not Group orange.
    private let accent = Color(hex: "#0FBA82")
    private let accentSoft = Color(hex: "#5EE0B0")

    var body: some View {
        ZStack(alignment: .top) {
            bg.ignoresSafeArea()
            VStack(spacing: 0) {
                Capsule()
                    .fill(Color(hex: "#625E70"))
                    .frame(width: 48, height: 4)
                    .padding(.top, 12)
                VStack(alignment: .leading, spacing: 16) {
                    HStack {
                        Text("Join business")
                            .font(.plusJakarta(size: 20, weight: .heavy))
                            .foregroundStyle(.white)
                        Spacer()
                        Button("Close", action: onClose)
                            .font(.plusJakarta(size: 13, weight: .semibold))
                            .foregroundStyle(accent)
                            .disabled(submitting)
                    }
                    if loading {
                        ProgressView().tint(accent)
                    } else if let preview {
                        VStack(alignment: .leading, spacing: 8) {
                            Text(preview.title.isEmpty ? "Business invite" : preview.title)
                                .font(.plusJakarta(size: 18, weight: .bold))
                                .foregroundStyle(.white)
                            if let role = preview.operatingRole, !role.isEmpty {
                                Text("Role · \(role)")
                                    .font(.plusJakarta(size: 12, weight: .semibold))
                                    .foregroundStyle(Color(hex: "#9E9AA8"))
                            }
                            Text(statusCopy(for: preview.status))
                                .font(.plusJakarta(size: 12))
                                .foregroundStyle(Color(hex: "#9E9AA8"))
                        }
                        .padding(16)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(field)
                        .clipShape(RoundedRectangle(cornerRadius: 14))
                    }
                    if let error {
                        Text(error)
                            .font(.plusJakarta(size: 12, weight: .semibold))
                            .foregroundStyle(Color(hex: "#F87171"))
                    }
                    Button(action: join) {
                        Text(submitting ? "Joining…" : "Join business")
                            .font(.plusJakarta(size: 15, weight: .heavy))
                            .foregroundStyle(Color(hex: "#14121B"))
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 14)
                            .background(
                                LinearGradient(colors: [accent, accentSoft], startPoint: .leading, endPoint: .trailing),
                                in: RoundedRectangle(cornerRadius: 14)
                            )
                    }
                    .buttonStyle(.plain)
                    .disabled(submitting || loading || preview == nil)
                    .opacity(loading || preview == nil || submitting ? 0.45 : 1)
                }
                .padding(20)
                Spacer()
            }
        }
        .interactiveDismissDisabled(submitting)
        .task(id: code) { await loadPreview() }
    }

    private func statusCopy(for status: String) -> String {
        switch status.uppercased() {
        case "PENDING", "ACTIVE", "OPEN":
            return "Ready to join this business."
        default:
            return "Invite status: \(status)"
        }
    }

    private func loadPreview() async {
        loading = true
        error = nil
        preview = await createModel.previewCompanyInvite(code: code)
        if preview == nil {
            error = "Invite not found or no longer valid."
        }
        loading = false
    }

    private func join() {
        guard !submitting, preview != nil else { return }
        submitting = true
        error = nil
        Task {
            do {
                try await onJoin()
            } catch {
                self.error = error.localizedDescription
                submitting = false
            }
        }
    }
}
