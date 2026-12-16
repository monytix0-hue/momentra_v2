import Foundation

struct PersonalActivityRow: Identifiable {
    let id: String
    let activityCode: String
    let title: String
    let occurredAt: String
    let typeLabel: String
    var amountLabel: String? = nil
    var payload: [String: String] = [:]
}

enum ActivityDomainFilter: String, CaseIterable { case All, Money, Lifestyle, Relationships, Future }
enum ActivityDateFilter: String, CaseIterable { case Today, Yesterday, Week, Month, Year }
enum ActivityKindFilter: String, CaseIterable { case `Any`, Expenses, Experiences, Mood, Learning, Investments, Milestones }

enum PersonalActivityFilters {
    static let htmlDomains35: [String: [String]] = [
        "Money": ["Expense", "Income", "Transfer", "Save money", "Pay bill", "Refund", "Investment", "Adjust balance"],
        "Fitness": ["Workout"],
        "Recovery": ["Sleep", "Recovery", "Meditation"],
        "Time": ["Plan", "Important date"],
        "Growth": ["Learning", "Habit", "Challenge"],
        "People": ["Connection"],
        "Experiences": ["Experience", "Memory", "Reflection", "Milestone", "Mood"],
        "Future": ["Wishlist", "New goal"],
    ]

    static func typeOf(_ row: PersonalActivityRow) -> String {
        let code = row.activityCode.uppercased()
        let payloadType = row.typeLabel
        if !payloadType.isEmpty && payloadType != row.activityCode { return payloadType }
        if code.contains("EXPENSE") { return "Expense" }
        if code.contains("INCOME") { return "Income" }
        if code.contains("TRANSFER") { return "Transfer" }
        if code.contains("MOOD") { return "Mood" }
        if code.contains("WORKOUT") || code.contains("MOVEMENT") || code.contains("EXERCISE") { return "Workout" }
        if code.contains("SLEEP") { return "Sleep" }
        if code.contains("RECOVERY") { return "Recovery" }
        if code.contains("LEARNING") { return "Learning" }
        if code.contains("MILESTONE") { return "Milestone" }
        if code.contains("INVEST") { return "Investment" }
        if code.contains("RELATION") || code.contains("CONNECTION") { return "Connection" }
        if code.contains("LIFESTYLE") || code.contains("EXPERIENCE") { return "Experience" }
        if code.contains("FUTURE") || code.contains("WISH") || code.contains("GOAL") { return "New goal" }
        return row.typeLabel.isEmpty ? row.activityCode : row.typeLabel
    }

    static func parseDay(_ occurredAt: String) -> Date? {
        if occurredAt.count >= 10 {
            let f = DateFormatter()
            f.calendar = Calendar(identifier: .gregorian)
            f.locale = Locale(identifier: "en_US_POSIX")
            f.timeZone = TimeZone(secondsFromGMT: 0)
            f.dateFormat = "yyyy-MM-dd"
            if let d = f.date(from: String(occurredAt.prefix(10))) { return d }
        }
        return ISO8601DateFormatter().date(from: occurredAt)
    }

    static func matchesDate(_ row: PersonalActivityRow, date: ActivityDateFilter, today: Date = Date()) -> Bool {
        guard let day = parseDay(row.occurredAt) else { return date == .Year }
        let cal = Calendar.current
        let startToday = cal.startOfDay(for: today)
        let startDay = cal.startOfDay(for: day)
        switch date {
        case .Today: return startDay == startToday
        case .Yesterday: return startDay == cal.date(byAdding: .day, value: -1, to: startToday)
        case .Week:
            guard let from = cal.date(byAdding: .day, value: -6, to: startToday) else { return false }
            return startDay >= from && startDay <= startToday
        case .Month:
            return cal.component(.year, from: startDay) == cal.component(.year, from: startToday)
                && cal.component(.month, from: startDay) == cal.component(.month, from: startToday)
        case .Year:
            return cal.component(.year, from: startDay) == cal.component(.year, from: startToday)
        }
    }

    static func apply(
        _ rows: [PersonalActivityRow],
        search: String,
        typeSelect: String,
        domain: ActivityDomainFilter,
        date: ActivityDateFilter,
        kind: ActivityKindFilter
    ) -> [PersonalActivityRow] {
        rows.filter { row in
            let blob = "\(row.title) \(row.activityCode) \(row.typeLabel) \(row.occurredAt) \(row.amountLabel ?? "")".lowercased()
            if !search.isEmpty && !blob.contains(search.lowercased()) { return false }
            if typeSelect != "All" && !typeSelect.isEmpty {
                let t = typeOf(row)
                if t.caseInsensitiveCompare(typeSelect) != .orderedSame
                    && row.activityCode.caseInsensitiveCompare(typeSelect) != .orderedSame
                    && !row.title.localizedCaseInsensitiveContains(typeSelect) { return false }
            }
            if domain != .All {
                let t = typeOf(row)
                switch domain {
                case .All: break
                case .Money:
                    if !(htmlDomains35["Money"]!.contains { $0.caseInsensitiveCompare(t) == .orderedSame }
                         || row.activityCode.localizedCaseInsensitiveContains("EXPENSE")
                         || row.activityCode.localizedCaseInsensitiveContains("INCOME")) { return false }
                case .Lifestyle:
                    let life = htmlDomains35["Fitness"]! + htmlDomains35["Recovery"]! + htmlDomains35["Experiences"]!
                    if !(life.contains { $0.caseInsensitiveCompare(t) == .orderedSame }
                         || row.activityCode.localizedCaseInsensitiveContains("LIFESTYLE")
                         || row.activityCode.localizedCaseInsensitiveContains("RECOVERY")
                         || row.activityCode.localizedCaseInsensitiveContains("MOOD")) { return false }
                case .Relationships:
                    if !(t.caseInsensitiveCompare("Connection") == .orderedSame
                         || row.activityCode.localizedCaseInsensitiveContains("RELATION")) { return false }
                case .Future:
                    if !(htmlDomains35["Future"]!.contains { $0.caseInsensitiveCompare(t) == .orderedSame }
                         || t.caseInsensitiveCompare("Learning") == .orderedSame
                         || t.caseInsensitiveCompare("Challenge") == .orderedSame
                         || row.activityCode.localizedCaseInsensitiveContains("FUTURE")) { return false }
                }
            }
            if !matchesDate(row, date: date) { return false }
            if kind != .`Any` {
                let t = typeOf(row)
                switch kind {
                case .`Any`: break
                case .Expenses:
                    if !(t.caseInsensitiveCompare("Expense") == .orderedSame || t.caseInsensitiveCompare("Pay bill") == .orderedSame || row.activityCode.localizedCaseInsensitiveContains("EXPENSE")) { return false }
                case .Experiences:
                    if !(t.caseInsensitiveCompare("Experience") == .orderedSame || row.activityCode.localizedCaseInsensitiveContains("LIFESTYLE")) { return false }
                case .Mood:
                    if !(t.caseInsensitiveCompare("Mood") == .orderedSame || row.activityCode.localizedCaseInsensitiveContains("MOOD")) { return false }
                case .Learning:
                    if !(t.caseInsensitiveCompare("Learning") == .orderedSame || row.activityCode.localizedCaseInsensitiveContains("LEARNING")) { return false }
                case .Investments:
                    if !(t.caseInsensitiveCompare("Investment") == .orderedSame || row.activityCode.localizedCaseInsensitiveContains("INVEST")) { return false }
                case .Milestones:
                    if !(t.caseInsensitiveCompare("Milestone") == .orderedSame || row.activityCode.localizedCaseInsensitiveContains("MILESTONE")) { return false }
                }
            }
            return true
        }
    }

    static func groupingLabel(_ occurredAt: String) -> String {
        guard let day = parseDay(occurredAt) else { return "Earlier" }
        let cal = Calendar.current
        let delta = cal.dateComponents([.day], from: cal.startOfDay(for: day), to: cal.startOfDay(for: Date())).day ?? 99
        if delta == 0 { return "Today" }
        if delta == 1 { return "Yesterday" }
        let f = DateFormatter()
        f.dateFormat = "yyyy-MM-dd"
        return f.string(from: day)
    }
}
