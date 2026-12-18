import SwiftUI

private let RetailAccent = Color(hex: 0x76D9FA)

private enum RetailFastPhase {
    case catalogue
    case checkout
}

/// Retail V2.3 Fast Sell — counter-first product browse → basket → checkout → RecordSale.
/// Ready-for-next-sale: clears basket and returns to catalogue after successful save.
struct RetailFastSellHost: View {
    let companyId: String
    let momentId: String
    let currencyCode: String
    let onBack: () -> Void
    let onOpenMasterData: () -> Void

    @State private var phase: RetailFastPhase = .catalogue
    @State private var loading = true
    @State private var saving = false
    @State private var banner: String?
    @State private var toast: String?
    @State private var query = ""
    @State private var categories: [(id: String, name: String, parentId: String?)] = []
    @State private var selectedCategoryId: String?
    @State private var selectedSubcategoryId: String?
    @State private var products: [[String: Any]] = []
    @State private var uoms: [(id: String, code: String, name: String)] = []
    @State private var accounts: [(id: String, label: String)] = []
    @State private var customers: [(id: String, name: String)] = []
    @State private var walkInId: String?
    @State private var basket: [String: RetailBasketLine] = [:]
    @State private var priceDraft: [String: String] = [:]
    @State private var tender: RetailTenderMode = .full
    @State private var accountId: String?
    @State private var partyId: String?
    @State private var amountReceived = ""
    @State private var showCustomerPicker = false
    @State private var handedOver = true
    @State private var locationId: String?
    @State private var locations: [(id: String, name: String)] = []

    private var currency: String { currencyCode.isEmpty ? "INR" : currencyCode }
    private var rootCategories: [(id: String, name: String, parentId: String?)] {
        categories.filter { $0.parentId == nil || $0.parentId?.isEmpty == true }
    }
    private var subcategories: [(id: String, name: String, parentId: String?)] {
        categories.filter { $0.parentId == selectedCategoryId }
    }
    private var total: Decimal { RetailFastSellEngine.basketTotal(basket) }

    var body: some View {
        VStack(spacing: 0) {
            header
            if let banner {
                Text(banner).font(.jakarta(13)).foregroundStyle(Color(hex: 0xFFB4A8)).padding(.horizontal, 16)
            }
            if let toast {
                Text(toast).font(.jakarta(13, weight: .semibold)).foregroundStyle(RetailAccent).padding(.horizontal, 16)
            }
            Group {
                if phase == .catalogue {
                    catalogueBody
                } else {
                    checkoutBody
                }
            }
            footer
        }
        .background(UnifiedObsidian.canvas.ignoresSafeArea())
        .task(id: "\(companyId)-\(momentId)") {
            await bootstrap()
        }
        .onChange(of: query) { _, _ in Task { await reloadCatalogue() } }
        .onChange(of: selectedCategoryId) { _, _ in Task { await reloadCatalogue() } }
        .onChange(of: selectedSubcategoryId) { _, _ in Task { await reloadCatalogue() } }
    }

    private var header: some View {
        HStack {
            VStack(alignment: .leading, spacing: 2) {
                Text("FAST SELL").font(.jakarta(11, weight: .bold)).foregroundStyle(RetailAccent)
                Text(phase == .catalogue ? "Counter sale" : "Checkout")
                    .font(.jakarta(20, weight: .bold))
                    .foregroundStyle(UnifiedObsidian.textPrimary)
            }
            Spacer()
            Button(phase == .checkout ? "Basket" : "Close") {
                if phase == .checkout {
                    phase = .catalogue
                } else {
                    onBack()
                }
            }
            .font(.jakarta(14, weight: .semibold))
            .foregroundStyle(RetailAccent)
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 12)
    }

    private var catalogueBody: some View {
        VStack(spacing: 10) {
            TextField("Search name or SKU", text: $query)
                .textFieldStyle(.plain)
                .padding(12)
                .background(UnifiedObsidian.raised)
                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                .padding(.horizontal, 16)

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    chip("All", selected: selectedCategoryId == nil) {
                        selectedCategoryId = nil
                        selectedSubcategoryId = nil
                    }
                    ForEach(rootCategories, id: \.id) { cat in
                        chip(cat.name, selected: selectedCategoryId == cat.id) {
                            selectedCategoryId = cat.id
                            selectedSubcategoryId = nil
                        }
                    }
                }
                .padding(.horizontal, 16)
            }

            if !subcategories.isEmpty {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(subcategories, id: \.id) { cat in
                            chip(cat.name, selected: selectedSubcategoryId == cat.id) {
                                selectedSubcategoryId = cat.id
                            }
                        }
                    }
                    .padding(.horizontal, 16)
                }
            }

            if loading {
                ProgressView().tint(RetailAccent).frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if products.isEmpty {
                VStack(alignment: .leading, spacing: 10) {
                    Text("No products yet").font(.jakarta(15, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
                    Text("Add products in Business essentials, then return to Fast Sell.")
                        .font(.jakarta(13)).foregroundStyle(UnifiedObsidian.textSecondary)
                    Button("Business essentials", action: onOpenMasterData)
                        .font(.jakarta(14, weight: .semibold)).foregroundStyle(RetailAccent)
                }
                .padding(16)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(UnifiedObsidian.raised)
                .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                .padding(.horizontal, 16)
                Spacer()
            } else {
                ScrollView {
                    LazyVStack(spacing: 8) {
                        ForEach(Array(products.enumerated()), id: \.offset) { _, product in
                            productRow(product)
                        }
                        Color.clear.frame(height: 88)
                    }
                    .padding(.horizontal, 16)
                }
            }
        }
    }

    private var checkoutBody: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 10) {
                ForEach(Array(basket.values.sorted { $0.productLabel < $1.productLabel })) { line in
                    HStack {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(line.productLabel).font(.jakarta(14, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
                            Text("\(TradingQuickAddEngine.formatQty(line.quantity)) × \(TradingQuickAddEngine.formatMoney(line.unitPrice))")
                                .font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                        }
                        Spacer()
                        Text(TradingQuickAddEngine.formatMoney(line.lineTotal))
                            .font(.jakarta(14, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
                    }
                    .padding(12)
                    .background(UnifiedObsidian.raised)
                    .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                }

                Text("Payment").font(.jakarta(11, weight: .bold)).foregroundStyle(RetailAccent)
                HStack(spacing: 8) {
                    ForEach(RetailTenderMode.allCases) { mode in
                        chip(mode.label, selected: tender == mode) { tender = mode }
                    }
                }

                if tender != .later {
                    Text("Account").font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                    ForEach(accounts, id: \.id) { acct in
                        Button {
                            accountId = acct.id
                        } label: {
                            Text(acct.label)
                                .font(.jakarta(14))
                                .foregroundStyle(accountId == acct.id ? RetailAccent : UnifiedObsidian.textPrimary)
                                .padding(12)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .background(accountId == acct.id ? RetailAccent.opacity(0.12) : UnifiedObsidian.raised)
                                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                        }
                        .buttonStyle(.plain)
                    }
                }

                if tender == .partial {
                    Text("Amount received").font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                    TextField("0.00", text: $amountReceived)
                        .keyboardType(.decimalPad)
                        .padding(12)
                        .background(UnifiedObsidian.raised)
                        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                }

                Button {
                    showCustomerPicker.toggle()
                } label: {
                    let label: String = {
                        if partyId != nil, partyId == walkInId, tender == .full {
                            return "Customer · Walk-in"
                        }
                        if let match = customers.first(where: { $0.id == partyId }) {
                            return "Customer · \(match.name)"
                        }
                        return "Customer · required for credit"
                    }()
                    Text(label)
                        .font(.jakarta(14))
                        .foregroundStyle(UnifiedObsidian.textPrimary)
                        .padding(12)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(UnifiedObsidian.raised)
                        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                }
                .buttonStyle(.plain)

                if showCustomerPicker {
                    ForEach(customers.prefix(12), id: \.id) { c in
                        Button {
                            partyId = c.id
                            showCustomerPicker = false
                        } label: {
                            Text(c.name)
                                .font(.jakarta(14))
                                .foregroundStyle(UnifiedObsidian.textPrimary)
                                .padding(.vertical, 8)
                                .frame(maxWidth: .infinity, alignment: .leading)
                        }
                        .buttonStyle(.plain)
                    }
                }

                Text("Handover").font(.jakarta(11, weight: .bold)).foregroundStyle(RetailAccent)
                Button {
                    handedOver.toggle()
                } label: {
                    Text(handedOver ? "✓ Products handed over now" : "○ Products handed over later")
                        .font(.jakarta(14))
                        .foregroundStyle(handedOver ? RetailAccent : UnifiedObsidian.textPrimary)
                        .padding(12)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(UnifiedObsidian.raised)
                        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                }
                .buttonStyle(.plain)
                if handedOver {
                    Text("Stock location").font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                    if locations.isEmpty {
                        Text("Create a store location before handover stock issue.")
                            .font(.jakarta(12)).foregroundStyle(Color(hex: 0xFFB4A8))
                    } else {
                        ForEach(locations, id: \.id) { loc in
                            Button { locationId = loc.id } label: {
                                Text(loc.name)
                                    .font(.jakarta(14))
                                    .foregroundStyle(locationId == loc.id ? RetailAccent : UnifiedObsidian.textPrimary)
                                    .padding(12)
                                    .frame(maxWidth: .infinity, alignment: .leading)
                                    .background(locationId == loc.id ? RetailAccent.opacity(0.12) : UnifiedObsidian.raised)
                                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }

                Color.clear.frame(height: 100)
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 8)
        }
    }

    private var footer: some View {
        VStack(spacing: 10) {
            HStack {
                Text("\(basket.count) item\(basket.count == 1 ? "" : "s")")
                    .font(.jakarta(13)).foregroundStyle(UnifiedObsidian.textSecondary)
                Spacer()
                Text("\(currency) \(TradingQuickAddEngine.formatMoney(total))")
                    .font(.jakarta(16, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
            }
            if phase == .catalogue {
                MomentraPrimaryButton(title: basket.isEmpty ? "Basket empty" : "Checkout", action: {
                    toast = nil
                    phase = .checkout
                })
                .disabled(basket.isEmpty || saving)
            } else {
                MomentraPrimaryButton(title: saving ? "Saving…" : "Save sale · Next customer", action: {
                    Task { await saveSale() }
                })
                .disabled(saving || basket.isEmpty)
            }
        }
        .padding(16)
        .background(UnifiedObsidian.raised)
    }

    @ViewBuilder
    private func productRow(_ product: [String: Any]) -> some View {
        let productId = (product["productId"] as? String) ?? ""
        let name = (product["displayName"] as? String)?.nilIfEmpty
            ?? (product["skuCode"] as? String)?.nilIfEmpty
            ?? "Product"
        let sku = (product["skuCode"] as? String) ?? ""
        let uomId = (product["baseUomId"] as? String) ?? ""
        let attrs = product["attributes"] as? [String: Any]
        let knownPrice = RetailFastSellEngine.productUnitPrice(attributes: attrs)
        let inBasket = basket[productId]
        let priceText = priceDraft[productId]
            ?? knownPrice.map { TradingQuickAddEngine.formatMoney($0) }
            ?? inBasket.map { TradingQuickAddEngine.formatMoney($0.unitPrice) }
            ?? ""

        HStack(alignment: .center, spacing: 10) {
            VStack(alignment: .leading, spacing: 4) {
                Text(name).font(.jakarta(14, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
                if !sku.isEmpty {
                    Text(sku).font(.jakarta(11)).foregroundStyle(UnifiedObsidian.textSecondary)
                }
                TextField("Price", text: Binding(
                    get: { priceDraft[productId] ?? priceText },
                    set: { priceDraft[productId] = $0 }
                ))
                .keyboardType(.decimalPad)
                .font(.jakarta(13))
                .foregroundStyle(UnifiedObsidian.textPrimary)
                .padding(8)
                .background(UnifiedObsidian.canvas)
                .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
            }
            Spacer(minLength: 8)
            HStack(spacing: 8) {
                Button("−") {
                    guard let current = inBasket else { return }
                    basket = RetailFastSellEngine.setQuantity(
                        basket: basket,
                        productId: productId,
                        quantity: current.quantity - 1
                    )
                }
                .disabled(inBasket == nil)
                Text(inBasket.map { TradingQuickAddEngine.formatQty($0.quantity) } ?? "0")
                    .font(.jakarta(14, weight: .semibold))
                    .foregroundStyle(UnifiedObsidian.textPrimary)
                    .frame(minWidth: 24)
                Button("+") {
                    let draft = priceDraft[productId] ?? priceText
                    let price = TradingQuickAddEngine.parseDecimal(draft) ?? knownPrice ?? inBasket?.unitPrice
                    guard let price, price >= 0 else {
                        banner = "Enter a unit price before adding."
                        return
                    }
                    banner = nil
                    basket = RetailFastSellEngine.upsertLine(
                        basket: basket,
                        productId: productId,
                        productLabel: name,
                        skuCode: sku,
                        uomId: uomId,
                        uomLabel: uomLabel(uomId),
                        unitPrice: price,
                        deltaQty: 1
                    )
                }
            }
            .font(.jakarta(18, weight: .bold))
            .foregroundStyle(RetailAccent)
        }
        .padding(12)
        .background(UnifiedObsidian.raised)
        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
    }

    private func chip(_ label: String, selected: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(label)
                .font(.jakarta(12, weight: .semibold))
                .foregroundStyle(selected ? Color(hex: 0x041018) : UnifiedObsidian.textPrimary)
                .padding(.horizontal, 12)
                .padding(.vertical, 8)
                .background(selected ? RetailAccent : UnifiedObsidian.raised)
                .clipShape(Capsule())
        }
        .buttonStyle(.plain)
    }

    private func uomLabel(_ id: String?) -> String {
        guard let id, !id.isEmpty else { return "pcs" }
        if let match = uoms.first(where: { $0.id == id }) {
            return match.code.isEmpty ? match.name : match.code
        }
        return "pcs"
    }

    private func bootstrap() async {
        loading = true
        if let rawCats = try? await BusinessAPI.searchCategories(companyId: companyId, momentId: momentId) {
            categories = rawCats.compactMap { dict in
                guard let id = dict["categoryId"] as? String else { return nil }
                return (
                    id: id,
                    name: (dict["displayName"] as? String) ?? "Category",
                    parentId: dict["parentCategoryId"] as? String
                )
            }
        }
        if let rawUoms = try? await BusinessAPI.listUoms(companyId: companyId) {
            uoms = rawUoms.compactMap { dict in
                guard let id = dict["uomId"] as? String else { return nil }
                return (
                    id: id,
                    code: (dict["code"] as? String) ?? "",
                    name: (dict["displayName"] as? String) ?? "Unit"
                )
            }
        }
        if let rawAccounts = try? await BusinessAPI.listAccounts(companyId: companyId) {
            accounts = rawAccounts.compactMap { dict in
                guard let id = dict["companyAccountId"] as? String else { return nil }
                let label = (dict["displayName"] as? String)?.nilIfEmpty
                    ?? (dict["accountCode"] as? String)?.nilIfEmpty
                    ?? id
                return (id: id, label: label)
            }
            accountId = accounts.first(where: {
                $0.label.localizedCaseInsensitiveContains("cash")
            })?.id ?? accounts.first?.id
        }
        if let rawLocs = try? await BusinessAPI.searchLocations(companyId: companyId, momentId: momentId) {
            locations = rawLocs.compactMap { dict in
                guard let id = dict["locationId"] as? String else { return nil }
                return (id: id, name: (dict["displayName"] as? String) ?? id)
            }
            if locationId == nil { locationId = locations.first?.id }
        }
        if let rawParties = try? await BusinessAPI.searchParties(companyId: companyId, momentId: momentId, role: "CUSTOMER") {
            customers = rawParties.compactMap { dict in
                guard let id = dict["partyId"] as? String else { return nil }
                return (id: id, name: (dict["displayName"] as? String) ?? id)
            }
            walkInId = customers.first(where: {
                $0.name.caseInsensitiveCompare("Walk-in") == .orderedSame
                    || $0.name.caseInsensitiveCompare("Walk-in customer") == .orderedSame
            })?.id
            if walkInId == nil {
                // Retail counter cash sales need a walk-in party; seed once if missing.
                _ = try? await BusinessAPI.postCommand(
                    commandType: "CreateCustomer",
                    companyId: companyId,
                    momentId: momentId,
                    payload: ["displayName": "Walk-in"]
                )
                if let refreshed = try? await BusinessAPI.searchParties(companyId: companyId, momentId: momentId, role: "CUSTOMER") {
                    customers = refreshed.compactMap { dict in
                        guard let id = dict["partyId"] as? String else { return nil }
                        return (id: id, name: (dict["displayName"] as? String) ?? id)
                    }
                    walkInId = customers.first(where: {
                        $0.name.caseInsensitiveCompare("Walk-in") == .orderedSame
                    })?.id
                }
            }
            partyId = walkInId
        }
        await reloadCatalogue()
    }

    private func reloadCatalogue() async {
        loading = true
        banner = nil
        let catParent = selectedSubcategoryId ?? selectedCategoryId
        do {
            products = try await BusinessAPI.searchProducts(
                companyId: companyId,
                momentId: momentId,
                q: query.trimmingCharacters(in: .whitespacesAndNewlines).nilIfEmpty,
                status: "ACTIVE",
                categoryId: catParent
            )
        } catch {
            banner = error.localizedDescription
        }
        loading = false
    }

    private func saveSale() async {
        banner = nil
        toast = nil
        let walkInAllowed = tender == .full && walkInId != nil
        let effectiveParty = partyId ?? walkInId
        let err = RetailFastSellEngine.validateCheckout(
            basket: basket,
            partyId: effectiveParty,
            tender: tender,
            amountReceived: TradingQuickAddEngine.parseDecimal(amountReceived),
            accountId: accountId,
            walkInAllowed: walkInAllowed
        )
        guard err == nil, let effectiveParty, !effectiveParty.isEmpty else {
            banner = err ?? "Select a customer."
            return
        }
        saving = true
        let payload = RetailFastSellEngine.buildRecordSalePayload(
            basket: basket,
            partyId: effectiveParty,
            currencyCode: currency,
            tender: tender,
            amountReceived: TradingQuickAddEngine.parseDecimal(amountReceived),
            accountId: accountId,
            handedOver: handedOver,
            locationId: locationId
        )
        do {
            _ = try await BusinessAPI.postCommand(
                commandType: "RecordSale",
                companyId: companyId,
                momentId: momentId,
                payload: payload,
                idempotencyKey: UUID().uuidString
            )
            basket = [:]
            priceDraft = [:]
            amountReceived = ""
            tender = .full
            partyId = walkInId
            phase = .catalogue
            toast = "Sale saved · Ready for next customer"
        } catch {
            banner = error.localizedDescription
        }
        saving = false
    }
}

private extension String {
    var nilIfEmpty: String? {
        let t = trimmingCharacters(in: .whitespacesAndNewlines)
        return t.isEmpty ? nil : t
    }
}

/// Unified Retail stock entry (V2.3 / V6.0) — Receive / Adjust / Move / Request.
/// Lives here so synchronized-folder builds always compile it (standalone RetailStockHost.swift was skipped by stale Xcode file lists).
/// Caller: BusinessHost.stockFlow (~L198) via overlay `.stock`.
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
