import Foundation

enum MoneyFormat {
    static func number(_ raw: String?) -> Double {
        let cleaned = (raw ?? "").filter { $0.isNumber || $0 == "." || $0 == "-" }
        return Double(cleaned) ?? 0
    }

    static func grouped(_ amount: Double) -> String {
        let abs = Swift.abs(amount)
        let formatter = NumberFormatter()
        formatter.locale = Locale(identifier: "en_US")
        formatter.numberStyle = .decimal
        formatter.groupingSeparator = ","
        formatter.maximumFractionDigits = abs.truncatingRemainder(dividingBy: 1) == 0 ? 0 : 2
        formatter.minimumFractionDigits = 0
        let body = formatter.string(from: NSNumber(value: abs)) ?? "0"
        return amount < 0 ? "-\(body)" : body
    }

    static func grouped(_ raw: String?) -> String {
        if raw == nil || raw == "" { return "—" }
        if raw == "—" || raw == "Hidden" || raw == "••••" { return raw! }
        return grouped(number(raw))
    }
}
