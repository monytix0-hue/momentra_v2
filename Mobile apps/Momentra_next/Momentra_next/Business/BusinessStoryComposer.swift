import Foundation

/// Builds an 8-page story from figures already on the snapshot or pulse labels.
/// Missing coverage stays blank. No percentage, total, or ratio is calculated here.
enum BusinessStoryComposer {
    static func composeTrading(
        snapshot: TradingProjectionSnapshot,
        period: TradingReportingPeriod,
        userId: String
    ) -> BusinessStoryDocument {
        BusinessStorySanitizer.discardIdentity(userId)
        let name = BusinessStorySanitizer.publicText(snapshot.momentName) ?? "This business"
        let finance = snapshot.financeProjection
        let currency = snapshot.currencyCode
        let listsReady = !snapshot.loading && snapshot.loadError == nil

        let motion: [StoryMetric] = [
            money(id: "recognised_sales", label: "Recognised sales", raw: finance?.recognisedSales, availability: finance?.salesAvailability, currency: currency, source: "Trading pulse"),
            targetMetric(snapshot),
        ]
        let orders = orderMetrics(snapshot)
        let moneyPage = moneyMetrics(snapshot)
        let goods = goodsMetrics(snapshot)
        let people = peopleMetrics(snapshot, listsReady: listsReady)
        let attention = attentionMetrics(snapshot, listsReady: listsReady)

        let pages: [[StoryMetric]] = [
            identityMetrics(name: name, status: snapshot.lifecycleStatus, model: snapshot.operatingModel, period: period),
            motion,
            orders,
            moneyPage,
            goods,
            people,
            attention,
            [],
        ]
        return assemble(
            kind: .trading,
            momentName: name,
            period: period,
            pages: pages,
            opening: openingLine(name: name, status: snapshot.lifecycleStatus, model: snapshot.operatingModel, period: period, failed: snapshot.loadError != nil),
            empties: [
                "",
                "No movement is recorded on the current pulse.",
                "No sales or order figures are recorded.",
                "No money figures are recorded.",
                "No purchase, goods, or stock figures are recorded.",
                "No people or channel records are loaded.",
                "Nothing recorded needs attention.",
                "",
            ]
        )
    }

    static func composeRetail(
        momentName: String,
        period: TradingReportingPeriod,
        userId: String,
        sales: String,
        cash: String,
        collections: String,
        expenses: String,
        receivables: String,
        payables: String,
        stock: String,
        pulseFailed: Bool,
        operatingModel: String? = nil
    ) -> BusinessStoryDocument {
        BusinessStorySanitizer.discardIdentity(userId)
        let name = BusinessStorySanitizer.publicText(momentName) ?? "This store"
        let salesMetric = labeled("recognised_sales", "Recognised sales", sales, "Business pulse")
        let stockMetric = labeled("on_hand_stock", "On-hand stock", stock, "Business pulse")
        let receivableMetric = labeled("receivables", "Receivables", receivables, "Business pulse")
        let payableMetric = labeled("payables", "Payables", payables, "Business pulse")
        let pages: [[StoryMetric]] = [
            identityMetrics(name: name, status: nil, model: operatingModel, period: period),
            [salesMetric],
            [salesMetric],
            [
                labeled("cash_position", "Cash position", cash, "Business pulse"),
                labeled("collections", "Collections", collections, "Business pulse"),
                labeled("expenses", "Expenses", expenses, "Business pulse"),
                receivableMetric,
                payableMetric,
            ],
            [stockMetric],
            [missing("people", "People", "No people list is loaded on this surface")],
            [receivableMetric, payableMetric, stockMetric],
            [],
        ]
        return assemble(
            kind: .retail,
            momentName: name,
            period: period,
            pages: pages,
            opening: openingLine(name: name, status: nil, model: operatingModel, period: period, failed: pulseFailed),
            empties: [
                "",
                "No movement is recorded on the current pulse.",
                "No earned figure is recorded.",
                "No money figures are recorded.",
                "No stock figure is recorded.",
                "No people records are loaded.",
                "Nothing recorded is waiting to carry forward.",
                "",
            ]
        )
    }

    static func composeManufacturing(
        momentName: String,
        period: TradingReportingPeriod,
        userId: String,
        sales: String,
        cash: String,
        expenses: String,
        stock: String,
        pulseFailed: Bool,
        operatingModel: String? = nil
    ) -> BusinessStoryDocument {
        BusinessStorySanitizer.discardIdentity(userId)
        let name = BusinessStorySanitizer.publicText(momentName) ?? "This plant"
        let salesMetric = labeled("recognised_sales", "Recognised sales", sales, "Business pulse")
        let expenseMetric = labeled("expenses", "Expenses", expenses, "Business pulse")
        let cashMetric = labeled("cash_position", "Cash position", cash, "Business pulse")
        let stockMetric = labeled("on_hand_stock", "On-hand stock", stock, "Business pulse")
        let pages: [[StoryMetric]] = [
            identityMetrics(name: name, status: nil, model: operatingModel, period: period),
            [salesMetric, expenseMetric],
            [
                salesMetric,
                missing("accepted_output", "Accepted output", "Production output is not on this pulse"),
                missing("open_promises", "Open promises", "Open production promises are not on this pulse"),
            ],
            [salesMetric, cashMetric, expenseMetric],
            [
                stockMetric,
                missing("materials_consumed", "Materials consumed", "Material consumption is not on this pulse"),
            ],
            [missing("people", "People", "No people list is loaded on this surface")],
            [],
            [],
        ]
        return assemble(
            kind: .manufacturing,
            momentName: name,
            period: period,
            pages: pages,
            opening: openingLine(name: name, status: nil, model: operatingModel, period: period, failed: pulseFailed),
            empties: [
                "",
                "No movement is recorded on the current pulse.",
                "Accepted output and open promises are not on this pulse.",
                "No money figures are recorded.",
                "No material or stock figures are recorded.",
                "No people records are loaded.",
                "Nothing recorded is waiting for attention.",
                "",
            ]
        )
    }

    static func composeClient(
        momentName: String,
        period: TradingReportingPeriod,
        userId: String,
        invoiced: String,
        cash: String,
        spend: String,
        receivable: String,
        pulseFailed: Bool,
        operatingModel: String? = nil
    ) -> BusinessStoryDocument {
        BusinessStorySanitizer.discardIdentity(userId)
        let name = BusinessStorySanitizer.publicText(momentName) ?? "This campaign"
        let invoicedMetric = labeled("client_invoice", "Invoiced fees", invoiced, "Business pulse")
        let spendMetric = labeled("campaign_spend", "Campaign spend", spend, "Business pulse")
        let cashMetric = labeled("cash_position", "Cash position", cash, "Business pulse")
        let receivableMetric = labeled("client_receivable", "Client receivable", receivable, "Business pulse")
        let pages: [[StoryMetric]] = [
            identityMetrics(name: name, status: nil, model: operatingModel, period: period),
            [spendMetric],
            [missing("recorded_results", "Recorded results", "No result figures are recorded. Nothing here is estimated.")],
            [invoicedMetric, spendMetric, cashMetric],
            [missing("audience_response", "Audience or channel response", "No audience or channel result is recorded")],
            [missing("people", "People", "No people list is loaded on this surface")],
            [receivableMetric],
            [],
        ]
        return assemble(
            kind: .client,
            momentName: name,
            period: period,
            pages: pages,
            opening: openingLine(name: name, status: nil, model: operatingModel, period: period, failed: pulseFailed),
            empties: [
                "",
                "No campaign spend is recorded.",
                "No result figures are recorded. Nothing here is estimated.",
                "No delivery economics are recorded.",
                "No audience or channel result is recorded.",
                "No people records are loaded.",
                "No open client balance is recorded.",
                "",
            ]
        )
    }

    static func composeOwn(
        momentName: String,
        period: TradingReportingPeriod,
        userId: String,
        cash: String,
        spend: String,
        pulseFailed: Bool,
        operatingModel: String? = nil
    ) -> BusinessStoryDocument {
        BusinessStorySanitizer.discardIdentity(userId)
        let name = BusinessStorySanitizer.publicText(momentName) ?? "This campaign"
        let spendMetric = labeled("campaign_spend", "Campaign spend", spend, "Business pulse")
        let cashMetric = labeled("cash_position", "Cash position", cash, "Business pulse")
        let pages: [[StoryMetric]] = [
            identityMetrics(name: name, status: nil, model: operatingModel, period: period),
            [spendMetric],
            [missing("audience_response", "Audience response", "No audience response is recorded. Nothing here is estimated.")],
            [spendMetric, cashMetric],
            [missing("audience_connection", "Audience connection", "No audience connection is recorded")],
            [missing("people", "People", "No people list is loaded on this surface")],
            [spendMetric, cashMetric].filter { $0.coverage != .recorded },
            [],
        ]
        return assemble(
            kind: .own,
            momentName: name,
            period: period,
            pages: pages,
            opening: openingLine(name: name, status: nil, model: operatingModel, period: period, failed: pulseFailed) + " Client billing is not part of this story.",
            empties: [
                "",
                "No campaign spend is recorded.",
                "No audience response is recorded. Nothing here is estimated.",
                "No spend or cash figure is recorded.",
                "No audience connection is recorded.",
                "No people records are loaded.",
                "Nothing recorded needs attention. Client billing is not part of this story.",
                "",
            ]
        )
    }

    // MARK: - Trading fields

    private static func moneyMetrics(_ snapshot: TradingProjectionSnapshot) -> [StoryMetric] {
        let finance = snapshot.financeProjection
        let currency = snapshot.currencyCode
        var metrics = [
            money(id: "collections", label: "Collections", raw: finance?.collectedCash, availability: finance?.collectionsAvailability, currency: currency, source: "Trading pulse"),
            money(id: "payments", label: "Payments", raw: finance?.paidCash, availability: finance?.paymentsAvailability, currency: currency, source: "Trading pulse"),
            money(id: "cash_position", label: "Cash position", raw: finance?.netCashMovement, availability: finance?.cashAvailability, currency: currency, source: "Trading pulse"),
            money(id: "expenses", label: "Expenses", raw: finance?.expenses, availability: finance?.expensesAvailability, currency: currency, source: "Trading pulse"),
            obligationAmount("receivables", "Receivables", snapshot.receivables, currency: currency),
            obligationAmount("payables", "Payables", snapshot.payables, currency: currency),
        ]
        if snapshot.hasTaxCapability {
            metrics.append(contentsOf: gstMetrics(snapshot.gstProjection, currency: currency))
        } else {
            metrics.append(StoryMetric(id: "gst", label: "GST", displayValue: "Not part of this story", coverage: .notApplicable, source: "Tax capability is off for this Moment"))
        }
        return metrics
    }

    private static func orderMetrics(_ snapshot: TradingProjectionSnapshot) -> [StoryMetric] {
        let finance = snapshot.financeProjection
        var metrics = [
            money(id: "recognised_sales", label: "Recognised sales", raw: finance?.recognisedSales, availability: finance?.salesAvailability, currency: snapshot.currencyCode, source: "Trading pulse"),
        ]
        guard let orders = snapshot.ordersProjection else {
            metrics.append(missing("orders", "Orders", "Order projection is not on this pulse"))
            return metrics
        }
        metrics.append(optionalCount("customer_orders_open", "Customer orders open", orders.customerOpenCount, source: "Order projection"))
        metrics.append(optionalPercent("customer_delivered_pct", "Customer delivered", orders.customerDeliveredPct, source: "Order projection"))
        metrics.append(optionalCount("supplier_orders_open", "Supplier orders open", orders.supplierOpenCount, source: "Order projection"))
        metrics.append(optionalPercent("supplier_received_pct", "Supplier received", orders.supplierReceivedPct, source: "Order projection"))
        return metrics
    }

    private static func goodsMetrics(_ snapshot: TradingProjectionSnapshot) -> [StoryMetric] {
        let finance = snapshot.financeProjection
        var metrics = [
            money(id: "purchases", label: "Purchases", raw: finance?.purchases, availability: finance?.purchasesAvailability, currency: snapshot.currencyCode, source: "Trading pulse"),
        ]
        if let stock = snapshot.stockProjection {
            metrics.append(qty("received_units", "Received units", stock.receivedUnits, availability: stock.availability, source: "Stock projection"))
            metrics.append(qty("dispatched_units", "Dispatched units", stock.dispatchedUnits, availability: stock.availability, source: "Stock projection"))
            metrics.append(qty("on_hand_stock", "On-hand stock", stock.onHandQty, availability: stock.availability, source: "Stock projection"))
        } else {
            metrics.append(missing("on_hand_stock", "On-hand stock", "Stock projection is not on this pulse"))
        }
        if let patterns = snapshot.distributionPatterns {
            if let days = patterns.avgFulfilmentDays {
                metrics.append(StoryMetric(id: "fulfilment_days", label: "Average fulfilment days", displayValue: "\(days)", coverage: .recorded, source: "Distribution projection"))
            }
            if let onTime = patterns.onTimePct {
                metrics.append(StoryMetric(id: "on_time_pct", label: "On time", displayValue: "\(onTime)%", coverage: .recorded, source: "Distribution projection"))
            }
            if let done = patterns.reorderDone {
                let value = patterns.reorderTotal.map { "\(done) / \($0)" } ?? "\(done)"
                metrics.append(StoryMetric(id: "reorders", label: "Reorders", displayValue: value, coverage: .recorded, source: "Distribution projection"))
            }
        }
        return metrics
    }

    private static func peopleMetrics(_ snapshot: TradingProjectionSnapshot, listsReady: Bool) -> [StoryMetric] {
        var metrics = [
            listCount("customers", "Customers", snapshot.customers.count, ready: listsReady, source: "Loaded party list"),
            listCount("dealers", "Dealers", snapshot.dealers.count, ready: listsReady, source: "Loaded party list"),
            listCount("parties", "Parties", snapshot.parties.count, ready: listsReady, source: "Loaded party list"),
            listCount("channels", "Channels", snapshot.channels.count, ready: listsReady, source: "Loaded channel list"),
            listCount("products", "Products", snapshot.products.count, ready: listsReady, source: "Loaded product list"),
            listCount("locations", "Locations", snapshot.locations.count, ready: listsReady, source: "Loaded location list"),
        ]
        let names = snapshot.channels.compactMap { BusinessStorySanitizer.publicText($0.displayName) }
        if !names.isEmpty {
            metrics.append(StoryMetric(id: "channel_names", label: "Channel names", displayValue: names.prefix(6).joined(separator: ", "), coverage: .recorded, source: "Loaded channel list"))
        }
        if let activity = snapshot.activityProjection {
            metrics.append(StoryMetric(id: "recent_activity", label: "Recent activity", displayValue: "\(activity.count)", coverage: .recorded, source: "Activity projection"))
        } else {
            metrics.append(missing("recent_activity", "Recent activity", "Activity projection is not on this pulse"))
        }
        return metrics
    }

    private static func attentionMetrics(_ snapshot: TradingProjectionSnapshot, listsReady: Bool) -> [StoryMetric] {
        var metrics = [
            obligationCount("receivables_overdue", "Receivables overdue", snapshot.receivables),
            obligationCount("payables_overdue", "Payables overdue", snapshot.payables),
            approvalCount(snapshot),
        ]
        if !listsReady && snapshot.loadError != nil {
            metrics.append(StoryMetric(id: "pulse_read", label: "Pulse", displayValue: "Unavailable", coverage: .unavailable, source: "The latest pulse read failed"))
        }
        return metrics
    }

    private static func targetMetric(_ snapshot: TradingProjectionSnapshot) -> StoryMetric {
        guard let target = snapshot.targetBudgetProjection, target.targetConfigured else {
            return missing("sales_target", "Sales target", "No active sales target is recorded")
        }
        return money(id: "sales_target", label: "Sales target", raw: target.targetAmount, availability: target.targetAmount == nil ? nil : "live", currency: snapshot.currencyCode, source: "Target list")
    }

    private static func gstMetrics(_ gst: TradingGstProjection?, currency: String) -> [StoryMetric] {
        guard let gst else {
            return [missing("gst", "GST", "GST projection is not on this pulse")]
        }
        return [
            money(id: "output_gst", label: "Output GST", raw: gst.outputGst, availability: gst.availability, currency: currency, source: "GST projection"),
            money(id: "input_gst", label: "Input GST", raw: gst.inputGst, availability: gst.availability, currency: currency, source: "GST projection"),
            money(id: "net_gst", label: "Net GST", raw: gst.netDifference, availability: gst.availability, currency: currency, source: "GST projection"),
        ]
    }

    private static func obligationAmount(_ id: String, _ label: String, _ bucket: TradingObligationBucket, currency: String) -> StoryMetric {
        switch bucket.availability {
        case .restricted:
            return StoryMetric(id: id, label: label, displayValue: "Restricted", coverage: .restricted, source: "Obligation projection")
        case .projectionUnavailable:
            return missing(id, label, "Obligation projection is not available")
        case .live, .insufficientData:
            return money(id: id, label: label, raw: bucket.totalOutstanding, availability: nil, currency: currency, source: "Obligation projection")
        }
    }

    private static func obligationCount(_ id: String, _ label: String, _ bucket: TradingObligationBucket) -> StoryMetric {
        switch bucket.availability {
        case .restricted:
            return StoryMetric(id: id, label: label, displayValue: "Restricted", coverage: .restricted, source: "Obligation projection")
        case .projectionUnavailable, .insufficientData:
            return missing(id, label, "Overdue count is not on this projection")
        case .live:
            return StoryMetric(id: id, label: label, displayValue: "\(bucket.overdueCount)", coverage: .recorded, source: "Obligation projection")
        }
    }

    private static func approvalCount(_ snapshot: TradingProjectionSnapshot) -> StoryMetric {
        switch snapshot.approvalsAvailability {
        case .restricted:
            return StoryMetric(id: "approvals", label: "Approvals waiting", displayValue: "Restricted", coverage: .restricted, source: "Approval list")
        case .projectionUnavailable:
            return missing("approvals", "Approvals waiting", "Approval list is not available")
        case .live, .insufficientData:
            return StoryMetric(id: "approvals", label: "Approvals waiting", displayValue: "\(snapshot.pendingApprovals.count)", coverage: .recorded, source: "Approval list")
        }
    }

    // MARK: - Shared assembly

    private static func assemble(
        kind: BusinessStoryKind,
        momentName: String,
        period: TradingReportingPeriod,
        pages metricPages: [[StoryMetric]],
        opening: String,
        empties: [String]
    ) -> BusinessStoryDocument {
        let titles = BusinessStoryCatalog.pageTitles(for: kind)
        let recordedAcross = metricPages.flatMap { $0 }.filter { $0.coverage == .recorded }
        var pages: [StoryPageModel] = []
        for index in titles.indices {
            var metrics = index < metricPages.count ? metricPages[index] : []
            if kind == .own {
                metrics = metrics.filter { !isClientCommercial($0) }
            }
            let narrative: String
            if index == 0 {
                narrative = opening
            } else if index == titles.count - 1 {
                narrative = closeLine(recorded: kind == .own ? recordedAcross.filter { !isClientCommercial($0) } : recordedAcross, period: period, kind: kind)
            } else {
                let spoken = spoken(metrics)
                narrative = spoken.isEmpty ? empties[index] : spoken
            }
            pages.append(StoryPageModel(
                index: index,
                title: titles[index],
                narrativeKind: narrativeKind(for: index),
                narrative: narrative,
                metrics: metrics
            ))
        }
        return BusinessStoryDocument(
            id: BusinessStoryIdentity.nextPreviewID(kind: kind, period: period),
            kind: kind,
            momentName: momentName,
            period: period,
            pages: pages,
            previewOnly: true,
            generatedAt: Date()
        )
    }

    private static func identityMetrics(name: String, status: String?, model: String?, period: TradingReportingPeriod) -> [StoryMetric] {
        var metrics = [
            StoryMetric(id: "moment_name", label: "Moment", displayValue: name, coverage: .recorded, source: "Moment profile"),
            StoryMetric(id: "chapter_period", label: "Chapter period", displayValue: period.label, coverage: .recorded, source: "Selected chapter period"),
        ]
        if let status = BusinessStorySanitizer.publicText(status) {
            metrics.append(StoryMetric(id: "lifecycle", label: "Status", displayValue: status, coverage: .recorded, source: "Moment profile"))
        } else {
            metrics.append(missing("lifecycle", "Status", "Lifecycle status is not loaded"))
        }
        if let model = BusinessStorySanitizer.publicText(model) {
            metrics.append(StoryMetric(id: "operating_model", label: "Operating model", displayValue: model, coverage: .recorded, source: "Moment profile"))
        }
        return metrics
    }

    private static func openingLine(name: String, status: String?, model: String?, period: TradingReportingPeriod, failed: Bool) -> String {
        var parts = ["\(name). Chapter period \(period.label)."]
        if let status = BusinessStorySanitizer.publicText(status) {
            parts.append("Status \(status).")
        }
        if let model = BusinessStorySanitizer.publicText(model) {
            parts.append("Operating model \(model).")
        }
        parts.append("Figures are copied from the current recorded pulse. This is not a saved \(period.label) snapshot.")
        if failed {
            parts.append("The latest pulse read failed, so missing figures stay blank.")
        }
        return parts.joined(separator: " ")
    }

    private static func closeLine(recorded: [StoryMetric], period: TradingReportingPeriod, kind: BusinessStoryKind) -> String {
        var seen = Set<String>()
        let unique = recorded.filter { seen.insert($0.id).inserted }
        let body = unique.isEmpty
            ? "No figures were recorded for this chapter."
            : unique.map { "\($0.label): \($0.displayValue)." }.joined(separator: " ")
        var line = body + " This is a live preview for \(period.label), read from the current pulse. It is not a saved snapshot."
        if kind == .own {
            line += " Client billing is not part of this story."
        }
        return line
    }

    private static func spoken(_ metrics: [StoryMetric]) -> String {
        metrics.compactMap { metric in
            guard metric.coverage == .recorded else { return nil }
            return "\(metric.label): \(metric.displayValue)."
        }.joined(separator: " ")
    }

    private static func narrativeKind(for index: Int) -> StoryNarrativeKind {
        switch index {
        case 0: return .opening
        case 1: return .motion
        case 2: return .commercial
        case 3: return .money
        case 4: return .operations
        case 5: return .people
        case 6: return .attention
        default: return .close
        }
    }

    private static func isClientCommercial(_ metric: StoryMetric) -> Bool {
        let blob = "\(metric.id) \(metric.label)".lowercased()
        return blob.contains("invoice") || blob.contains("collection") || blob.contains("receivable")
    }

    private static func missing(_ id: String, _ label: String, _ source: String) -> StoryMetric {
        StoryMetric(id: id, label: label, displayValue: "Not recorded", coverage: .missing, source: source)
    }

    private static func labeled(_ id: String, _ label: String, _ raw: String, _ source: String) -> StoryMetric {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        let lower = trimmed.lowercased()
        if trimmed.isEmpty || lower == "not recorded" || lower.hasPrefix("not recorded") {
            return missing(id, label, source)
        }
        if lower == "unavailable" || lower == "forbidden" || lower.contains("projection unavailable") {
            return StoryMetric(id: id, label: label, displayValue: "Unavailable", coverage: .unavailable, source: source)
        }
        if lower.contains("restricted") {
            return StoryMetric(id: id, label: label, displayValue: "Restricted", coverage: .restricted, source: source)
        }
        if lower == "loading…" || lower == "loading..." || lower == "loading" {
            return StoryMetric(id: id, label: label, displayValue: "Unavailable", coverage: .unavailable, source: source)
        }
        guard let display = BusinessStorySanitizer.publicText(trimmed) else {
            return missing(id, label, source)
        }
        return StoryMetric(id: id, label: label, displayValue: display, coverage: .recorded, source: source)
    }

    private static func money(
        id: String,
        label: String,
        raw: String?,
        availability: String?,
        currency: String,
        source: String
    ) -> StoryMetric {
        let avail = (availability ?? "").lowercased()
        if avail == "forbidden" || avail == "restricted" {
            return StoryMetric(id: id, label: label, displayValue: "Restricted", coverage: .restricted, source: source)
        }
        if let raw, !raw.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            let formatted = TradingCapabilityResolver.formatMoney(raw, currencyCode: currency)
            if formatted == "Not recorded" {
                return missing(id, label, source)
            }
            return StoryMetric(id: id, label: label, displayValue: formatted, coverage: .recorded, source: source)
        }
        if avail == "zero" {
            return StoryMetric(id: id, label: label, displayValue: TradingCapabilityResolver.formatMoney("0", currencyCode: currency), coverage: .recorded, source: source)
        }
        if avail == "unavailable" {
            return StoryMetric(id: id, label: label, displayValue: "Unavailable", coverage: .unavailable, source: source)
        }
        return missing(id, label, source)
    }

    private static func qty(_ id: String, _ label: String, _ raw: String?, availability: String?, source: String) -> StoryMetric {
        if let raw, !raw.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            return StoryMetric(id: id, label: label, displayValue: raw, coverage: .recorded, source: source)
        }
        if (availability ?? "").lowercased() == "zero" {
            return StoryMetric(id: id, label: label, displayValue: "0", coverage: .recorded, source: source)
        }
        return missing(id, label, source)
    }

    private static func optionalCount(_ id: String, _ label: String, _ count: Int?, source: String) -> StoryMetric {
        guard let count else { return missing(id, label, source) }
        return StoryMetric(id: id, label: label, displayValue: "\(count)", coverage: .recorded, source: source)
    }

    private static func optionalPercent(_ id: String, _ label: String, _ value: Int?, source: String) -> StoryMetric {
        guard let value else { return missing(id, label, source) }
        return StoryMetric(id: id, label: label, displayValue: "\(value)%", coverage: .recorded, source: source)
    }

    private static func listCount(_ id: String, _ label: String, _ count: Int, ready: Bool, source: String) -> StoryMetric {
        if !ready {
            return StoryMetric(id: id, label: label, displayValue: "Unavailable", coverage: .unavailable, source: source)
        }
        return StoryMetric(id: id, label: label, displayValue: "\(count)", coverage: .recorded, source: source)
    }
}

enum BusinessStoryIdentity {
    private static var sequence = 0

    static func nextPreviewID(kind: BusinessStoryKind, period: TradingReportingPeriod) -> String {
        sequence += 1
        return "preview-\(kind.rawValue)-\(period.rawValue)-\(sequence)"
    }
}

enum BusinessStorySanitizer {
    static func discardIdentity(_ userId: String) {
        _ = userId.isEmpty
    }

    static func publicText(_ raw: String?) -> String? {
        guard let raw else { return nil }
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return nil }
        let cleaned = sanitize(trimmed).trimmingCharacters(in: .whitespacesAndNewlines)
        return cleaned.isEmpty ? nil : cleaned
    }

    static func sanitize(_ raw: String) -> String {
        var value = raw
        let patterns = [
            #"(?i)\bbearer\s+[A-Za-z0-9._\-]{8,}"#,
            #"\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b"#,
            #"\b[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\b"#,
            #"(?i)\b(token|access_token|refresh_token|api_key|apikey|secret|authorization)\s*[:=]\s*\S+"#,
            #"\b[A-Za-z0-9_-]{24,}\b"#,
        ]
        for pattern in patterns {
            value = value.replacingOccurrences(of: pattern, with: "", options: .regularExpression)
        }
        return value
            .components(separatedBy: "\n")
            .map { line in
                line.replacingOccurrences(of: #"[ \t]{2,}"#, with: " ", options: .regularExpression)
                    .trimmingCharacters(in: .whitespaces)
            }
            .joined(separator: "\n")
    }
}

enum BusinessStoryShare {
    static func text(for document: BusinessStoryDocument, redacting identity: String = "") -> String {
        var lines: [String] = [
            document.momentName,
            document.kind.chapterTitle,
            document.period.label,
            "Live preview. Not a saved snapshot.",
        ]
        for page in document.pages {
            lines.append("")
            lines.append("\(page.index + 1). \(page.title)")
            lines.append(page.narrative)
            for metric in page.metrics where metric.coverage == .recorded {
                lines.append("\(metric.label): \(metric.displayValue)")
            }
        }
        var cleaned = BusinessStorySanitizer.sanitize(lines.joined(separator: "\n"))
        let secret = identity.trimmingCharacters(in: .whitespacesAndNewlines)
        if secret.count >= 6 {
            cleaned = cleaned.replacingOccurrences(of: secret, with: "")
        }
        return cleaned
    }
}
