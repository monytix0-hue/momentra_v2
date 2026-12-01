import Foundation

/// Build live DST/TRD picker rows from the operating projection (APK `buildOperatingLovOptions` parity).
func buildOperatingLovOptions(
    kind: String,
    projection: OperatingProjectionPayload?,
    channels: [String] = [],
    local: [OperatingLovOption] = [],
    mode: String = "",
    openAmount: String? = nil,
    productSell: String? = nil,
    productBuy: String? = nil,
    productMrp: String? = nil,
    onHandQty: String? = nil,
    returnDirection: String = "",
    deliveryDirection: String = "",
    /// Fresh `listOperatingMasters` rows — merged for party / product pickers before projection refresh.
    tableMasters: [OperatingMasterPayload] = []
) -> [OperatingLovOption] {
    let picker = kind.uppercased()
    let masters: [OperatingMasterPayload] = {
        guard !tableMasters.isEmpty else { return projection?.masters ?? [] }
        var seen = Set<String>()
        var rows: [OperatingMasterPayload] = []
        for master in tableMasters + (projection?.masters ?? []) {
            let key = master.id.isEmpty
                ? "\(master.kind.uppercased())|\(master.name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased())"
                : master.id
            if seen.insert(key).inserted { rows.append(master) }
        }
        return rows
    }()
    let rows: [OperatingLovOption]
    switch picker {
    case OperatingLovKind.openInvoices:
        rows = obligationRows(projection, receivable: true)
    case OperatingLovKind.openPayables:
        rows = obligationRows(projection, receivable: false)
    case OperatingLovKind.obligation:
        rows = obligationRowsForMode(mode, projection)
    case OperatingLovKind.openOrders, OperatingLovKind.salesOrder, OperatingLovKind.purchaseOrder:
        rows = openOrderRows(projection, side: picker)
    case OperatingLovKind.pendingDeliveries:
        rows = pendingDeliveryRows(projection, deliveryDirection: deliveryDirection)
    case OperatingLovKind.returnable:
        rows = returnableRows(projection, returnDirection: returnDirection)
    case OperatingLovKind.pendingRequests:
        rows = pendingRequestRows(projection)
    case OperatingLovKind.linkedSource:
        rows = linkedSourceRows(projection)
    case OperatingLovKind.paymentMethod:
        rows = OperatingLovSeeds.paymentMethods
    case OperatingLovKind.paymentTerms:
        rows = OperatingLovSeeds.paymentTerms
    case OperatingLovKind.carrier:
        rows = carrierRows(masters) + OperatingLovSeeds.carriers
    case OperatingLovKind.stockReason:
        rows = OperatingLovSeeds.stockReasons
    case OperatingLovKind.returnReason:
        rows = OperatingLovSeeds.returnReasons
    case OperatingLovKind.reason:
        rows = OperatingLovSeeds.reasons
    case OperatingLovKind.note:
        rows = OperatingLovSeeds.notes
    case OperatingLovKind.expenseType, OperatingLovKind.expenseCategory:
        rows = expenseTypeRows(masters) + OperatingLovSeeds.expenseTypes
    case OperatingLovKind.expensePayee:
        rows = expensePayeeRows(projection)
    case OperatingLovKind.amountNow, OperatingLovKind.documentAmount:
        rows = OperatingLovSeeds.amountPresets(kind: picker, fullAmount: openAmount)
    case OperatingLovKind.lineQty:
        rows = OperatingLovSeeds.lineQtys
    case OperatingLovKind.stockQty:
        rows = OperatingLovSeeds.stockQtyPresets(onHand: onHandQty)
    case OperatingLovKind.price:
        rows = OperatingLovSeeds.pricePresets(list: productMrp ?? productSell, trading: productSell, promo: productBuy)
    case OperatingLovKind.gstRate:
        rows = OperatingLovSeeds.gstRates
    case OperatingLovKind.decision:
        rows = OperatingLovSeeds.decisions
    case OperatingLovKind.billKind:
        rows = OperatingLovSeeds.billKinds
    case OperatingLovKind.movementType:
        rows = OperatingLovSeeds.movementTypes
    case OperatingLovKind.notify:
        rows = OperatingLovSeeds.notifyPresets
    case OperatingLovKind.dateValue:
        rows = OperatingLovSeeds.dateValues
    default:
        var base = tradingLovOptions(kind: picker, masters: masters, local: local)
        if picker == OperatingLovKind.channel, !channels.isEmpty {
            let channelRows = channels.map {
                OperatingLovOption(id: "channel-\($0)", name: $0, kind: OperatingLovKind.channel, category: "All")
            }
            base += channelRows
        }
        return base.dedupeByName()
    }
    return rows.dedupeByName()
}

private extension Array where Element == OperatingLovOption {
    func dedupeByName() -> [OperatingLovOption] {
        var seen = Set<String>()
        return filter { row in
            let key = row.name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
            guard !key.isEmpty, seen.insert(key).inserted else { return false }
            return true
        }
    }
}

private func blankNil(_ value: String?) -> String? {
    guard let t = value?.trimmingCharacters(in: .whitespacesAndNewlines), !t.isEmpty else { return nil }
    return t
}

private func dayPrefix(_ value: String?) -> String? {
    guard let value, !value.isEmpty else { return nil }
    // User-facing: "1 Dec", not the raw wire date "2026-12-01".
    return OperatingV12Date.short(value) ?? String(value.prefix(10))
}

func expensePayeeRows(_ projection: OperatingProjectionPayload?) -> [OperatingLovOption] {
    let activity = projection?.activity ?? []
    let spendIds = Set(activity.filter { $0.eventType.uppercased() == "SPEND" }.map(\.id))
    var names: [String] = []
    for row in activity where row.eventType.uppercased() == "SPEND" {
        if row.approvalStatus?.uppercased() == "REJECTED" { continue }
        if let name = blankNil(row.counterpartyName) { names.append(name) }
    }
    for row in projection?.paymentReadiness ?? [] where spendIds.contains(row.id) {
        if let name = blankNil(row.counterpartyName) { names.append(name) }
    }
    var seen = Set<String>()
    return names.compactMap { name in
        let key = name.lowercased()
        guard seen.insert(key).inserted else { return nil }
        return OperatingLovOption(
            id: "expense-payee-\(key)",
            name: name,
            kind: OperatingLovKind.expensePayee,
            subtitle: "From a past expense",
            category: "All"
        )
    }
}

private func obligationRows(_ projection: OperatingProjectionPayload?, receivable: Bool) -> [OperatingLovOption] {
    (projection?.paymentReadiness ?? []).compactMap { row in
        let wanted = receivable
            ? row.relevance == "RECEIVABLE"
            : (row.relevance == "PAYABLE" || row.relevance == "REIMBURSEMENT")
        guard wanted else { return nil }
        let subtitle = [blankNil(row.counterpartyName), blankNil(row.status), dayPrefix(row.dueAt).map { "due \($0)" }]
            .compactMap { $0 }
            .joined(separator: " · ")
        return OperatingLovOption(
            id: row.id,
            name: row.title,
            kind: receivable ? OperatingLovKind.openInvoices : OperatingLovKind.openPayables,
            subtitle: blankNil(subtitle),
            detailAmount: row.amount,
            category: "All"
        )
    }
}

private func obligationRowsForMode(_ mode: String, _ projection: OperatingProjectionPayload?) -> [OperatingLovOption] {
    (projection?.paymentReadiness ?? []).compactMap { row in
        let wanted = mode.uppercased() == "COLLECTION"
            ? row.relevance == "RECEIVABLE"
            : (row.relevance == "PAYABLE" || row.relevance == "REIMBURSEMENT")
        guard wanted else { return nil }
        let subtitle = [
            blankNil(row.counterpartyName),
            dayPrefix(row.occurredAt),
            blankNil(row.amount).map { "Open \($0)" },
            dayPrefix(row.dueAt),
        ]
        .compactMap { $0 }
        .joined(separator: " · ")
        return OperatingLovOption(
            id: row.id,
            name: row.title,
            kind: OperatingLovKind.obligation,
            subtitle: blankNil(subtitle),
            detailAmount: row.amount,
            category: "All"
        )
    }
}

func openOrderMatchesPicker(rowOrderSide: String?, pickerKind: String) -> Bool {
    switch pickerKind.uppercased() {
    case OperatingLovKind.purchaseOrder:
        return rowOrderSide == "PURCHASE"
    default:
        return rowOrderSide != "PURCHASE"
    }
}

private func openOrderRows(_ projection: OperatingProjectionPayload?, side: String) -> [OperatingLovOption] {
    return (projection?.activity ?? []).compactMap { row in
        guard row.eventType.uppercased() == "ORDER" else { return nil }
        let status = (row.status ?? "").uppercased()
        if status == "COMPLETED" || status == "CANCELLED" { return nil }
        guard openOrderMatchesPicker(rowOrderSide: row.orderSide, pickerKind: side) else { return nil }
        let subtitle = [blankNil(row.counterpartyName), blankNil(row.status) ?? "Open", dayPrefix(row.occurredAt)]
            .compactMap { $0 }
            .joined(separator: " · ")
        return OperatingLovOption(
            id: row.id,
            name: row.title,
            kind: side,
            subtitle: blankNil(subtitle),
            detailAmount: row.estimatedAmount ?? row.amount,
            category: "All"
        )
    }
}

private func pendingDeliveryRows(_ projection: OperatingProjectionPayload?, deliveryDirection: String = "") -> [OperatingLovOption] {
    let incoming = deliveryDirection.localizedCaseInsensitiveContains("Incoming")
    let outgoing = deliveryDirection.localizedCaseInsensitiveContains("Outgoing")
    return (projection?.activity ?? []).compactMap { row in
        let type = row.eventType.uppercased()
        guard type == "SALE" || type == "PURCHASE" else { return nil }
        if incoming && type != "PURCHASE" { return nil }
        if outgoing && type != "SALE" { return nil }
        let status = (row.status ?? "").uppercased()
        if status == "COMPLETED" || status == "CANCELLED" { return nil }
        if (row.orderStatus ?? "").uppercased() == "CANCELLED" { return nil }
        let isOutgoing = type == "SALE"
        let qty = blankNil(row.quantity)
        let subtitle = [
            isOutgoing ? "Outgoing" : "Incoming",
            qty.map { "\($0) pending" },
            blankNil(row.counterpartyName),
        ]
        .compactMap { $0 }
        .joined(separator: " · ")
        return OperatingLovOption(
            id: row.id,
            name: row.title,
            kind: OperatingLovKind.pendingDeliveries,
            subtitle: blankNil(subtitle),
            detailAmount: qty,
            category: "All"
        )
    }
}

private func returnableRows(_ projection: OperatingProjectionPayload?, returnDirection: String = "") -> [OperatingLovOption] {
    let directed = !returnDirection.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    let customerReturn = TradingReturnableSources.isCustomerReturn(returnDirection)
    return (projection?.activity ?? []).compactMap { row in
        if directed {
            guard TradingReturnableSources.isEligible(
                eventType: row.eventType,
                orderSide: row.orderSide,
                status: row.status,
                orderStatus: row.orderStatus,
                approvalStatus: row.approvalStatus,
                quantity: row.quantity,
                amount: row.amount,
                estimatedAmount: row.estimatedAmount,
                customerReturn: customerReturn
            ) else { return nil }
        } else {
            let type = row.eventType.uppercased()
            guard type == "SALE" || type == "PURCHASE" else { return nil }
            if (row.status ?? "").uppercased() == "CANCELLED" { return nil }
        }
        let type = row.eventType.uppercased()
        let subtitle = [
            blankNil(row.counterpartyName),
            blankNil(row.quantity).map { "\($0) returnable" },
            type.lowercased().capitalized,
        ]
        .compactMap { $0 }
        .joined(separator: " · ")
        return OperatingLovOption(
            id: row.id,
            name: row.title,
            kind: OperatingLovKind.returnable,
            subtitle: blankNil(subtitle),
            detailAmount: row.estimatedAmount ?? row.amount,
            category: "All"
        )
    }
}

private func pendingRequestRows(_ projection: OperatingProjectionPayload?) -> [OperatingLovOption] {
    let fromAttention = (projection?.attention ?? []).filter {
        $0.kind.caseInsensitiveCompare("APPROVAL") == .orderedSame
    }.map {
        OperatingLovOption(
            id: $0.id,
            name: $0.title,
            kind: OperatingLovKind.pendingRequests,
            subtitle: $0.counterpartyName ?? "Pending approval",
            detailAmount: $0.amount,
            category: "All"
        )
    }
    let fromActivity = (projection?.activity ?? []).compactMap { row -> OperatingLovOption? in
        let pending = (row.approvalStatus ?? "").caseInsensitiveCompare("PENDING") == .orderedSame
            || row.eventType.uppercased() == "APPROVAL"
        guard pending else { return nil }
        let subtitle = [blankNil(row.counterpartyName), blankNil(row.note)]
            .compactMap { $0 }
            .joined(separator: " · ")
        return OperatingLovOption(
            id: row.id,
            name: row.title,
            kind: OperatingLovKind.pendingRequests,
            subtitle: blankNil(subtitle) ?? "Pending",
            detailAmount: row.amount,
            category: "All"
        )
    }
    var seen = Set<String>()
    return (fromAttention + fromActivity).filter { seen.insert($0.id).inserted }
}

private func linkedSourceRows(_ projection: OperatingProjectionPayload?) -> [OperatingLovOption] {
    let allowed: Set<String> = [
        "SALE", "PURCHASE", "ORDER", "CUSTOMER_ORDER", "SHIPMENT", "DELIVERY",
        "COLLECTION", "PAYMENT", "SPEND", "STOCK", "RETURN", "BUDGET",
    ]
    return (projection?.activity ?? []).compactMap { row in
        let type = row.eventType.uppercased()
        guard allowed.contains(type) else { return nil }
        let subtitle = [type, blankNil(row.counterpartyName), blankNil(row.amount), dayPrefix(row.occurredAt)]
            .compactMap { $0 }
            .joined(separator: " · ")
        return OperatingLovOption(
            id: row.id,
            name: blankNil(row.title) ?? type,
            kind: OperatingLovKind.linkedSource,
            subtitle: blankNil(subtitle),
            category: "All"
        )
    }
}

private func carrierRows(_ masters: [OperatingMasterPayload]) -> [OperatingLovOption] {
    masters.filter {
        ["CARRIER", "TRANSPORTER", "ROUTE", "VEHICLE"].contains($0.kind.uppercased())
    }.map {
        OperatingLovOption(
            id: $0.id,
            name: $0.name,
            kind: OperatingLovKind.carrier,
            subtitle: $0.kind,
            category: "All"
        )
    }
}

private func expenseTypeRows(_ masters: [OperatingMasterPayload]) -> [OperatingLovOption] {
    masters.filter {
        ["EXPENSE_CATEGORY", "EXPENSE_TYPE", "CATEGORY"].contains($0.kind.uppercased())
    }.map {
        OperatingLovOption(
            id: $0.id,
            name: $0.name,
            kind: OperatingLovKind.expenseType,
            subtitle: $0.category ?? $0.kind,
            category: "All"
        )
    }
}

// MARK: - MKT Client (CLIENT_CAMPAIGN) pickers — APK `buildMarketingClientLovOptions` parity

/// Live MKT Client picker rows: open invoice / payable, activity, saved client / vendor,
/// service, metric, approver (team member), approval item, posted invoice, channel.
func buildMarketingClientLovOptions(kind: String, projection: OperatingProjectionPayload?) -> [OperatingLovOption] {
    let k = kind.uppercased()
    let masters = projection?.masters ?? []
    let activity = projection?.activity ?? []
    /// Prefer server `openActivities` (whole Moment); fall back to pulse `activity` for older APIs.
    let openActivitySource: [OperatingActivityPayload] = {
        if let dedicated = projection?.openActivities, !dedicated.isEmpty { return dedicated }
        return activity
    }()
    func mastersOf(_ kinds: Set<String>) -> [OperatingMasterPayload] {
        masters.filter { kinds.contains($0.kind.uppercased()) }
    }
    /// Align with server `activityClosed` — do not treat CLOSED as terminal for marketing pickers.
    func closed(_ status: String?) -> Bool {
        ["DONE", "COMPLETED", "CANCELLED"].contains((status ?? "").uppercased())
    }
    func joined(_ parts: [String?]) -> String? {
        let s = parts.compactMap { $0?.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }.joined(separator: " · ")
        return s.isEmpty ? nil : s
    }
    let rows: [OperatingLovOption]
    switch k {
    case OperatingLovKind.client:
        var out: [OperatingLovOption] = []
        if let party = projection?.partyName?.trimmingCharacters(in: .whitespaces), !party.isEmpty {
            out.append(OperatingLovOption(id: "party:\(party)", name: party, kind: k, subtitle: "Campaign client"))
        }
        out += mastersOf(["CUSTOMER", "BUYER", "PARTY"]).map {
            OperatingLovOption(id: $0.id, name: $0.name, kind: k, subtitle: $0.code)
        }
        rows = out
    case OperatingLovKind.vendor:
        rows = mastersOf(["VENDOR", "SUPPLIER"]).map {
            OperatingLovOption(id: $0.id, name: $0.name, kind: k, subtitle: $0.code)
        }
    case OperatingLovKind.service:
        rows = mastersOf(["SERVICE"]).map { m in
            var o = OperatingLovOption(
                id: m.id, name: m.name, kind: k,
                subtitle: joined([m.hsn.map { "SAC \($0)" }, m.gstRate.map { "GST \($0)%" }])
            )
            o.detailAmount = m.sellPrice
            o.sellPrice = m.sellPrice
            o.hsn = m.hsn
            o.gstRate = m.gstRate
            return o
        }
    case OperatingLovKind.openActivities:
        rows = openActivitySource.filter { $0.eventType.uppercased() == "ACTIVITY" && !closed($0.status) }.map {
            let stage = $0.lifecycleStage.map { MarketingTaxonomy.stageLabel($0) }
            let scope = $0.activityScope.map {
                MarketingTaxonomy.scopeCode($0) == "CHANNEL" ? "Channel" : "Campaign"
            }
            let family = $0.channelFamily.map { MarketingTaxonomy.familyLabel($0) }
            let action = $0.activityType?
                .replacingOccurrences(of: "_", with: " ")
                .lowercased()
                .split(separator: " ")
                .map { $0.prefix(1).uppercased() + $0.dropFirst() }
                .joined(separator: " ")
            return OperatingLovOption(
                id: $0.id, name: $0.title, kind: k,
                subtitle: joined([
                    stage,
                    scope,
                    family,
                    $0.channelName,
                    action,
                    $0.status?.replacingOccurrences(of: "_", with: " ").lowercased(),
                ])
            )
        }
    case OperatingLovKind.teamMember:
        rows = ((projection?.participants ?? []) + mastersOf(["STAFF"]).map(\.name))
            .filter { !$0.trimmingCharacters(in: .whitespaces).isEmpty }
            .map { OperatingLovOption(id: "person:\($0)", name: $0, kind: k) }
    case OperatingLovKind.approvalItem:
        rows = activity.filter {
            ($0.approvalStatus ?? "").uppercased() == "PENDING" || $0.eventType.uppercased() == "APPROVAL"
        }.map {
            var o = OperatingLovOption(id: $0.id, name: $0.title, kind: k, subtitle: joined([$0.counterpartyName, $0.eventType.lowercased()]))
            o.detailAmount = $0.amount
            return o
        }
    case OperatingLovKind.postedInvoice:
        rows = activity.filter { $0.eventType.uppercased() == "INVOICE" }.map {
            var o = OperatingLovOption(id: $0.id, name: $0.title, kind: k, subtitle: joined([$0.counterpartyName, String($0.occurredAt.prefix(10))]))
            o.detailAmount = $0.amount
            return o
        }
    case OperatingLovKind.metric:
        rows = MarketingClientQuickAddCopy.resultMetrics.map { OperatingLovOption(id: $0.code, name: $0.label, kind: k) }
    case OperatingLovKind.attributionModel:
        rows = MarketingClientQuickAddCopy.attributionModels.map { OperatingLovOption(id: $0, name: $0, kind: k) }
    case OperatingLovKind.marketingSpendCategory:
        rows = (MarketingClientQuickAddCopy.spendCategories + mastersOf(["BUDGET_CATEGORY", "EXPENSE_CATEGORY"]).map(\.name))
            .map { OperatingLovOption(id: $0, name: $0, kind: k) }
    case OperatingLovKind.channel:
        rows = ((projection?.life?.channels ?? []) + mastersOf(["CHANNEL"]).map(\.name))
            .filter { !$0.trimmingCharacters(in: .whitespaces).isEmpty }
            .map { OperatingLovOption(id: "channel:\($0)", name: $0, kind: k) }
    case OperatingLovKind.openPayables, OperatingLovKind.openInvoices:
        rows = buildOperatingLovOptions(kind: k, projection: projection, channels: projection?.life?.channels ?? [])
    default:
        rows = []
    }
    let documentRows: Set<String> = [
        OperatingLovKind.openPayables, OperatingLovKind.openInvoices, OperatingLovKind.openActivities,
        OperatingLovKind.approvalItem, OperatingLovKind.postedInvoice,
    ]
    var seen = Set<String>()
    return rows.filter { row in
        let key = documentRows.contains(k) ? row.id : row.name.trimmingCharacters(in: .whitespaces).lowercased()
        return seen.insert(key).inserted
    }
}
