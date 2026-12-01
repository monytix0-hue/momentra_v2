import SwiftUI

enum OperatingBrowserKind: String, Identifiable {
    case parts
    case materials
    case services
    case batch
    case openOrders

    var id: String { rawValue }
}

struct OperatingBrowserItem: Identifiable {
    let id: String
    let name: String
    let meta: String
    let priceLabel: String?
    let category: String
    let unit: String?
    let unitPrice: String?
    let party: String?
    let onHand: String?
    let browserKind: OperatingBrowserKind
}

/// DST-SHEET SKU / Batch FEFO / Open orders browsers (APK `OperatingPartsBrowserSheet` parity).
struct OperatingPartsBrowserSheet: View {
    let model: OperatingProjectionPayload?
    let kind: OperatingBrowserKind
    var accent: Color = Color(red: 0.06, green: 0.73, blue: 0.51)
    var distribution: Bool = false
    var companyId: String? = nil
    var momentId: String? = nil
    var onAdd: (OperatingBrowserItem) -> Void
    var onCreateNew: () -> Void = {}
    var onDismiss: () -> Void

    @State private var query = ""
    @State private var selectedCat = "All"
    @State private var tableMasters: [OperatingMasterPayload] = []

    private var sheetBg: Color { Color(red: 0.06, green: 0.07, blue: 0.10) }
    private var fieldBg: Color { Color(red: 0.09, green: 0.11, blue: 0.15) }
    private var muted: Color { Color.white.opacity(0.55) }

    private var categories: [String] {
        switch kind {
        case .batch: return ["All", "Expiring", "Godown", "Route"]
        case .openOrders: return ["All", "Customer", "Supplier"]
        case .parts where distribution: return ["All", "Fast movers", "Seasonal", "Promo"]
        case .parts: return ["All", "Raw", "WIP", "Consumables", "Spares"]
        case .materials: return ["All", "Raw", "Consumables", "Finished", "Packing"]
        case .services: return ["All", "Hair", "Skin", "Spa", "Wellness"]
        }
    }

    private var title: String {
        switch kind {
        case .batch: return "Batch · FEFO"
        case .openOrders: return "Open orders"
        case .parts where distribution: return "Catalogue"
        case .parts: return "Parts & products"
        case .materials: return "Materials"
        case .services: return "Services"
        }
    }

    private var searchHint: String {
        switch kind {
        case .batch: return "Search batch, SKU or location"
        case .openOrders: return "Search order no. or party"
        case .parts where distribution: return "Search SKU, name or barcode"
        case .parts: return "Search part, drawing or HSN"
        case .materials: return "Search material or HSN"
        case .services: return "Search service or package"
        }
    }

    private var createLabel: String {
        switch kind {
        case .batch: return "Batches come from stock receipts"
        case .openOrders: return "+ New order"
        case .parts where distribution: return "+ New SKU"
        case .parts: return "+ New part / SKU"
        case .materials: return "+ New BOM"
        case .services: return "+ New service"
        }
    }

    private var items: [OperatingBrowserItem] {
        browserItemsFromProjection(model, kind: kind, tableMasters: tableMasters)
    }

    private var filtered: [OperatingBrowserItem] {
        let q = query.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        return items.filter { item in
            let matchesQuery = q.isEmpty
                || item.name.lowercased().contains(q)
                || item.meta.lowercased().contains(q)
            let matchesCat = selectedCat == "All"
                || item.category.caseInsensitiveCompare(selectedCat) == .orderedSame
            return matchesQuery && matchesCat
        }
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    HStack(spacing: 8) {
                        TextField(
                            "",
                            text: $query,
                            prompt: Text(searchHint).foregroundStyle(muted)
                        )
                        .padding(12)
                        .background(fieldBg)
                        .clipShape(RoundedRectangle(cornerRadius: 12))
                        Text("Scan")
                            .font(.system(size: 12, weight: .bold))
                            .foregroundStyle(accent)
                            .padding(.horizontal, 10)
                    }

                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 8) {
                            ForEach(categories, id: \.self) { cat in
                                let on = selectedCat == cat
                                Text(cat)
                                    .font(.system(size: 12, weight: .semibold))
                                    .foregroundStyle(on ? Color.black : Color.white.opacity(0.75))
                                    .padding(.horizontal, 12)
                                    .padding(.vertical, 8)
                                    .background(on ? accent : fieldBg)
                                    .clipShape(Capsule())
                                    .onTapGesture { selectedCat = cat }
                            }
                        }
                    }

                    if filtered.isEmpty {
                        Text(kind == .batch
                              ? "No batch rows on this projection yet. Receipts and stock masters with kind BATCH appear here."
                              : "Nothing matches. Try another search or create a catalogue row.")
                            .font(.system(size: 13))
                            .foregroundStyle(muted)
                            .padding(.vertical, 8)
                    } else {
                        ForEach(filtered) { item in
                            HStack(alignment: .top, spacing: 10) {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(item.name)
                                        .font(.system(size: 14, weight: .semibold))
                                        .foregroundStyle(Color.white)
                                    Text(item.meta)
                                        .font(.system(size: 12))
                                        .foregroundStyle(muted)
                                }
                                Spacer()
                                if let price = item.priceLabel {
                                    Text(price)
                                        .font(.system(size: 12, weight: .semibold))
                                        .foregroundStyle(Color.white.opacity(0.8))
                                }
                                Button("Add") { onAdd(item) }
                                    .font(.system(size: 12, weight: .bold))
                                    .foregroundStyle(Color.black)
                                    .padding(.horizontal, 12)
                                    .padding(.vertical, 8)
                                    .background(accent)
                                    .clipShape(RoundedRectangle(cornerRadius: 10))
                            }
                            .padding(12)
                            .background(fieldBg)
                            .clipShape(RoundedRectangle(cornerRadius: 12))
                        }
                    }

                    Button(createLabel) { onCreateNew() }
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundStyle(accent)
                        .padding(.top, 4)
                }
                .padding(16)
            }
            .background(sheetBg.ignoresSafeArea())
            .navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Close") { onDismiss() }
                        .foregroundStyle(accent)
                }
            }
        }
        .task(id: "\(companyId ?? "")-\(momentId ?? "")") {
            await loadTableMasters()
        }
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
        .onAppear { selectedCat = categories.first ?? "All" }
    }

    private func loadTableMasters() async {
        let cid = (companyId ?? model?.companyId)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        guard !cid.isEmpty else { return }
        do {
            let list = try await APIClient.shared.listOperatingMasters(companyId: cid, momentId: momentId)
            tableMasters = list.items
        } catch {
            // Projection rows remain when the company list cannot be fetched.
        }
    }
}

func unionOperatingMasters(
    _ table: [OperatingMasterPayload],
    _ projection: [OperatingMasterPayload]?
) -> [OperatingMasterPayload] {
    var seen = Set<String>()
    var rows: [OperatingMasterPayload] = []
    for master in table + (projection ?? []) {
        let nameKey = master.name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        let key = master.id.isEmpty ? "\(master.kind.uppercased())|\(nameKey)" : master.id
        if seen.insert(key).inserted { rows.append(master) }
    }
    return rows
}

func browserItemsFromProjection(
    _ model: OperatingProjectionPayload?,
    kind: OperatingBrowserKind,
    tableMasters: [OperatingMasterPayload] = []
) -> [OperatingBrowserItem] {
    switch kind {
    case .openOrders:
        return (model?.activity ?? []).compactMap { row in
            guard row.eventType.uppercased() == "ORDER" else { return nil }
            let status = (row.status ?? "").uppercased()
            if status == "COMPLETED" || status == "CANCELLED" { return nil }
            guard openOrderMatchesPicker(rowOrderSide: row.orderSide, pickerKind: OperatingLovKind.openOrders) else {
                return nil
            }
            let side = row.orderSide == "PURCHASE" ? "Supplier" : "Customer"
            let meta = [side, row.counterpartyName, row.status ?? "Open", String(row.occurredAt.prefix(10))]
                .compactMap { value -> String? in
                    guard let value else { return nil }
                    let t = value.trimmingCharacters(in: .whitespacesAndNewlines)
                    return t.isEmpty ? nil : t
                }
                .joined(separator: " · ")
            return OperatingBrowserItem(
                id: row.id,
                name: row.title,
                meta: meta.isEmpty ? "Open order" : meta,
                priceLabel: (row.estimatedAmount ?? row.amount).map { "₹\($0)" },
                category: side,
                unit: row.unit,
                unitPrice: row.estimatedAmount ?? row.amount,
                party: row.counterpartyName,
                onHand: row.quantity,
                browserKind: .openOrders
            )
        }
    case .batch:
        return unionOperatingMasters(tableMasters, model?.masters).compactMap { master in
            let isBatch = master.kind.uppercased() == "BATCH"
                || (master.code?.localizedCaseInsensitiveContains("batch") == true)
            guard isBatch || master.kind.uppercased() == "PRODUCT" || master.kind.uppercased() == "SKU" else {
                return nil
            }
            guard isBatch else { return nil }
            let code = master.code?.trimmingCharacters(in: .whitespacesAndNewlines)
            let meta = [
                code.map { "Batch \($0)" } ?? "Batch",
                "expiry Unavailable",
                master.unit,
                master.category ?? "Godown",
            ]
            .compactMap { $0?.trimmingCharacters(in: .whitespacesAndNewlines) }
            .filter { !$0.isEmpty }
            .joined(separator: " · ")
            return OperatingBrowserItem(
                id: master.id,
                name: master.name,
                meta: meta,
                priceLabel: nil,
                category: master.category ?? "Godown",
                unit: master.unit,
                unitPrice: nil,
                party: nil,
                onHand: nil,
                browserKind: .batch
            )
        }
    case .parts, .materials, .services:
        let kinds: Set<String> = {
            switch kind {
            case .parts: return ["SKU", "PRODUCT", "BATCH", "PART", "BOM"]
            case .materials: return ["SKU", "PRODUCT", "BATCH", "MATERIAL", "RAW"]
            case .services: return ["PRODUCT", "ITEM", "SERVICE", "PACKAGE", "CONSUMABLE"]
            default: return []
            }
        }()
        return unionOperatingMasters(tableMasters, model?.masters).compactMap { master in
            let mk = master.kind.uppercased()
            guard kinds.contains(mk) || mk.isEmpty else { return nil }
            let category: String = {
                if mk == "BATCH" { return "WIP" }
                if master.name.localizedCaseInsensitiveContains("spare") { return "Spares" }
                if master.name.localizedCaseInsensitiveContains("pack") { return "Packing" }
                if master.name.localizedCaseInsensitiveContains("consum") { return "Consumables" }
                return master.category ?? "Raw"
            }()
            let rawPrice = [master.sellPrice, master.mrp, master.purchasePrice]
                .compactMap { $0?.trimmingCharacters(in: .whitespacesAndNewlines) }
                .first { !$0.isEmpty }
            let meta = [
                master.unit,
                master.code,
                master.hsn.map { "HSN \($0)" },
                mk == "BATCH" ? "FEFO · Unavailable" : nil,
            ]
            .compactMap { $0?.trimmingCharacters(in: .whitespacesAndNewlines) }
            .filter { !$0.isEmpty }
            .joined(separator: " · ")
            return OperatingBrowserItem(
                id: master.id,
                name: master.name.isEmpty ? "Unnamed" : master.name,
                meta: meta.isEmpty ? "Catalogue · details unavailable" : meta,
                priceLabel: rawPrice.map { $0.hasPrefix("₹") ? $0 : "₹\($0)" },
                category: category,
                unit: master.unit,
                unitPrice: rawPrice,
                party: nil,
                onHand: nil,
                browserKind: kind
            )
        }
    }
}
