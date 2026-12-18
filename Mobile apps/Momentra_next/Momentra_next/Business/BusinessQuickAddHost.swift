import SwiftUI

/// Typed Quick Add chooser + action form. Does not collapse industries into one expense form.
struct BusinessQuickAddHost: View {
    let companyId: String
    let momentId: String
    let momentType: String?
    let companyName: String?
    var initialAction: BizQuickAddAction? = nil
    let onBack: () -> Void
    let onOpenMasterData: () -> Void

    @State private var selected: BizQuickAddAction?
    @State private var amount = ""
    @State private var notes = ""
    @State private var partyLabel: String?
    @State private var partyId: String?
    @State private var productLabel: String?
    @State private var productId: String?
    @State private var accountLabel: String?
    @State private var accountId: String?
    @State private var showPicker: String?
    @State private var showMore = false
    @State private var saving = false
    @State private var saved = false
    @State private var banner: String?
    @State private var idem = UUID().uuidString

    init(
        companyId: String,
        momentId: String,
        momentType: String?,
        companyName: String?,
        initialAction: BizQuickAddAction? = nil,
        onBack: @escaping () -> Void,
        onOpenMasterData: @escaping () -> Void
    ) {
        self.companyId = companyId
        self.momentId = momentId
        self.momentType = momentType
        self.companyName = companyName
        self.initialAction = initialAction
        self.onBack = onBack
        self.onOpenMasterData = onOpenMasterData
        let eligibleInitial = initialAction.flatMap {
            BusinessCommandEligibility.isEligible(momentType: momentType, action: $0) ? $0 : nil
        }
        _selected = State(initialValue: eligibleInitial)
    }

    private var actions: [BizQuickAddAction] { BusinessCommandEligibility.quickAdds(for: momentType) }

    var body: some View {
        VStack(spacing: 0) {
            BizSetupTopBar(
                title: selected?.title ?? "Quick Add",
                onBack: {
                    if showPicker != nil {
                        showPicker = nil
                    } else if selected != nil {
                        selected = nil
                        saved = false
                        banner = nil
                    } else {
                        onBack()
                    }
                },
                onClose: onBack
            )

            if let kind = showPicker {
                BusinessSearchablePickerSheet(
                    title: kind == "party" ? "Select party" : (kind == "product" ? "Select product" : "Select account"),
                    companyId: companyId,
                    search: { q in await searchPicker(kind: kind, q: q) },
                    onSelect: { item in
                        switch kind {
                        case "party": partyId = item.id; partyLabel = item.title
                        case "product": productId = item.id; productLabel = item.title
                        default: accountId = item.id; accountLabel = item.title
                        }
                        showPicker = nil
                    },
                    onInlineAdd: onOpenMasterData,
                    onBack: { showPicker = nil },
                    onClose: { showPicker = nil }
                )
            } else {
                ScrollView {
                    VStack(alignment: .leading, spacing: 12) {
                        Text(companyName ?? "Company")
                            .font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                        if let action = selected {
                            form(for: action)
                        } else {
                            chooser
                        }
                    }
                    .padding(20)
                }
            }
        }
        .background(UnifiedObsidian.canvas.ignoresSafeArea())
    }

    private var chooser: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Make a move.")
                .font(.jakarta(24, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
            Text("What happened in your business today?")
                .font(.jakarta(13)).foregroundStyle(UnifiedObsidian.textSecondary)
            if actions.isEmpty {
                Text("No Quick Adds for this Moment type yet, or Moment is not active.")
                    .font(.jakarta(13)).foregroundStyle(UnifiedObsidian.textSecondary)
            } else if momentType?.caseInsensitiveCompare("TRADING_DISTRIBUTION") == .orderedSame {
                let heroActions = actions.filter { $0 == .recordSale || $0 == .recordPurchase }
                let moneyActions = actions.filter { $0 == .collectMoney || $0 == .paySomeone || $0 == .recordExpense }
                let opsActions = actions.filter { !heroActions.contains($0) && !moneyActions.contains($0) }

                if !heroActions.isEmpty {
                    HStack(spacing: 10) {
                        ForEach(heroActions) { action in
                            let tint = action == .recordSale ? MomentraTokens.business : MomentraTokens.warning
                            Button { pickAction(action) } label: {
                                VStack(alignment: .leading, spacing: 4) {
                                    Text(action.title)
                                        .font(.jakarta(15, weight: .bold))
                                        .foregroundStyle(UnifiedObsidian.textPrimary)
                                    Text(action.subtitle)
                                        .font(.jakarta(11))
                                        .foregroundStyle(UnifiedObsidian.textSecondary)
                                }
                                .padding(14)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .background(tint.opacity(0.14))
                                .overlay(RoundedRectangle(cornerRadius: 16).stroke(tint.opacity(0.45), lineWidth: 1))
                                .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
                if !moneyActions.isEmpty {
                    Text("Manage your money")
                        .font(.jakarta(15, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
                    ForEach(moneyActions) { action in actionRow(action) }
                }
                if !opsActions.isEmpty {
                    Text("Orders & products")
                        .font(.jakarta(15, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
                    ForEach(opsActions) { action in actionRow(action) }
                }
            } else {
                ForEach(actions) { action in actionRow(action) }
            }
            Text("Your business essentials")
                .font(.jakarta(15, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
            MomentraSecondaryButton(title: "Manage master data", action: onOpenMasterData)
        }
    }

    private func pickAction(_ action: BizQuickAddAction) {
        selected = action
        saved = false
        banner = nil
        idem = UUID().uuidString
    }

    private func actionRow(_ action: BizQuickAddAction) -> some View {
        Button { pickAction(action) } label: {
            VStack(alignment: .leading, spacing: 4) {
                Text(action.title).font(.jakarta(15, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
                Text(action.subtitle).font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
            }
            .padding(14)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(UnifiedObsidian.raised)
            .overlay(RoundedRectangle(cornerRadius: 16).stroke(UnifiedObsidian.border, lineWidth: 1))
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        }
        .buttonStyle(.plain)
    }

    @ViewBuilder
    private func form(for action: BizQuickAddAction) -> some View {
        Text(action.subtitle).font(.jakarta(13)).foregroundStyle(UnifiedObsidian.textSecondary)
        BizSetupField(label: "Amount", value: $amount, placeholder: "0.00")
        pickerRow("Party", partyLabel ?? "Select party") { showPicker = "party" }
        pickerRow("Product", productLabel ?? "Select product") { showPicker = "product" }
        pickerRow("Account", accountLabel ?? "Select account") { showPicker = "account" }
        if BusinessCommandEligibility.showGstFields(action) {
            Text("GST / tax fields appear here for sale, purchase, and order workflows only.")
                .font(.jakarta(12)).foregroundStyle(MomentraTokens.business)
        } else {
            Text("GST rate inputs are not used for \(action.title).")
                .font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
        }
        if action.isPhysicalMovement {
            Text("Physical movement is separate from commercial posting — stock effect only when commanded.")
                .font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
        }
        if showMore {
            BizSetupField(label: "Notes", value: $notes, placeholder: "Description", singleLine: false)
        } else {
            MomentraSecondaryButton(title: "More details") { showMore = true }
        }
        if let banner {
            Text(banner)
                .font(.jakarta(13))
                .foregroundStyle(saved ? MomentraTokens.business : MomentraTokens.error)
        }
        MomentraPrimaryButton(
            title: saving ? "Saving…" : (saved ? "Saved" : "Save"),
            enabled: !saving && !saved
        ) {
            Task { await submit(action) }
        }
        if !saved {
            MomentraSecondaryButton(
                title: "Retry with same submission id",
                enabled: !saving && banner != nil
            ) {
                Task { await submit(action) }
            }
        }
    }

    private func pickerRow(_ label: String, _ value: String, action: @escaping () -> Void) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
            Button(action: action) {
                Text(value)
                    .font(.jakarta(15))
                    .foregroundStyle(UnifiedObsidian.textPrimary)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(14)
                    .background(UnifiedObsidian.control)
                    .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            }
            .buttonStyle(.plain)
        }
    }

    private func searchPicker(kind: String, q: String) async -> [BizPickerItem] {
        do {
            switch kind {
            case "party":
                let items = try await BusinessAPI.searchParties(
                    companyId: companyId,
                    momentId: momentId,
                    q: q.isEmpty ? nil : q
                )
                return items.compactMap { dict in
                    guard let id = dict["partyId"] as? String else { return nil }
                    let roles = (dict["roles"] as? [String])?.joined(separator: ", ") ?? ""
                    return BizPickerItem(
                        id: id,
                        title: (dict["displayName"] as? String) ?? "Party",
                        subtitle: roles,
                        companyId: (dict["companyId"] as? String) ?? companyId
                    )
                }
            case "product":
                let items = try await BusinessAPI.searchProducts(
                    companyId: companyId,
                    momentId: momentId,
                    q: q.isEmpty ? nil : q
                )
                return items.compactMap { dict in
                    guard let id = dict["productId"] as? String else { return nil }
                    return BizPickerItem(
                        id: id,
                        title: (dict["displayName"] as? String) ?? "Product",
                        subtitle: (dict["skuCode"] as? String) ?? "",
                        companyId: (dict["companyId"] as? String) ?? companyId
                    )
                }
            default:
                let items = try await BusinessAPI.listAccounts(companyId: companyId)
                return items.compactMap { dict -> BizPickerItem? in
                    guard let id = dict["companyAccountId"] as? String else { return nil }
                    let name = (dict["displayName"] as? String) ?? (dict["accountCode"] as? String) ?? "Account"
                    if !q.isEmpty,
                       !name.localizedCaseInsensitiveContains(q),
                       !((dict["accountCode"] as? String) ?? "").localizedCaseInsensitiveContains(q) {
                        return nil
                    }
                    return BizPickerItem(
                        id: id,
                        title: name,
                        subtitle: (dict["accountClass"] as? String) ?? "",
                        companyId: companyId
                    )
                }
            }
        } catch {
            return []
        }
    }

    private func submit(_ action: BizQuickAddAction) async {
        if amount.trimmingCharacters(in: .whitespaces).isEmpty {
            banner = "Enter an amount"
            return
        }
        guard BusinessCommandEligibility.isEligible(momentType: momentType, action: action) else {
            banner = "Action not eligible for this Moment type."
            return
        }
        switch action {
        case .recordSale, .recordPurchase, .customerOrder, .supplierOrder:
            if partyId == nil || partyId?.isEmpty == true {
                banner = "Select a party"
                return
            }
        case .recordExpense:
            if (accountId == nil || accountId?.isEmpty == true) && (partyId == nil || partyId?.isEmpty == true) {
                banner = "Select a financial account (or party for payable expense)"
                return
            }
        default:
            break
        }
        saving = true
        banner = nil
        var payload: [String: Any] = ["amount": amount, "currencyCode": "INR"]
        if let partyId { payload["partyId"] = partyId }
        if let productId { payload["productId"] = productId }
        if let accountId { payload["companyAccountId"] = accountId }
        if !notes.isEmpty {
            payload["notes"] = notes
            if action == .recordExpense { payload["description"] = notes }
        }
        if action == .recordSale || action == .recordPurchase {
            payload["taxTreatment"] = "NOT_RECORDED"
        }
        do {
            _ = try await BusinessAPI.postCommand(
                commandType: action.commandType,
                companyId: companyId,
                momentId: momentId,
                payload: payload,
                idempotencyKey: idem,
                clientCommandId: idem
            )
            saved = true
            banner = "Saved — authoritative server confirmation."
        } catch {
            banner = error.localizedDescription
        }
        saving = false
    }
}
