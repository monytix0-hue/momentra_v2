import SwiftUI

/// Company-scoped shared Business modules (NXT-B08).
struct BusinessSharedModulesHost: View {
    let companyId: String
    let companyName: String?
    let momentId: String?
    var onBack: () -> Void

    private enum Tab: String, CaseIterable, Identifiable {
        case action = "Action"
        case search = "Search"
        case connected = "Connected"
        case reports = "Reports"
        case documents = "Docs"
        case intelligence = "Intel"
        var id: String { rawValue }
    }

    @State private var tab: Tab = .action
    @State private var banner: String?
    @State private var actionItems: [[String: Any]] = []
    @State private var searchQ = ""
    @State private var searchHits: [[String: Any]] = []
    @State private var edges: [[String: Any]] = []
    @State private var connectedNote: String?
    @State private var insights: [[String: Any]] = []
    @State private var documents: [[String: Any]] = []
    @State private var categoryFilter = ""
    @State private var loading = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 10) {
                Button("← Company", action: onBack)
                    .foregroundStyle(MomentraTokens.business)
                Text(companyName ?? "Company")
                    .font(.jakarta(24, weight: .bold))
                    .foregroundStyle(UnifiedObsidian.textPrimary)
                Text("Shared modules · source-backed only")
                    .font(.jakarta(13))
                    .foregroundStyle(UnifiedObsidian.textSecondary)

                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 6) {
                        ForEach(Tab.allCases) { t in
                            Text(t.rawValue)
                                .font(.jakarta(12, weight: .semibold))
                                .foregroundStyle(tab == t ? UnifiedObsidian.canvas : UnifiedObsidian.textPrimary)
                                .padding(.horizontal, 10)
                                .padding(.vertical, 8)
                                .background(tab == t ? MomentraTokens.business : UnifiedObsidian.control)
                                .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                                .onTapGesture {
                                    tab = t
                                    Task { await loadForTab() }
                                }
                        }
                    }
                }

                if let banner {
                    Text(banner).font(.jakarta(12)).foregroundStyle(Color(red: 1, green: 0.7, blue: 0.66))
                }

                switch tab {
                case .action:
                    Text("Action Center").font(.jakarta(18, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
                    Text("Approvals and open obligations. No invented attention.")
                        .font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                    if actionItems.isEmpty && !loading {
                        card {
                            Text("No active requests").foregroundStyle(UnifiedObsidian.textPrimary)
                            Text("Empty is distinct from unavailable.")
                                .font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                        }
                    }
                    ForEach(Array(actionItems.enumerated()), id: \.offset) { _, item in
                        card {
                            Text(string(item, "title") ?? string(item, "kind") ?? "Item")
                                .foregroundStyle(UnifiedObsidian.textPrimary)
                            Text(string(item, "subtitle") ?? "")
                                .font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                        }
                    }
                case .search:
                    Text("Business Search").font(.jakarta(18, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
                    TextField("Search…", text: $searchQ)
                        .padding(10)
                        .background(UnifiedObsidian.control)
                        .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                        .foregroundStyle(UnifiedObsidian.textPrimary)
                    Button("Search") { Task { await runSearch() } }
                        .font(.jakarta(13, weight: .semibold))
                        .foregroundStyle(UnifiedObsidian.canvas)
                        .padding(.horizontal, 14)
                        .padding(.vertical, 10)
                        .background(MomentraTokens.business)
                        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                    ForEach(Array(searchHits.enumerated()), id: \.offset) { _, hit in
                        card {
                            Text(string(hit, "displayName") ?? string(hit, "entityId") ?? "")
                                .foregroundStyle(UnifiedObsidian.textPrimary)
                            Text([string(hit, "entityType"), string(hit, "subtitle")].compactMap { $0 }.joined(separator: " · "))
                                .font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                        }
                    }
                case .connected:
                    Text("Connected Moments").font(.jakarta(18, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
                    Text("Authorized stock-transfer relationships only.")
                        .font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                    ForEach(Array(edges.enumerated()), id: \.offset) { _, e in
                        card {
                            Text(string(e, "relationshipType") ?? "STOCK_TRANSFER")
                                .foregroundStyle(UnifiedObsidian.textPrimary)
                            Text("\(string(e, "sourceMomentId") ?? "") → \(string(e, "destinationMomentId") ?? "")")
                                .font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                        }
                    }
                    if let connectedNote {
                        card {
                            Text(connectedNote).font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                        }
                    }
                case .reports:
                    Text("Reports").font(.jakarta(18, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
                    card {
                        Text("Source-backed entry points").foregroundStyle(UnifiedObsidian.textPrimary)
                        Text("Obligations, accounts, pulse, and approval queue remain authoritative.")
                            .font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                    }
                case .documents:
                    Text("Document Center").font(.jakarta(18, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
                    Text("Authorized registry via media_upload + document_registry. No public file URLs.")
                        .font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                    TextField("Category filter (optional)", text: $categoryFilter)
                        .padding(10)
                        .background(UnifiedObsidian.control)
                        .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                        .foregroundStyle(UnifiedObsidian.textPrimary)
                    Button("Refresh") { Task { await loadDocuments() } }
                        .font(.jakarta(13, weight: .semibold))
                        .foregroundStyle(UnifiedObsidian.canvas)
                        .padding(.horizontal, 14)
                        .padding(.vertical, 10)
                        .background(MomentraTokens.business)
                        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                    if documents.isEmpty && !loading {
                        card {
                            Text("No documents").foregroundStyle(UnifiedObsidian.textPrimary)
                            Text("Empty is distinct from unavailable. Register after a COMPLETED media upload.")
                                .font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                        }
                    }
                    ForEach(Array(documents.enumerated()), id: \.offset) { _, d in
                        card {
                            Text(string(d, "title") ?? "Document").foregroundStyle(UnifiedObsidian.textPrimary)
                            Text([string(d, "categoryCode"), string(d, "status")].compactMap { $0 }.joined(separator: " · "))
                                .font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                            Text("Mediated retrieval only — expired/restricted media stays blocked.")
                                .font(.jakarta(11)).foregroundStyle(UnifiedObsidian.textSecondary)
                        }
                    }
                case .intelligence:
                    Text("Intelligence").font(.jakarta(18, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
                    Text("Deterministic facts only — no predictions.")
                        .font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                    ForEach(Array(insights.enumerated()), id: \.offset) { _, insight in
                        card {
                            Text(string(insight, "title") ?? string(insight, "insightId") ?? "")
                                .foregroundStyle(UnifiedObsidian.textPrimary)
                            Text("\(string(insight, "value") ?? "") \(string(insight, "unit") ?? "") · \(string(insight, "coverage") ?? "")")
                                .font(.jakarta(13)).foregroundStyle(MomentraTokens.business)
                            Text(string(insight, "definition") ?? "")
                                .font(.jakarta(11)).foregroundStyle(UnifiedObsidian.textSecondary)
                        }
                    }
                }
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 10)
        }
        .background(UnifiedObsidian.canvas.ignoresSafeArea())
        .task { await loadForTab() }
    }

    @ViewBuilder
    private func card<Content: View>(@ViewBuilder _ content: () -> Content) -> some View {
        VStack(alignment: .leading, spacing: 4, content: content)
            .padding(14)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(UnifiedObsidian.raised)
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
    }

    private func string(_ dict: [String: Any], _ key: String) -> String? {
        dict[key] as? String
    }

    private func loadForTab() async {
        loading = true
        banner = nil
        defer { loading = false }
        do {
            switch tab {
            case .action:
                let data = try await BusinessAPI.getActionCenter(companyId: companyId, momentId: momentId)
                actionItems = (data["items"] as? [[String: Any]]) ?? []
            case .connected:
                let data = try await BusinessAPI.getConnectedMoments(companyId: companyId, momentId: momentId)
                edges = (data["items"] as? [[String: Any]]) ?? []
                connectedNote = data["unavailableReason"] as? String
            case .intelligence:
                let data = try await BusinessAPI.getIntelligenceFacts(companyId: companyId, momentId: momentId)
                insights = (data["insights"] as? [[String: Any]]) ?? []
            case .documents:
                await loadDocuments()
            default:
                break
            }
        } catch {
            banner = error.localizedDescription
        }
    }

    private func loadDocuments() async {
        loading = true
        banner = nil
        defer { loading = false }
        do {
            let data = try await BusinessAPI.listBusinessDocuments(
                companyId: companyId,
                momentId: momentId,
                categoryCode: categoryFilter.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                    ? nil
                    : categoryFilter.trimmingCharacters(in: .whitespacesAndNewlines)
            )
            documents = (data["items"] as? [[String: Any]]) ?? []
        } catch {
            banner = error.localizedDescription
        }
    }

    private func runSearch() async {
        loading = true
        banner = nil
        defer { loading = false }
        do {
            let data = try await BusinessAPI.companySearch(
                companyId: companyId,
                q: searchQ.trimmingCharacters(in: .whitespacesAndNewlines),
                momentId: momentId
            )
            searchHits = (data["items"] as? [[String: Any]]) ?? []
        } catch {
            banner = error.localizedDescription
        }
    }
}
