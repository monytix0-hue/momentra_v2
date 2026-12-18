import SwiftUI

struct BizPickerCategoryChip: Identifiable, Equatable {
    let categoryId: String?
    let label: String
    var id: String { categoryId ?? "__all__" }
}

struct BizPickerItem: Identifiable, Equatable {
    let id: String
    let title: String
    let subtitle: String
    /// Must always be the authorized company of the current workspace.
    let companyId: String
    var meta: [String: String] = [:]
}

/// Nested searchable picker — company-scoped; search lambda must already bind company + moment.
/// Supports optional horizontal category browse chips (NXT-B04.1 product browsing).
struct BusinessSearchablePickerSheet: View {
    let title: String
    let companyId: String
    let search: (String) async -> [BizPickerItem]
    let onSelect: (BizPickerItem) -> Void
    let onInlineAdd: (() -> Void)?
    let onBack: () -> Void
    let onClose: () -> Void
    var categories: [BizPickerCategoryChip] = []
    var selectedCategoryId: String? = nil
    var onSelectCategory: ((String?) -> Void)? = nil

    @State private var query = ""
    @State private var items: [BizPickerItem] = []
    @State private var loading = true
    @State private var error: String?
    @State private var searchTask: Task<Void, Never>?

    var body: some View {
        VStack(spacing: 0) {
            BizSetupTopBar(title: title, onBack: onBack, onClose: onClose)
            VStack(alignment: .leading, spacing: 12) {
                BizSetupField(label: "Search", value: $query, placeholder: "Name or identifier")
                    .onChange(of: query) { _, newValue in
                        scheduleSearch(newValue)
                    }
                if !categories.isEmpty, let onSelectCategory {
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 8) {
                            ForEach(categories) { chip in
                                let selected = chip.categoryId == selectedCategoryId
                                Button {
                                    onSelectCategory(chip.categoryId)
                                } label: {
                                    Text(chip.label)
                                        .font(.jakarta(12, weight: .medium))
                                        .foregroundStyle(selected ? MomentraTokens.inkOnAccent : UnifiedObsidian.textPrimary)
                                        .padding(.horizontal, 12)
                                        .padding(.vertical, 8)
                                        .background(selected ? MomentraTokens.business : UnifiedObsidian.control)
                                        .clipShape(Capsule())
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }
                    .onChange(of: selectedCategoryId) { _, _ in
                        scheduleSearch(query)
                    }
                }
                if loading {
                    ProgressView().tint(MomentraTokens.business)
                } else if let error {
                    Text(error).font(.jakarta(13)).foregroundStyle(MomentraTokens.error)
                } else if items.isEmpty {
                    Text("No matching records").font(.jakarta(13)).foregroundStyle(UnifiedObsidian.textSecondary)
                } else {
                    ScrollView {
                        VStack(spacing: 8) {
                            ForEach(items.filter { $0.companyId == companyId }) { item in
                                Button {
                                    onSelect(item)
                                } label: {
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(item.title).font(.jakarta(15, weight: .medium)).foregroundStyle(UnifiedObsidian.textPrimary)
                                        if !item.subtitle.isEmpty {
                                            Text(item.subtitle).font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                                        }
                                    }
                                    .padding(14)
                                    .frame(maxWidth: .infinity, alignment: .leading)
                                    .background(UnifiedObsidian.raised)
                                    .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }
                }
                if let onInlineAdd {
                    MomentraSecondaryButton(title: "+ Add new", action: onInlineAdd)
                }
            }
            .padding(20)
            Spacer(minLength: 0)
        }
        .background(UnifiedObsidian.canvas.ignoresSafeArea())
        .task { await runSearch("") }
    }

    private func scheduleSearch(_ q: String) {
        searchTask?.cancel()
        searchTask = Task {
            try? await Task.sleep(nanoseconds: 180_000_000)
            guard !Task.isCancelled else { return }
            await runSearch(q)
        }
    }

    private func runSearch(_ q: String) async {
        loading = true
        error = nil
        let list = await search(q)
        items = list.filter { $0.companyId == companyId }
        loading = false
    }
}
