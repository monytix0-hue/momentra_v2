import Foundation

enum PersonalLoadCopy {
    static func userFacingError(_ raw: String?) -> String? {
        let text = raw?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        guard !text.isEmpty else { return nil }
        let subject = String(text.split(separator: " ").first ?? "Personal").capitalized
        if text.localizedCaseInsensitiveContains("offline") {
            return "You're offline. \(subject) could not load."
        }
        return "\(subject) could not load."
    }

    static func friendlyHttpError(_ raw: String?) -> String? {
        let text = raw?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        guard !text.isEmpty else { return nil }
        let http = text.range(of: #"^\S+ HTTP \d+$"#, options: .regularExpression) != nil
        if http || text.hasSuffix(" offline") {
            return userFacingError(text)
        }
        return text
    }

    static func unavailableMoney(_ label: String?) -> String {
        let value = label?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        if value.isEmpty || value.caseInsensitiveCompare("Unavailable") == .orderedSame {
            return "—"
        }
        return value
    }
}
