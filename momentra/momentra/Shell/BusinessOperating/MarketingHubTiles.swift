import Foundation

/// Short titles / subtitles for marketing Quick Add tiles (V12 hub language).
enum MarketingHubTiles {
    static func title(code: String, fallback: String) -> String {
        switch code.trimmingCharacters(in: .whitespacesAndNewlines).uppercased() {
        case "ACTIVITY": return "Activity"
        case "PROGRESS": return "Progress"
        case "SPEND": return "Spend"
        case "PAYMENT": return "Payment"
        case "INVOICE": return "Invoice"
        case "COLLECTION": return "Collection"
        case "BUDGET", "TARGET", "REVISION", "BUDGET_REVISION": return "Budget"
        case "APPROVAL": return "Approval"
        case "UPDATE", "ISSUE": return "Update"
        case "RESULT": return "Result"
        case "HOLD": return "Hold"
        case "TRANSFER": return "Transfer"
        case "REPRINT": return "Reprint"
        case "SALE": return "Sale"
        case "CLIENTS_VENDORS", "VENDORS_CREATORS", "PRINCIPALS": return "Principals"
        case "SERVICES_RATE_CARD", "VENDOR_RATES", "CATALOGUE": return "Catalogue"
        case "CHANNELS_TEAMS": return "Channels"
        case "INVITE", "INVITE_QR": return "Invite"
        default:
            let raw = fallback.trimmingCharacters(in: .whitespacesAndNewlines)
            let prefixes = ["Add ", "Record ", "Request "]
            for prefix in prefixes where raw.lowercased().hasPrefix(prefix.lowercased()) {
                let stripped = String(raw.dropFirst(prefix.count)).trimmingCharacters(in: .whitespacesAndNewlines)
                if !stripped.isEmpty { return stripped }
            }
            if !raw.isEmpty { return raw }
            return code.isEmpty ? "Action" : code
        }
    }

    static func subtitle(code: String, explicit: String?, own: Bool) -> String {
        if let explicit, !explicit.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            return explicit
        }
        let ownSuffix = MarketingOwnQuickAddCopy.contextSuffix(code)
        let clientSuffix = MarketingClientQuickAddCopy.contextSuffix(code)
        return (own ? (ownSuffix ?? clientSuffix) : clientSuffix) ?? ""
    }

    static func sectionTitle(groupId: String, groupTitle: String, count: Int) -> String {
        switch groupId.trimmingCharacters(in: .whitespacesAndNewlines).uppercased() {
        case "CORE":
            return "Core actions · \(count)"
        case "SUPPORT", "MANAGEMENT", "SUPPORT_MANAGEMENT":
            return "Support & management · \(count)"
        default:
            let base = groupTitle.trimmingCharacters(in: .whitespacesAndNewlines)
            if base.isEmpty { return "Actions · \(count)" }
            return base.contains("·") ? base : "\(base) · \(count)"
        }
    }

    static func sectionTrailing(groupId: String) -> String {
        groupId.trimmingCharacters(in: .whitespacesAndNewlines).caseInsensitiveCompare("CORE") == .orderedSame
            ? "Tap to record" : "Role-gated"
    }
}
