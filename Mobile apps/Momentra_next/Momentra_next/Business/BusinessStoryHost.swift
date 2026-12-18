import FirebaseAuth
import SwiftUI
import UIKit

enum BusinessStorySession {
    static var userId: String { Auth.auth().currentUser?.uid ?? "" }
}

/// Configure a chapter, compose a live preview, then read it. The library lives only in this session.
struct BusinessStoryHost: View {
    static let persistenceBlockedMessage = "Saving a business story snapshot is blocked. This preview stays in this session only and was not written to the server."

    let kind: BusinessStoryKind
    let momentName: String
    let userId: String
    var initialPeriod: TradingReportingPeriod = .thisMonth
    @Binding var library: [BusinessStoryDocument]
    var onClose: () -> Void
    let compose: (TradingReportingPeriod) -> BusinessStoryDocument

    @State private var phase: Phase = .configure
    @State private var period: TradingReportingPeriod
    @State private var activeID: String?
    @State private var showBlocked = false
    @State private var showShare = false
    @State private var shareText = ""

    private enum Phase {
        case configure
        case generating
        case preview
    }

    init(
        kind: BusinessStoryKind,
        momentName: String,
        userId: String,
        initialPeriod: TradingReportingPeriod = .thisMonth,
        library: Binding<[BusinessStoryDocument]>,
        onClose: @escaping () -> Void,
        compose: @escaping (TradingReportingPeriod) -> BusinessStoryDocument
    ) {
        self.kind = kind
        self.momentName = momentName
        self.userId = userId
        self.initialPeriod = initialPeriod
        self._library = library
        self.onClose = onClose
        self.compose = compose
        _period = State(initialValue: initialPeriod)
    }

    var body: some View {
        Group {
            if phase == .preview, let active {
                BusinessStoryViewer(
                    document: active,
                    shareText: BusinessStoryShare.text(for: active, redacting: userId),
                    onClose: onClose,
                    onSave: { showBlocked = true },
                    onShare: { text in
                        shareText = text
                        showShare = true
                    }
                )
            } else {
                configureBody
            }
        }
        .alert("Can't save yet", isPresented: $showBlocked) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(Self.persistenceBlockedMessage)
        }
        .sheet(isPresented: $showShare) {
            BusinessStoryActivitySheet(text: shareText)
        }
    }

    private var active: BusinessStoryDocument? {
        library.wrappedValue.first { $0.id == activeID }
    }

    private var configureBody: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                HStack {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(kind.chapterTitle.uppercased())
                            .font(.jakarta(11, weight: .bold))
                            .foregroundStyle(MomentraTokens.brandGold)
                        Text(momentName)
                            .font(.jakarta(22, weight: .bold))
                            .foregroundStyle(UnifiedObsidian.textPrimary)
                    }
                    Spacer()
                    Button(action: onClose) {
                        Text("Close")
                            .font(.jakarta(14, weight: .semibold))
                            .foregroundStyle(UnifiedObsidian.textPrimary)
                            .padding(.horizontal, 14)
                            .padding(.vertical, 8)
                            .background(UnifiedObsidian.control)
                            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                    }
                    .buttonStyle(.plain)
                }

                TradingMuted("Eight pages from recorded figures. The chapter period labels the preview. It does not invent a historical snapshot.")

                VStack(alignment: .leading, spacing: 8) {
                    TradingEyebrow("Chapter period")
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 8) {
                            ForEach(TradingReportingPeriod.allCases) { option in
                                let selected = option == period
                                Button { period = option } label: {
                                    Text(option.label)
                                        .font(.jakarta(12, weight: selected ? .bold : .medium))
                                        .foregroundStyle(selected ? MomentraTokens.inkOnAccent : UnifiedObsidian.textPrimary)
                                        .padding(.horizontal, 14)
                                        .padding(.vertical, 10)
                                        .background(selected ? MomentraTokens.business : UnifiedObsidian.raised)
                                        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }
                }

                if phase == .generating {
                    HStack(spacing: 10) {
                        ProgressView().tint(MomentraTokens.business)
                        TradingMuted("Reading recorded figures…")
                    }
                } else {
                    Button(action: generate) {
                        Text("Generate preview")
                            .font(.jakarta(15, weight: .bold))
                            .foregroundStyle(MomentraTokens.inkOnAccent)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 14)
                            .background(MomentraTokens.business)
                            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                    }
                    .buttonStyle(.plain)
                }

                if !library.isEmpty {
                    TradingSectionTitle("This session")
                    TradingMuted("Previews stay on this screen until you leave the Moment. Nothing is saved.")
                    ForEach(library.wrappedValue) { item in
                        Button {
                            activeID = item.id
                            phase = .preview
                        } label: {
                            TradingCard {
                                Text(item.momentName)
                                    .font(.jakarta(15, weight: .bold))
                                    .foregroundStyle(UnifiedObsidian.textPrimary)
                                TradingMuted("\(item.kind.chapterTitle) · \(item.period.label) · \(item.pages.count) pages")
                                TradingStatusPill("STORY/LIVE", accent: MomentraTokens.brandGold)
                            }
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
            .padding(20)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .background(UnifiedObsidian.canvas.ignoresSafeArea())
    }

    private func generate() {
        phase = .generating
        Task { @MainActor in
            let document = compose(period)
            var next = library
            next.insert(document, at: 0)
            library = next
            activeID = document.id
            phase = .preview
        }
    }
}

private struct BusinessStoryActivitySheet: UIViewControllerRepresentable {
    let text: String

    func makeUIViewController(context: Context) -> UIActivityViewController {
        let controller = UIActivityViewController(activityItems: [text], applicationActivities: nil)
        if let pop = controller.popoverPresentationController {
            pop.sourceView = context.coordinator.anchor
            pop.sourceRect = CGRect(x: 0, y: 0, width: 1, height: 1)
            pop.permittedArrowDirections = []
        }
        return controller
    }

    func updateUIViewController(_ uiViewController: UIActivityViewController, context: Context) {}

    func makeCoordinator() -> Coordinator { Coordinator() }

    final class Coordinator {
        let anchor = UIView()
    }
}
