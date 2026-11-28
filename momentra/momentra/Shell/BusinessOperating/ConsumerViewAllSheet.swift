import SwiftUI

/// Identifiable wrapper so the hub can present `.sheet(item:)` for BrightCare View-all.
struct ConsumerViewAllRequest: Identifiable, Equatable {
    let widgetId: String
    var id: String { widgetId }
}

/// Real-backend Consumer Services View-all for the 18 BrightCare widgets (17 when GST ≠ YES).
/// Loads `GET /widgets/:id/sources`. Never fabricates zeros. Stops the Trading View-all fallback. Never uses Trading "Current Business", "Buyers & Channels",
/// "People & Activity" on L4, or "Fulfilment Memory".
struct ConsumerViewAllSheet: View {
    let widgetId: String
    let momentId: String
    let model: OperatingProjectionPayload
    var onDismiss: () -> Void
    var onFooterAction: (String) -> Void

    private var theme: OperatingSheetTheme { .consumerService }
    private var canonical: String { ConsumerCapture.canonicalId(widgetId) }
    private var gstHidden: Bool { ConsumerCapture.isHiddenGst(canonical, gstTracking: model.gstTracking) }
    private var title: String { ConsumerCapture.title(canonical) }

    @State private var period = OperatingSheetChrome.periodFilters[0]
    @State private var status = "All"
    @State private var customFrom = Calendar.current.date(byAdding: .day, value: -30, to: Date()) ?? Date()
    @State private var customTo = Date()
    @State private var rows: [WidgetSourceRowPayload] = []
    @State private var formula: String?
    @State private var errorText: String?
    @State private var loading = true
    /// Consumer P1 drill-down extras (schedule, slots, staff, stock, packages, clients, win-back).
    @State private var detail: ConsumerWidgetDetailPayload?

    private var contextLine: String {
        let name = (model.title ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        return "\(name.isEmpty ? "BrightCare" : name) · \(period) · recorded activity, newest first"
    }

    private var footerAction: String {
        switch canonical {
        case "P03", "L03": return "PAYMENT"
        case "P04", "M04": return "ATTENTION"
        case "ME01", "ME02", "ME03", "ME04": return "MEMORY"
        default: return "SERVICE"
        }
    }

    private var footerCta: String {
        switch footerAction {
        case "PAYMENT": return "Record payment"
        case "ATTENTION": return "Resolve all"
        case "MEMORY": return "Open Memory"
        case "SERVICE": return "Finalize Charge"
        default: return "Finalize Charge"
        }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: 10) {
                HStack {
                    Text(title)
                        .font(.system(size: 22, weight: .semibold))
                        .foregroundStyle(theme.ink)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    Button(action: onDismiss) {
                        Text("✕").font(.system(size: 16)).foregroundStyle(theme.body)
                            .padding(.horizontal, 10).padding(.vertical, 6)
                    }
                    .accessibilityLabel("Close")
                }
                Text(contextLine).font(.system(size: 12)).foregroundStyle(theme.body)
                if !gstHidden {
                    chipRow(OperatingSheetChrome.periodFilters, selected: period) { period = $0 }
                    if ClientMarketingViewAll.periodQuery(period) == "custom" {
                        HStack {
                            DatePicker("From", selection: $customFrom, displayedComponents: .date)
                            DatePicker("To", selection: $customTo, in: customFrom..., displayedComponents: .date)
                        }
                        .font(.system(size: 12))
                        .foregroundStyle(theme.body)
                        .tint(theme.accent)
                    }
                    chipRow(["All", "Open", "Done", "Overdue", "Settled"], selected: status) { status = $0 }
                }
            }
            .padding(.horizontal, 17)
            .padding(.top, 18)

            ScrollView {
                VStack(alignment: .leading, spacing: 8) {
                    if gstHidden {
                        Text("GST Position is hidden while GST tracking is off.")
                            .font(.system(size: 13)).foregroundStyle(theme.body)
                            .padding(.top, 24)
                    } else if loading {
                        ProgressView().tint(theme.accent).frame(maxWidth: .infinity).padding(.top, 24)
                    } else if let errorText {
                        Text(errorText).font(.system(size: 13)).foregroundStyle(theme.negative)
                    } else if rows.isEmpty {
                        Text("No recorded activity for this widget yet. Nothing is estimated.")
                            .font(.system(size: 13)).foregroundStyle(theme.body)
                            .padding(.top, 12)
                    } else {
                        ForEach(Array(rows.enumerated()), id: \.offset) { _, row in
                            sourceRow(row)
                        }
                    }
                    if !gstHidden, !loading {
                        ConsumerP1CardsView(cards: ConsumerP1.viewAllCards(detail, currency: model.currency))
                    }
                    if let formula, !formula.isEmpty, !gstHidden {
                        Text(formula).font(.system(size: 11)).foregroundStyle(theme.body.opacity(0.8))
                    }
                }
                .padding(.horizontal, 17)
                .padding(.vertical, 12)
            }

            VStack(alignment: .leading, spacing: 8) {
                if !gstHidden {
                    Text(rows.isEmpty ? "No recorded rows" : "Showing \(rows.count) · recorded activity only")
                        .font(.system(size: 12)).foregroundStyle(theme.body)
                }
                Button {
                    onFooterAction(footerAction)
                    onDismiss()
                } label: {
                    Text(footerCta)
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundStyle(.white)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 14)
                        .background(theme.accent)
                        .clipShape(RoundedRectangle(cornerRadius: 14))
                }
            }
            .padding(.horizontal, 17)
            .padding(.vertical, 12)
        }
        .background(theme.canvas.ignoresSafeArea())
        .presentationDetents([.large])
        .presentationDragIndicator(.visible)
        .task(id: "\(period)|\(status)|\(customFrom.timeIntervalSince1970)|\(customTo.timeIntervalSince1970)|\(canonical)") {
            await load()
        }
    }

    private func load() async {
        if gstHidden {
            rows = []
            formula = nil
            errorText = nil
            loading = false
            return
        }
        loading = true
        errorText = nil
        let p = ClientMarketingViewAll.periodQuery(period)
        let fmt = DateFormatter()
        fmt.calendar = Calendar(identifier: .gregorian)
        fmt.locale = Locale(identifier: "en_US_POSIX")
        fmt.dateFormat = "yyyy-MM-dd"
        do {
            let payload = try await APIClient.shared.getBusinessMomentWidgetSources(
                momentId: momentId,
                widgetId: canonical,
                period: p,
                status: ClientMarketingViewAll.statusQuery(status),
                from: p == "custom" ? fmt.string(from: customFrom) : nil,
                to: p == "custom" ? fmt.string(from: customTo) : nil
            )
            rows = payload.sources
            formula = payload.formula
            detail = payload.consumer
        } catch {
            rows = []
            detail = nil
            errorText = (error as? LocalizedError)?.errorDescription ?? "Couldn't load this list. Pull to retry."
        }
        loading = false
    }

    private func sourceRow(_ row: WidgetSourceRowPayload) -> some View {
        HStack(alignment: .top, spacing: 10) {
            VStack(alignment: .leading, spacing: 3) {
                Text(row.title.isEmpty ? row.eventType : row.title)
                    .font(.system(size: 14, weight: .semibold)).foregroundStyle(theme.ink)
                Text("\(String(row.occurredAt.prefix(10))) · \(row.eventType.replacingOccurrences(of: "_", with: " ").capitalized)")
                    .font(.system(size: 11)).foregroundStyle(theme.body)
            }
            Spacer(minLength: 8)
            VStack(alignment: .trailing, spacing: 3) {
                if let amount = row.amount, !amount.isEmpty {
                    Text(amount)
                        .font(.system(size: 14, weight: .semibold)).foregroundStyle(theme.ink)
                }
                if let ledger = row.ledgerStatus, !ledger.isEmpty {
                    Text(ledger.capitalized)
                        .font(.system(size: 10, weight: .semibold))
                        .foregroundStyle(theme.accent)
                        .padding(.horizontal, 8).padding(.vertical, 3)
                        .background(theme.accent.opacity(0.18))
                        .clipShape(Capsule())
                }
            }
        }
        .padding(12)
        .background(theme.inset)
        .clipShape(RoundedRectangle(cornerRadius: 12))
    }

    private func chipRow(_ options: [String], selected: String, onSelect: @escaping (String) -> Void) -> some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(options, id: \.self) { option in
                    let on = option == selected
                    Button { onSelect(option) } label: {
                        Text(option)
                            .font(.system(size: 12, weight: .semibold))
                            .foregroundStyle(on ? theme.ink : theme.body)
                            .padding(.horizontal, 13).padding(.vertical, 7)
                            .background(on ? theme.accent.opacity(0.22) : theme.inset)
                            .overlay(Capsule().stroke(on ? theme.accent.opacity(0.55) : theme.border, lineWidth: 1))
                            .clipShape(Capsule())
                    }
                }
            }
        }
    }
}
