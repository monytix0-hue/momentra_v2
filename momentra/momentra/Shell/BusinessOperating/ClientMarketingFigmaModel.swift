import Foundation

/**
 Figma "Zone — client campaign" view models (MKT-PULSE/MOMENTS/LIFE/MEMORY-v12 · Brightline,
 nodes 5:29386 / 5:29681 / 5:29935 / 5:30195).
 Pure builders over GET /operating — every value comes from the projection; anything the
 server did not send is left out (never a sample or zero placeholder).
 Keep in lockstep with `ClientMarketingFigmaModel.kt` on Android.
 */
enum ClientMktTone: Equatable {
    case text, muted, accent, violet, green, amber, red, rose
}

struct ClientMktStat: Equatable {
    let label: String
    let value: String
    var tone: ClientMktTone = .text
    var labelTone: ClientMktTone = .muted
}

struct ClientMktRow: Equatable {
    let title: String
    var subtitle: String? = nil
    var trailing: String? = nil
    var trailingTone: ClientMktTone = .text
    var chip: String? = nil
    var tone: ClientMktTone = .accent
    /// Operating event id for Pulse Activity Edit (MKT-08).
    var activityId: String? = nil
}

struct ClientMktRing: Equatable {
    let fraction: Double
    let percent: String
    let line: String
    var pace: String? = nil
    var paceTone: ClientMktTone = .amber
}

enum ClientMktCardStyle: Equatable { case pulse, board }

struct ClientMktCard: Equatable, Identifiable {
    let id: String
    let code: String?
    let title: String
    var badge: String? = nil
    var stats: [ClientMktStat] = []
    var ring: ClientMktRing? = nil
    var rows: [ClientMktRow] = []
    /// Target & Budget uses hairline list rows instead of accent-bar rows.
    var flatRows: Bool = false
    var why: String? = nil
    var viewAllWidget: String? = nil
    var style: ClientMktCardStyle = .pulse

    var isEmpty: Bool { stats.isEmpty && ring == nil && rows.isEmpty }
}

struct ClientMktChip: Equatable {
    let label: String
    var selected: Bool = false
    var dot: Bool = false
}

struct ClientMktSummary: Equatable {
    let label: String
    let title: String
    var chips: [ClientMktChip] = []
    var kpis: [ClientMktStat] = []
}

enum ClientMarketingFigmaModel {
    static let rowLimit = 3

    // MARK: Formatting

    static func isoDay(_ date: Date = Date()) -> String {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = .current
        f.dateFormat = "yyyy-MM-dd"
        return f.string(from: date)
    }

    private static func parseDay(_ raw: String?) -> Date? {
        guard let raw, raw.count >= 10 else { return nil }
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = TimeZone(identifier: "UTC")
        f.dateFormat = "yyyy-MM-dd"
        return f.date(from: String(raw.prefix(10)))
    }

    private static func format(_ raw: String?, _ pattern: String) -> String? {
        guard let d = parseDay(raw) else { return nil }
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US")
        f.timeZone = TimeZone(identifier: "UTC")
        f.dateFormat = pattern
        return f.string(from: d)
    }

    static func dayMonth(_ raw: String?) -> String? { format(raw, "d MMM") }
    static func monthYear(_ raw: String?) -> String? { format(raw, "MMM yyyy") }
    static func longDay(_ raw: String?) -> String? { format(raw, "d MMM yyyy") }

    static func clean(_ raw: String?) -> String? {
        let v = raw?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        if v.isEmpty { return nil }
        let lower = v.lowercased()
        if lower == "not recorded" || lower == "hidden" || lower == "—" || lower == "n/a" { return nil }
        return v
    }

    static func number(_ raw: String?) -> Double? {
        guard let v = clean(raw) else { return nil }
        return OperatingV12Money.parse(v)
    }

    /// `₹1.8L` style (Figma stat chips). Nil when the server sent nothing.
    static func money(_ raw: String?, currency: String?) -> String? {
        guard let amount = number(raw) else { return nil }
        return OperatingV12Money.compact(amount, currency: currency)
    }

    static func plain(_ raw: String?) -> String? {
        guard let amount = number(raw) else { return nil }
        return OperatingV12Money.indianGroupedNumber(abs(amount)).withSign(amount < 0)
    }

    static func titled(_ raw: String?) -> String? {
        guard let v = clean(raw) else { return nil }
        let words = v.replacingOccurrences(of: "_", with: " ").lowercased().split(separator: " ")
        guard let first = words.first else { return nil }
        return ([first.prefix(1).uppercased() + first.dropFirst()] + words.dropFirst().map(String.init)).joined(separator: " ")
    }

    static func percent(_ fraction: Double, decimals: Int = 0) -> String {
        let value = fraction * 100
        if decimals == 0 { return "\(Int(value.rounded()))%" }
        let scale = pow(10.0, Double(decimals))
        let rounded = (value * scale).rounded() / scale
        let text = String(format: "%.\(decimals)f", rounded)
        return (text.hasSuffix(".0") ? String(text.dropLast(2)) : text) + "%"
    }

    static func join(_ parts: [String?]) -> String? {
        let text = parts.compactMap { clean($0) }.joined(separator: " · ")
        return text.isEmpty ? nil : text
    }

    // MARK: Header pieces

    static func momentName(_ p: OperatingProjectionPayload?, momentTitle: String?) -> String {
        clean(momentTitle) ?? clean(p?.title) ?? clean(p?.partyName) ?? "Client Campaign"
    }

    static func campaignName(_ p: OperatingProjectionPayload?, momentTitle: String?) -> String? {
        guard let campaign = clean(p?.title) else { return nil }
        return campaign == clean(momentTitle) ? nil : campaign
    }

    static func periodChip(_ p: OperatingProjectionPayload?) -> String? {
        let start = monthYear(p?.startDate)
        let end = monthYear(p?.endDate)
        let period: String? = {
            guard let start else { return end }
            guard let end, end != start else { return start }
            return "\(start) – \(end)"
        }()
        return join([period, p?.currency])
    }

    static func contextChips(_ p: OperatingProjectionPayload?, momentTitle: String?) -> [ClientMktChip] {
        var chips = [ClientMktChip(label: "Client Campaign", selected: true)]
        if let campaign = campaignName(p, momentTitle: momentTitle) { chips.append(.init(label: campaign)) }
        if let period = periodChip(p) { chips.append(.init(label: period)) }
        return chips
    }

    static func targetMetricLabel(_ p: OperatingProjectionPayload?) -> String {
        titled(p?.target?.metric) ?? "Target"
    }

    /// Target fraction only when a positive target is configured.
    static func targetFraction(_ p: OperatingProjectionPayload?) -> Double? {
        guard let t = p?.target, t.configured == true,
              let value = number(t.value), value > 0,
              let progress = number(t.progress) else { return nil }
        return progress / value
    }

    static func budgetUse(_ p: OperatingProjectionPayload?) -> Double? {
        guard let b = p?.budget, b.configured == true,
              let amount = number(b.amount), amount > 0,
              let spent = number(b.spent) else { return nil }
        return spent / amount
    }

    static func targetPair(_ p: OperatingProjectionPayload?, separator: String = "/") -> String? {
        guard let t = p?.target, t.configured == true,
              let value = plain(t.value), let progress = plain(t.progress) else { return nil }
        return "\(progress)\(separator)\(value)"
    }

    static func heroStats(_ p: OperatingProjectionPayload?) -> String? {
        guard let p else { return nil }
        var parts: [String] = []
        if let pair = targetPair(p, separator: " / ") { parts.append("\(targetMetricLabel(p)) \(pair)") }
        if let use = budgetUse(p) { parts.append("Budget use \(percent(use, decimals: 1))") }
        if p.financeVisible == true, let ar = number(p.finance?.outstanding), ar > 0 {
            parts.append("AR \(OperatingV12Money.compact(ar, currency: p.currency)) open")
        }
        return parts.isEmpty ? nil : parts.joined(separator: " · ")
    }

    static func heroLabel(_ p: OperatingProjectionPayload?, momentTitle: String?) -> String {
        let name = clean(p?.title) ?? momentName(p, momentTitle: momentTitle)
        return "\(name.uppercased()) · CLIENT CAMPAIGN"
    }

    // MARK: Quick Adds hub (MKT-HUB-v5 · 5:31464)

    /// Server tile label is the Figma copy ("Clients & vendors", "Issue"); fall back to the shared short title.
    static func hubTileTitle(code: String, label: String) -> String {
        clean(label) ?? MarketingHubTiles.title(code: code, fallback: label)
    }

    /// "Brightline · Skyline II · Client · Nov 2026 · INR"
    static func quickAddMeta(_ p: OperatingProjectionPayload?, momentTitle: String?) -> String? {
        guard p != nil || clean(momentTitle) != nil else { return nil }
        return join([momentName(p, momentTitle: momentTitle), campaignName(p, momentTitle: momentTitle), "Client", periodChip(p)])
    }

    static let quickAddWhy = [
        "• Spend ≠ payment · Invoice ≠ collection",
        "• Attributed sales ≠ ledger revenue",
        "• Empty ≠ zero · Approval ≠ disbursement",
        "• Client Invoice / Collection hidden in Own Business",
        "• Results are measured, never booked as income",
    ]

    // MARK: Pace (server `marketing.pacing`: "… · X% of time · Y% of target")

    static func pace(_ raw: String?) -> (String, ClientMktTone)? {
        guard let raw = clean(raw) else { return nil }
        let ns = raw as NSString
        guard let re = try? NSRegularExpression(pattern: #"(\d+)% of time · (\d+)% of target"#),
              let m = re.firstMatch(in: raw, range: NSRange(location: 0, length: ns.length)),
              let time = Int(ns.substring(with: m.range(at: 1))),
              let result = Int(ns.substring(with: m.range(at: 2))) else { return nil }
        return result >= time ? ("● On pace", .green) : ("● Behind pace", .amber)
    }

    // MARK: Pulse cards (AN-P01…AN-P05)

    private static let pulseOrder = ["ATTENTION", "TARGET_BUDGET", "PAYMENT_READINESS", "FINANCE", "ACTIVITY"]

    static let pulseWhy: [String: String] = [
        "ATTENTION": "Each alert links to the Quick Add that resolves it. Unmapped results stay unavailable — not counted as zero.",
        "TARGET_BUDGET": "Achievement = eligible actual ÷ effective target. Missing denominators stay \"Unavailable\", never 0% — empty ≠ zero.",
        "PAYMENT_READINESS": "Spend ≠ payment. Spend is recorded when incurred; a payment only settles an open payable and never creates new spend.",
        "FINANCE": "Invoice ≠ collection; attributed sales are never ROAS revenue. Finance needs owner, finance or approver role.",
        "ACTIVITY": "Progress is incremental or cumulative per activity — never double-counted across updates.",
    ]

    static func pulseCards(_ p: OperatingProjectionPayload?, today: String = isoDay()) -> [ClientMktCard] {
        guard let p else { return [] }
        let groups = p.pulseMetrics ?? []
        return pulseOrder.compactMap { code -> ClientMktCard? in
            guard let group = groups.first(where: { $0.code.uppercased() == code }) else { return nil }
            let card: ClientMktCard
            switch code {
            case "ATTENTION": card = attentionCard(p, group: group, today: today)
            case "TARGET_BUDGET": card = targetCard(p, group: group)
            case "PAYMENT_READINESS": card = paymentCard(p, group: group, today: today)
            case "FINANCE": card = financeCard(p, group: group)
            default: card = activityCard(p, group: group, today: today)
            }
            // Keep empty shells so Figma AN-P0x / board cards stay visible.
            return card
        }
    }

    private static func metric(_ group: OperatingPulseMetricGroupPayload, _ key: String) -> String? {
        clean(group.metrics?.first(where: { $0.key == key })?.value)
    }

    private static func pulseShell(_ group: OperatingPulseMetricGroupPayload, title: String) -> ClientMktCard {
        let code = group.code.uppercased()
        return ClientMktCard(
            id: "pulse-\(code)",
            code: ClientMarketingHub.pulseGroupDisplayCode(code: code, server: group.displayCode),
            title: title,
            why: clean(group.why) ?? pulseWhy[code],
            viewAllWidget: ClientMarketingViewAll.widgetForPulseGroup(code),
            style: .pulse
        )
    }

    private static func isOverdue(_ dueAt: String?, today: String) -> Bool {
        guard let due = dueAt, due.count >= 10 else { return false }
        return String(due.prefix(10)) < today
    }

    static func attentionCard(_ p: OperatingProjectionPayload, group: OperatingPulseMetricGroupPayload, today: String) -> ClientMktCard {
        var card = pulseShell(group, title: "Needs Attention")
        let items = p.attention ?? []
        if let open = metric(group, "open") { card.stats.append(.init(label: "Alerts", value: open, tone: .rose)) }
        if let overdue = metric(group, "overdue") {
            card.stats.append(.init(label: "Overdue", value: overdue, tone: .amber, labelTone: .red))
        }
        if items.contains(where: { ($0.severity ?? "").uppercased() == "HIGH" }) { card.badge = "Alert" }
        card.rows = items.prefix(rowLimit).map { item in
            let overdue = isOverdue(item.dueAt, today: today)
            let high = (item.severity ?? "").uppercased() == "HIGH"
            let amount = money(item.amount, currency: p.currency)
            return ClientMktRow(
                title: item.title,
                subtitle: join([item.counterpartyName, dayMonth(item.dueAt).map { "due \($0)" }]),
                trailing: overdue ? amount : nil,
                trailingTone: .red,
                chip: overdue ? "Overdue" : (high ? "Alert" : nil),
                tone: overdue ? .red : .accent
            )
        }
        return card
    }

    static func targetCard(_ p: OperatingProjectionPayload, group: OperatingPulseMetricGroupPayload) -> ClientMktCard {
        var card = pulseShell(group, title: "Target & Budget")
        let label = targetMetricLabel(p)
        if let fraction = targetFraction(p), let pair = targetPair(p, separator: " of ") {
            let pace = pace(p.marketing?.pacing)
            card.ring = ClientMktRing(
                fraction: fraction,
                percent: percent(fraction),
                line: "\(label) \(pair)",
                pace: pace?.0,
                paceTone: pace?.1 ?? .amber
            )
        }
        if let use = budgetUse(p) { card.stats.append(.init(label: "Budget use", value: percent(use, decimals: 1))) }
        if let pair = targetPair(p) { card.stats.append(.init(label: label, value: pair)) }
        if let t = p.target, t.configured == true, let progress = plain(t.progress), let value = plain(t.value) {
            card.rows.append(.init(title: label, subtitle: "Target \(value)", trailing: progress))
        }
        if let b = p.budget, b.configured == true, let amount = money(b.amount, currency: p.currency) {
            card.rows.append(.init(
                title: "Budget",
                subtitle: money(b.spent, currency: p.currency).map { "Spent \($0)" },
                trailing: amount
            ))
        }
        if p.financeVisible == true, let eligible = money(p.finance?.eligibleCost, currency: p.currency) {
            card.rows.append(.init(title: "Eligible spend", subtitle: "Incurred, not paid", trailing: eligible))
        }
        card.flatRows = true
        return card
    }

    static func paymentCard(_ p: OperatingProjectionPayload, group: OperatingPulseMetricGroupPayload, today: String) -> ClientMktCard {
        var card = pulseShell(group, title: "Payment Readiness")
        if p.financeVisible == true {
            if let ap = money(p.finance?.payable, currency: p.currency) {
                card.stats.append(.init(label: "Vendor dues (AP)", value: ap, tone: .red))
            }
            if let ar = money(p.finance?.outstanding, currency: p.currency) {
                card.stats.append(.init(label: "Client AR due", value: ar, tone: .amber))
            }
        }
        if card.stats.isEmpty {
            if let open = metric(group, "open") { card.stats.append(.init(label: "Open", value: open)) }
            if let overdue = metric(group, "overdue") { card.stats.append(.init(label: "Overdue", value: overdue, tone: .red)) }
        }
        card.rows = (p.paymentReadiness ?? []).prefix(rowLimit).map { row in
            let bucket = (row.dueBucket ?? "").uppercased()
            let chip: String = bucket == "OVERDUE" || isOverdue(row.dueAt, today: today)
                ? "Overdue" : (bucket == "DUE_SOON" ? "Due" : "Open")
            let tone: ClientMktTone = chip == "Overdue" ? .red : (chip == "Due" ? .amber : .accent)
            let verb = row.relevance.uppercased() == "RECEIVABLE" ? "To collect" : "To pay"
            let party = clean(row.counterpartyName)
            return ClientMktRow(
                title: party ?? row.title,
                subtitle: join([party == nil ? verb : row.title, dayMonth(row.dueAt).map { "due \($0)" }]),
                trailing: money(row.amount, currency: p.currency),
                trailingTone: chip == "Overdue" ? .red : .text,
                chip: chip,
                tone: tone
            )
        }
        return card
    }

    private static let financeTypes: Set<String> = ["INVOICE", "SALE", "COLLECTION", "SPEND", "PAYMENT", "VENDOR_COST"]

    static func financeCard(_ p: OperatingProjectionPayload, group: OperatingPulseMetricGroupPayload) -> ClientMktCard {
        var card = pulseShell(group, title: "Finance")
        guard p.financeVisible == true else { return card }
        if let v = money(p.finance?.sales, currency: p.currency) { card.stats.append(.init(label: "Invoiced", value: v)) }
        if let v = money(p.finance?.received, currency: p.currency) { card.stats.append(.init(label: "Collected", value: v, tone: .green)) }
        if let v = money(p.finance?.outstanding, currency: p.currency) { card.stats.append(.init(label: "AR", value: v, tone: .amber)) }
        card.rows = (p.activity ?? [])
            .filter { financeTypes.contains($0.eventType.uppercased()) }
            .prefix(rowLimit)
            .map { row in
                let type = row.eventType.uppercased()
                return ClientMktRow(
                    title: row.title,
                    subtitle: clean(row.subtitle) ?? join([titled(type), row.counterpartyName, dayMonth(row.occurredAt)]),
                    trailing: money(row.amount, currency: p.currency),
                    trailingTone: type == "COLLECTION" ? .green : .text,
                    chip: clean(row.badge),
                    tone: type == "COLLECTION" ? .green : (type == "SPEND" || type == "PAYMENT" || type == "VENDOR_COST" ? .amber : .accent)
                )
            }
        return card
    }

    static func activityCard(_ p: OperatingProjectionPayload, group: OperatingPulseMetricGroupPayload, today: String) -> ClientMktCard {
        var card = pulseShell(group, title: "Activity")
        let rows = p.activity ?? []
        if let records = metric(group, "records") { card.stats.append(.init(label: "Records", value: records)) }
        let todayCount = rows.filter { $0.occurredAt.prefix(10) == today }.count
        if !rows.isEmpty { card.stats.append(.init(label: "Events today", value: "\(todayCount)")) }
        // v6 stage readiness drill-down (Done / eligible / blocked — no KPI from stage).
        for stage in (p.marketing?.stageReadiness ?? []).prefix(4) {
            let label = stage.label ?? stage.stage ?? "Stage"
            let status = (stage.status ?? "NOT_PLANNED").replacingOccurrences(of: "_", with: " ").lowercased()
            if status == "not planned" { continue }
            let done = stage.done ?? 0
            let eligible = stage.eligible ?? 0
            card.stats.append(.init(label: label, value: "\(done)/\(eligible) · \(status)"))
        }
        card.rows = rows.prefix(rowLimit).map { row in
            let chip = clean(row.badge) ?? titled(row.status)
            let stage = row.lifecycleStage.map { MarketingTaxonomy.stageLabel($0) }
            let family = row.channelFamily.map { MarketingTaxonomy.familyLabel($0) }
            return ClientMktRow(
                title: row.title,
                subtitle: clean(row.subtitle) ?? join([stage, family, row.channelName ?? row.counterpartyName, dayMonth(row.occurredAt)]),
                chip: chip,
                tone: barTone(chip),
                activityId: row.eventType.uppercased() == "ACTIVITY" ? row.id : nil
            )
        }
        // Family roll-ups under activity (presentation only).
        for fam in (p.marketing?.familyRollups ?? []).prefix(3) {
            let label = fam.label ?? fam.family ?? "Family"
            let acts = fam.activities ?? 0
            card.rows.append(ClientMktRow(
                title: label,
                subtitle: "\(acts) activities",
                trailing: fam.spend,
                tone: .accent
            ))
        }
        return card
    }

    // MARK: Board cards (Moments / Life / Memory)

    static func barTone(_ chip: String?) -> ClientMktTone {
        switch (chip ?? "").lowercased() {
        case "overdue", "cancelled", "rejected", "at risk", "risk", "late": return .red
        case "unavailable", "part", "partial", "due", "on hold", "pending", "open": return .amber
        case "settled", "done", "delivered", "approved", "on track", "complete", "completed": return .green
        default: return .accent
        }
    }

    /// Figma card order per tab → server section code. Life AN-L04 is "People Today" (`L5`).
    static func boardSlots(_ tab: OperatingHubTab) -> [(section: String, display: String, title: String)] {
        switch tab {
        case .moments:
            return [("M4", "AN-M04", "Open Commitments"), ("M1", "AN-M01", "Campaign / Business Moment"),
                    ("M2", "AN-M02", "People"), ("M3", "AN-M03", "Channels & Network")]
        case .life:
            return [("L1", "AN-L01", "Current Campaign"), ("L2", "AN-L02", "Channel Activity"),
                    ("L3", "AN-L03", "Money Moving"), ("L5", "AN-L04", "People Today")]
        case .memory:
            return [("ME1", "AN-ME01", "Monthly Memory"), ("ME2", "AN-ME02", "Money Memory"),
                    ("ME3", "AN-ME03", "People & Activity"), ("ME4", "AN-ME04", "Patterns & Decisions")]
        default:
            return []
        }
    }

    static let boardWhy: [String: String] = [
        "M4": "Open payables and receivables are tracked separately — spend ≠ payment, invoice ≠ collection.",
        "M1": "One Marketing Business Moment holds setup, Quick Adds and analytics — mode is explicit and drives which tiles show.",
        "M2": "Approver cannot approve their own controlled action — roles gate every Quick Add.",
        "M3": "Channel metrics require declared unit, scope and attribution. Missing coverage = unavailable, not zero.",
        "L1": "Today shows live activity progress only — no forecasts mixed into actuals.",
        "L2": "Zero or missing denominator → unavailable, never 0%. ROAS is not profit.",
        "L3": "A payment links to an existing payable; it never creates new spend.",
        "L5": "Updates, issues and risks are distinct chips so risk never hides in notes.",
        "ME1": "Months with missing coverage stay unavailable — never averaged as zero.",
        "ME2": "Revisions are versioned with effective dates; memory never overwrites the prior plan.",
        "ME3": "Activity is attributed to the person who recorded it.",
        "ME4": "Approval ≠ disbursement. Attributed sales are observational and never booked as revenue.",
    ]

    static func sections(_ p: OperatingProjectionPayload?, tab: OperatingHubTab) -> [OperatingBoardSectionPayload] {
        switch tab {
        case .moments: return p?.boards?.moments ?? []
        case .life: return p?.boards?.life ?? []
        case .memory: return p?.boards?.memory ?? []
        default: return []
        }
    }

    static func boardCards(_ p: OperatingProjectionPayload?, tab: OperatingHubTab, today: String = isoDay()) -> [ClientMktCard] {
        guard let p else { return [] }
        let all = sections(p, tab: tab)
        return boardSlots(tab).compactMap { slot -> ClientMktCard? in
            guard let section = all.first(where: { $0.code.uppercased() == slot.section }) else { return nil }
            var card = ClientMktCard(
                id: "board-\(slot.section)",
                code: slot.display,
                title: slot.title,
                why: clean(section.why) ?? boardWhy[slot.section],
                viewAllWidget: ClientMarketingViewAll.widgetForSection(slot.section),
                style: .board
            )
            card.stats = boardStats(p, section: section, today: today)
            card.rows = (section.rows ?? []).prefix(rowLimit).map { boardRow($0, currency: p.currency) }
            // Keep empty shells so Figma AN-P0x / board cards stay visible.
            return card
        }
    }

    static func boardRow(_ row: OperatingActivityPayload, currency: String?) -> ClientMktRow {
        let chip = clean(row.badge)
        let type = row.eventType.uppercased()
        let subtitle = clean(row.subtitle)
            ?? join([row.counterpartyName ?? row.channelName, dayMonth(row.occurredAt)])
        let tone = chip != nil ? barTone(chip) : (type == "COLLECTION" ? .green : .accent)
        return ClientMktRow(
            title: row.title,
            subtitle: subtitle,
            trailing: money(row.amount, currency: currency),
            trailingTone: tone == .red ? .red : (type == "COLLECTION" ? .green : .text),
            chip: chip,
            tone: tone
        )
    }

    private static let vendorKinds: Set<String> = ["VENDOR", "SUPPLIER"]
    private static let clientKinds: Set<String> = ["CUSTOMER", "CLIENT", "BUYER", "PARTY"]

    static func boardStats(_ p: OperatingProjectionPayload, section: OperatingBoardSectionPayload, today: String) -> [ClientMktStat] {
        // Server tiles win when present (V099+ boards).
        if let server = section.metrics, !server.isEmpty {
            return server.compactMap { m in
                clean(m.value).map { _ in ClientMktStat(label: m.label.isEmpty ? m.key : m.label, value: OperatingV12Money.tile(m, currency: p.currency)) }
            }
        }
        let finance = p.financeVisible == true
        let rows = section.rows ?? []
        var out: [ClientMktStat] = []
        switch section.code.uppercased() {
        case "M4":
            if finance, let ap = money(p.finance?.payable, currency: p.currency) { out.append(.init(label: "AP", value: ap, tone: .amber)) }
            if finance, let ar = money(p.finance?.outstanding, currency: p.currency) { out.append(.init(label: "AR", value: ar, tone: .rose)) }
        case "M1":
            if let status = titled(p.marketing?.campaignStatus) { out.append(.init(label: "Status", value: status, tone: .green)) }
            if let day = campaignDay(p, today: today) { out.append(.init(label: "Day", value: day)) }
            out.append(.init(label: "Mode", value: "Client", tone: .accent))
        case "M2":
            if let team = p.participants?.count, team > 0 { out.append(.init(label: "Team", value: "\(team)")) }
        case "M3":
            if let channels = p.life?.channels.count, channels > 0 { out.append(.init(label: "Channels", value: "\(channels)")) }
            if let masters = p.masters {
                let vendors = masters.filter { vendorKinds.contains($0.kind.uppercased()) }.count
                let clients = masters.filter { clientKinds.contains($0.kind.uppercased()) }.count
                if vendors > 0 { out.append(.init(label: "Vendors", value: "\(vendors)")) }
                if clients > 0 { out.append(.init(label: "Client", value: "\(clients)")) }
            }
        case "L1":
            if let fraction = targetFraction(p) { out.append(.init(label: "Achv.", value: percent(fraction, decimals: 1), tone: .accent)) }
        case "L2":
            if let cpl = money(p.marketing?.cpl, currency: p.currency) { out.append(.init(label: "CPL", value: cpl)) }
            if let roas = clean(p.marketing?.roas) { out.append(.init(label: "ROAS", value: roas.hasSuffix("x") ? roas : "\(roas)x")) }
        case "L5":
            if !rows.isEmpty { out.append(.init(label: "Updates", value: "\(rows.count)")) }
        case "ME1":
            let months = rows.filter { $0.eventType.uppercased() == "MONTH" }.count
            if months > 0 { out.append(.init(label: "Months", value: "\(months)")) }
        case "ME2":
            if finance, let v = money(p.finance?.sales, currency: p.currency) { out.append(.init(label: "Invoiced", value: v)) }
            if finance, let v = money(p.finance?.received, currency: p.currency) { out.append(.init(label: "Collected", value: v, tone: .green)) }
            if finance, let v = money(p.finance?.cashPaid, currency: p.currency) { out.append(.init(label: "Paid", value: v)) }
        case "ME3":
            if !rows.isEmpty { out.append(.init(label: "Activities", value: "\(rows.count)")) }
        case "ME4":
            if !rows.isEmpty {
                out.append(.init(label: "Decisions", value: "\(rows.count)"))
                let approved = rows.filter { ($0.approvalStatus ?? "").uppercased() == "APPROVED" }.count
                out.append(.init(label: "Approved", value: "\(approved)", tone: .green))
            }
        default:
            break
        }
        return out
    }

    /// "18/30" — elapsed campaign day over total, only while the campaign window contains today.
    static func campaignDay(_ p: OperatingProjectionPayload, today: String) -> String? {
        guard let start = parseDay(p.startDate), let end = parseDay(p.endDate), let now = parseDay(today), end >= start else { return nil }
        let cal = Calendar(identifier: .gregorian)
        guard let total = cal.dateComponents([.day], from: start, to: end).day,
              let elapsed = cal.dateComponents([.day], from: start, to: now).day,
              elapsed >= 0, elapsed <= total else { return nil }
        return "\(elapsed + 1)/\(total + 1)"
    }

    // MARK: Summary cards (Active moment / Today / Memory · this campaign)

    static func summary(_ p: OperatingProjectionPayload?, tab: OperatingHubTab, momentTitle: String?, today: String = isoDay()) -> ClientMktSummary? {
        guard let p else { return nil }
        let name = momentName(p, momentTitle: momentTitle)
        let status = titled(p.marketing?.campaignStatus)
        let finance = p.financeVisible == true
        switch tab {
        case .moments:
            var s = ClientMktSummary(label: "ACTIVE MOMENT", title: name, chips: [.init(label: "Client Campaign")])
            if let status { s.chips.append(.init(label: status, dot: true)) }
            if let team = p.participants?.count, team > 0 { s.kpis.append(.init(label: "People · Team", value: "\(team)")) }
            if let channels = p.life?.channels.count, channels > 0 { s.kpis.append(.init(label: "Channels", value: "\(channels)")) }
            if finance, let ap = money(p.finance?.payable, currency: p.currency) { s.kpis.append(.init(label: "AP open", value: ap)) }
            return s
        case .life:
            // Figma Life strip: Open · Done · Money in motion.
            var s = ClientMktSummary(label: "TODAY", title: "\(name) · today")
            if let day = longDay(today) { s.chips.append(.init(label: "Today · \(day)")) }
            if let status { s.chips.append(.init(label: status, dot: true)) }
            let acts = p.activity ?? []
            let open = acts.filter {
                let st = ($0.status ?? $0.badge ?? "").uppercased()
                return st.isEmpty || st == "OPEN" || st == "IN_PROGRESS" || st == "PLANNED" || st == "BLOCKED"
            }.count
            let done = acts.filter {
                let st = ($0.status ?? $0.badge ?? "").uppercased()
                return st == "DONE" || st == "SETTLED" || st == "COMPLETE" || st == "COMPLETED"
            }.count
            s.kpis.append(.init(label: "Open", value: "\(open)"))
            s.kpis.append(.init(label: "Done", value: "\(done)"))
            if finance, let cost = money(p.finance?.eligibleCost ?? p.finance?.cashPaid, currency: p.currency) {
                s.kpis.append(.init(label: "Money in motion", value: cost))
            }
            return s
        case .memory:
            // Figma Memory strip: Leads (or target) · vs last period · Budget.
            var s = ClientMktSummary(label: "MEMORY · THIS CAMPAIGN", title: "\(name) · memory")
            if let chip = join([monthYear(p.startDate), campaignName(p, momentTitle: momentTitle)]) {
                s.chips.append(.init(label: chip))
            }
            if let pair = targetPair(p) { s.kpis.append(.init(label: targetMetricLabel(p), value: pair)) }
            if let pace = p.marketing?.pacing, !pace.isEmpty {
                s.kpis.append(.init(label: "vs last period", value: pace))
            } else if let achievement = p.marketing?.orderAchievement ?? p.marketing?.salesAchievement, !achievement.isEmpty {
                s.kpis.append(.init(label: "vs last period", value: achievement))
            }
            if let b = p.budget, b.configured == true, let amount = money(b.amount, currency: p.currency) {
                s.kpis.append(.init(label: "Budget", value: amount))
            }
            return s
        default:
            return nil
        }
    }

    static func tabTitle(_ tab: OperatingHubTab) -> String {
        switch tab {
        case .moments: return "Moments"
        case .life: return "Life"
        case .memory: return "Memory"
        default: return "Pulse"
        }
    }

    static func tabSubtitle(_ tab: OperatingHubTab, today: String = isoDay()) -> String? {
        switch tab {
        case .moments: return "Campaign & commitments"
        case .life: return longDay(today).map { "Today · \($0)" }
        case .memory: return "Memory & patterns"
        default: return nil
        }
    }
}

private extension String {
    func withSign(_ negative: Bool) -> String { negative ? "−" + self : self }
}
