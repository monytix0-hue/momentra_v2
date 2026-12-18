import SwiftUI

private enum MasterPhase { case gallery, list, detail, form }

struct BusinessMasterDataHost: View {
    let companyId: String
    let companyName: String?
    let momentId: String
    let onBack: () -> Void

    @State private var phase: MasterPhase = .gallery
    @State private var entity: BizMasterEntity = .products
    @State private var filter = "Active"
    @State private var query = ""
    @State private var loading = false
    @State private var error: String?
    @State private var rows: [BizPickerItem] = []
    @State private var selected: BizPickerItem?
    @State private var formName = ""
    @State private var formExtra = ""
    @State private var saving = false
    @State private var banner: String?

    var body: some View {
        VStack(spacing: 0) {
            BizSetupTopBar(
                title: titleForPhase,
                onBack: {
                    switch phase {
                    case .gallery: onBack()
                    case .list: phase = .gallery
                    case .detail: phase = .list
                    case .form: phase = selected == nil ? .list : .detail
                    }
                },
                onClose: onBack
            )
            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    Text(companyName ?? "Company workspace")
                        .font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                    content
                }
                .padding(20)
            }
        }
        .background(UnifiedObsidian.canvas.ignoresSafeArea())
        .task(id: "\(phase)-\(entity.rawValue)-\(filter)") {
            if phase == .list { await loadList() }
        }
    }

    private var titleForPhase: String {
        switch phase {
        case .gallery: return "Business essentials"
        case .list: return entity.title
        case .detail: return selected?.title ?? entity.title
        case .form: return selected == nil ? "Add new record" : "Edit record"
        }
    }

    @ViewBuilder
    private var content: some View {
        switch phase {
        case .gallery:
            Text("Manage shared company records.").font(.jakarta(13)).foregroundStyle(UnifiedObsidian.textSecondary)
            ForEach(BizMasterEntity.allCases) { e in
                Button {
                    entity = e
                    phase = .list
                    query = ""
                    filter = "Active"
                } label: {
                    HStack {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(e.title).font(.jakarta(15, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
                            Text(e.subtitle).font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                        }
                        Spacer()
                        Text("›").foregroundStyle(e.accent)
                    }
                    .padding(14)
                    .background(UnifiedObsidian.raised)
                    .overlay(RoundedRectangle(cornerRadius: 16).stroke(UnifiedObsidian.border, lineWidth: 1))
                    .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                }
                .buttonStyle(.plain)
            }
        case .list:
            BizSetupField(label: "Search", value: $query, placeholder: "Search \(entity.title.lowercased())")
            MomentraSecondaryButton(title: "Apply search") { Task { await loadList() } }
            HStack(spacing: 8) {
                ForEach(["Active", "Archived", "All"], id: \.self) { f in
                    let on = filter == f
                    Button { filter = f } label: {
                        Text(f)
                            .font(.jakarta(12))
                            .foregroundStyle(on ? UnifiedObsidian.canvas : UnifiedObsidian.textPrimary)
                            .padding(.horizontal, 12).padding(.vertical, 8)
                            .background(on ? entity.accent : UnifiedObsidian.control)
                            .clipShape(Capsule())
                    }
                    .buttonStyle(.plain)
                }
            }
            if loading {
                ProgressView().tint(MomentraTokens.business)
            } else if let error {
                Text(error).foregroundStyle(MomentraTokens.error)
            } else if rows.isEmpty {
                Text("No matching records").foregroundStyle(UnifiedObsidian.textSecondary)
            } else {
                ForEach(rows) { row in
                    Button {
                        selected = row
                        phase = .detail
                    } label: {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(row.title).font(.jakarta(14, weight: .medium)).foregroundStyle(UnifiedObsidian.textPrimary)
                            Text(row.subtitle).font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                        }
                        .padding(14)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(UnifiedObsidian.raised)
                        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                    }
                    .buttonStyle(.plain)
                }
            }
            if entity.createCommand != nil {
                MomentraPrimaryButton(title: "+ Add new") {
                    selected = nil
                    formName = ""
                    formExtra = ""
                    banner = nil
                    phase = .form
                }
            } else {
                Text("Accounts are enabled via opening cash/bank commands — list is read-only here.")
                    .font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
            }
        case .detail:
            if let row = selected {
                Text(row.title).font(.jakarta(22, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
                Text(row.subtitle).font(.jakarta(13)).foregroundStyle(UnifiedObsidian.textSecondary)
                if entity == .products {
                    MomentraSecondaryButton(title: "Archive / restore via UpdateProduct") {
                        Task { await archiveProduct(row) }
                    }
                }
                if let banner { Text(banner).foregroundStyle(MomentraTokens.business) }
            }
        case .form:
            Text(entity.title).font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
            BizSetupField(label: entity.formFields.first ?? "Name", value: $formName, placeholder: "Required")
            if entity.formFields.count > 1 {
                BizSetupField(
                    label: "Notes / extra (\(entity.formFields.dropFirst().joined(separator: ", ")))",
                    value: $formExtra,
                    placeholder: "Optional details from approved fields",
                    singleLine: false
                )
            }
            if let banner { Text(banner).foregroundStyle(MomentraTokens.error) }
            MomentraPrimaryButton(
                title: saving ? "Saving…" : "Save record",
                enabled: !saving && !formName.trimmingCharacters(in: .whitespaces).isEmpty
            ) {
                Task { await saveRecord() }
            }
            MomentraSecondaryButton(title: "Cancel") { phase = .list }
        }
    }

    private func loadList() async {
        loading = true
        error = nil
        let status: String? = {
            switch filter {
            case "Archived": return "ARCHIVED"
            case "All": return nil
            default: return "ACTIVE"
            }
        }()
        do {
            switch entity {
            case .products, .materials:
                let items = try await BusinessAPI.searchProducts(companyId: companyId, momentId: momentId, q: query.isEmpty ? nil : query, status: status)
                rows = items.compactMap { dict in
                    guard let id = dict["productId"] as? String else { return nil }
                    if entity == .materials, (dict["productKind"] as? String)?.uppercased() != "MATERIAL" { return nil }
                    return BizPickerItem(
                        id: id,
                        title: (dict["displayName"] as? String) ?? "Product",
                        subtitle: [dict["skuCode"] as? String, dict["productKind"] as? String, dict["status"] as? String].compactMap { $0 }.joined(separator: " · "),
                        companyId: (dict["companyId"] as? String) ?? companyId
                    )
                }
            case .categories:
                let items = try await BusinessAPI.searchCategories(companyId: companyId, momentId: momentId, q: query.isEmpty ? nil : query, status: status)
                rows = items.compactMap { dict in
                    guard let id = dict["categoryId"] as? String else { return nil }
                    return BizPickerItem(
                        id: id,
                        title: (dict["displayName"] as? String) ?? "Category",
                        subtitle: dict["parentCategoryId"] != nil ? "Subcategory" : "Category",
                        companyId: (dict["companyId"] as? String) ?? companyId
                    )
                }
            case .customers, .suppliers:
                let role = entity == .customers ? "CUSTOMER" : "SUPPLIER"
                let items = try await BusinessAPI.searchParties(companyId: companyId, momentId: momentId, q: query.isEmpty ? nil : query, role: role, status: status)
                rows = items.compactMap { dict in
                    guard let id = dict["partyId"] as? String else { return nil }
                    let roles = (dict["roles"] as? [String])?.joined(separator: ", ") ?? role.capitalized
                    return BizPickerItem(
                        id: id,
                        title: (dict["displayName"] as? String) ?? role.capitalized,
                        subtitle: roles,
                        companyId: (dict["companyId"] as? String) ?? companyId
                    )
                }
            case .locations:
                let items = try await BusinessAPI.searchLocations(companyId: companyId, momentId: momentId, q: query.isEmpty ? nil : query, status: status)
                rows = items.compactMap { dict in
                    guard let id = dict["locationId"] as? String else { return nil }
                    return BizPickerItem(
                        id: id,
                        title: (dict["displayName"] as? String) ?? "Location",
                        subtitle: [dict["locationKind"] as? String, dict["status"] as? String].compactMap { $0 }.joined(separator: " · "),
                        companyId: (dict["companyId"] as? String) ?? companyId
                    )
                }
            case .units:
                let items = try await BusinessAPI.listUoms(companyId: companyId)
                rows = items.compactMap { dict in
                    guard let id = dict["uomId"] as? String else { return nil }
                    return BizPickerItem(
                        id: id,
                        title: (dict["displayName"] as? String) ?? (dict["code"] as? String) ?? "Unit",
                        subtitle: (dict["code"] as? String) ?? "",
                        companyId: (dict["companyId"] as? String) ?? companyId
                    )
                }
            case .accounts:
                let items = try await BusinessAPI.listAccounts(companyId: companyId, enabledOnly: filter != "Archived")
                rows = items.compactMap { dict -> BizPickerItem? in
                    guard let id = dict["companyAccountId"] as? String else { return nil }
                    let name = (dict["displayName"] as? String) ?? (dict["accountCode"] as? String) ?? "Account"
                    if !query.isEmpty,
                       !name.localizedCaseInsensitiveContains(query),
                       !((dict["accountCode"] as? String) ?? "").localizedCaseInsensitiveContains(query) {
                        return nil
                    }
                    return BizPickerItem(
                        id: id,
                        title: name,
                        subtitle: [dict["accountClass"] as? String, dict["accountCode"] as? String].compactMap { $0 }.joined(separator: " · "),
                        companyId: companyId
                    )
                }
            }
        } catch {
            self.error = error.localizedDescription
        }
        loading = false
    }

    private func archiveProduct(_ row: BizPickerItem) async {
        saving = true
        banner = nil
        let archiving = !row.subtitle.localizedCaseInsensitiveContains("ARCHIVED")
        do {
            _ = try await BusinessAPI.postCommand(
                commandType: "UpdateProduct",
                companyId: companyId,
                momentId: momentId,
                payload: ["productId": row.id, "status": archiving ? "ARCHIVED" : "ACTIVE"]
            )
            banner = archiving ? "Archived" : "Restored"
            await loadList()
            phase = .list
        } catch {
            banner = error.localizedDescription
        }
        saving = false
    }

    private func saveRecord() async {
        guard let cmd = entity.createCommand else { return }
        saving = true
        banner = nil
        do {
            let payload: [String: Any]
            switch entity {
            case .products, .materials:
                let uoms = try await BusinessAPI.listUoms(companyId: companyId)
                guard let uomId = uoms.first?["uomId"] as? String else {
                    banner = "Create or load a unit of measure first."
                    saving = false
                    return
                }
                var map: [String: Any] = ["displayName": formName.trimmingCharacters(in: .whitespaces), "baseUomId": uomId]
                if entity == .materials { map["productKind"] = "MATERIAL" }
                if !formExtra.isEmpty { map["attributesJson"] = ["notes": formExtra] }
                payload = map
            case .categories:
                payload = ["displayName": formName.trimmingCharacters(in: .whitespaces)]
            case .customers, .suppliers:
                payload = [
                    "displayName": formName.trimmingCharacters(in: .whitespaces),
                    "contact": ["addressLine": formExtra.isEmpty ? NSNull() : formExtra],
                ]
            case .locations:
                payload = [
                    "displayName": formName.trimmingCharacters(in: .whitespaces),
                    "locationKind": "WAREHOUSE",
                    "address": ["line1": formExtra.isEmpty ? NSNull() : formExtra],
                ]
            case .units:
                banner = "Unit conversion requires from/to UOM ids — use CreateUnitConversion with selected units."
                saving = false
                return
            case .accounts:
                payload = [:]
            }
            _ = try await BusinessAPI.postCommand(
                commandType: cmd,
                companyId: companyId,
                momentId: momentId,
                payload: payload
            )
            phase = .list
            await loadList()
        } catch {
            banner = error.localizedDescription
        }
        saving = false
    }
}
