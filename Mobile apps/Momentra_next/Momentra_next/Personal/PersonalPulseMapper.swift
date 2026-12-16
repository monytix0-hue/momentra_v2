import Foundation

enum PersonalPulseMapper {
    static func workoutMinutesToday(_ rows: [PersonalActivityRow], today: Date = Date()) -> Int {
        rows.filter { PersonalActivityFilters.matchesDate($0, date: .Today, today: today) }
            .filter { PersonalActivityFilters.typeOf($0).caseInsensitiveCompare("Workout") == .orderedSame }
            .compactMap(durationMinutes)
            .reduce(0, +)
    }

    static func sleepMinutesToday(_ rows: [PersonalActivityRow], today: Date = Date()) -> Int? {
        let sleep = rows.filter { PersonalActivityFilters.matchesDate($0, date: .Today, today: today) }
            .filter { PersonalActivityFilters.typeOf($0).caseInsensitiveCompare("Sleep") == .orderedSame }
        if sleep.isEmpty { return nil }
        let minutes = sleep.compactMap(durationMinutes)
        return minutes.isEmpty ? nil : minutes.reduce(0, +)
    }

    static func comingUp(_ rows: [PersonalActivityRow], today: Date = Date()) -> (String, String) {
        let cal = Calendar.current
        let start = cal.startOfDay(for: today)
        let upcoming = rows.compactMap { row -> (Date, String, String)? in
            let type = PersonalActivityFilters.typeOf(row)
            guard type == "Plan" || type == "Important date" else { return nil }
            guard let day = PersonalActivityFilters.parseDay(row.occurredAt) else { return nil }
            if cal.startOfDay(for: day) < start { return nil }
            let formatter = DateFormatter()
            formatter.dateFormat = "yyyy-MM-dd"
            return (day, row.title.isEmpty ? type : row.title, formatter.string(from: day))
        }.sorted { $0.0 < $1.0 }
        guard let first = upcoming.first else { return ("Make a little plan", "Nothing scheduled") }
        return (first.1, first.2)
    }

    static func todayActivity(_ rows: [PersonalActivityRow], today: Date = Date()) -> [String] {
        rows.filter { PersonalActivityFilters.matchesDate($0, date: .Today, today: today) }
            .map { "\(PersonalActivityFilters.typeOf($0)) · \($0.title)" }
    }

    static func durationMinutes(_ row: PersonalActivityRow) -> Int? {
        for key in ["durationMinutes", "duration", "minutes", "sleepMinutes", "workoutMinutes"] {
            if let raw = row.payload[key], let n = Double(raw.filter { $0.isNumber || $0 == "." }) {
                return Int(n)
            }
        }
        return nil
    }

    static func lifePeriodRows(_ rows: [PersonalActivityRow], period: String, today: Date = Date()) -> [PersonalActivityRow] {
        let filter: ActivityDateFilter
        switch period {
        case "Today": filter = .Today
        case "Week": filter = .Week
        case "Year": filter = .Year
        default: filter = .Month
        }
        return rows.filter { PersonalActivityFilters.matchesDate($0, date: filter, today: today) }
    }

    static func pluralCount(_ n: Int, singular: String, plural: String, empty: String) -> String {
        switch n {
        case 0: return empty
        case 1: return "1 \(singular)"
        default: return "\(n) \(plural)"
        }
    }

    static func durationLabel(_ minutes: Int?) -> String {
        guard let minutes else { return "No record" }
        return "\(minutes / 60)h \(minutes % 60)m"
    }
}
