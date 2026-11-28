import Foundation

/// One company member shown on the Client Campaign setup People card (Figma 5:33148).
/// Built only from `GET /v1/companies/:id/members` — never sample data.
struct BusinessSetupTeamMember: Equatable, Identifiable {
    let id: String
    let name: String
    let membershipType: String
    let status: String
    let isSelf: Bool

    var isOwner: Bool { membershipType.uppercased() == "OWNER" }
    var isPending: Bool { status.uppercased() == "INVITED" }
    var isActive: Bool { status.uppercased() == "ACTIVE" }
    var roleLabel: String { BusinessSetupClientCampaign.roleLabel(membershipType) }
    var initials: String { BusinessSetupClientCampaign.initials(name) }
}

/// Pure, unit-tested rules for the Client Campaign setup extras (badges, mode card,
/// owner/team cards, review cards). Every string is derived from real setup values or
/// company members; when the data is missing the caller hides the element.
enum BusinessSetupClientCampaign {
    static let typeCode = "CLIENT_CAMPAIGN"
    static let typeLabel = "Client Campaign"

    static func applies(_ code: String) -> Bool { code.uppercased() == typeCode }

    static let paymentTermsOptions = ["Due on receipt", "Net 7", "Net 15", "Net 30", "Net 45", "Net 60"]
    static let taxRateOptions = ["GST 18%", "GST 12%", "GST 5%", "GST 0%", "Exempt"]

    /// Keys rendered as a dropdown (picker) rather than chips.
    static let dropdownKeys: Set<String> = ["currency", "paymentTerms", "taxRate"]

    // MARK: Field badges

    /// Trailing badge for a filled field. `v2` (budget revision) has no setup-time source and is never shown.
    static func badge(forKey key: String, value: String) -> String? {
        guard !trim(value).isEmpty else { return nil }
        switch key {
        case "clientName": return "Client only"
        case "clientFee": return "Invoiced"
        case "monthlyTarget": return "Primary"
        default: return nil
        }
    }

    /// "3 selected." under the channel chips; nil when nothing is selected.
    static func selectedCountText(_ pipe: String) -> String? {
        let count = splitPipe(pipe).count
        return count > 0 ? "\(count) selected." : nil
    }

    // MARK: Mode card / tiles

    static func modeTilesTitle(selectedLabel: String) -> String {
        "Business Moment · \(selectedLabel) (fixed at creation)"
    }

    /// Mode card subtitle: "Agency for Client", or whichever side is filled; nil when both are empty.
    static func modeSubtitle(values: [String: String]) -> String? {
        let company = trim(values["companyName"])
        let client = trim(values["clientName"])
        switch (company.isEmpty, client.isEmpty) {
        case (false, false): return "\(company) for \(client)"
        case (false, true): return company
        case (true, false): return "For \(client)"
        default: return nil
        }
    }

    static func modeInitials(values: [String: String], fallbackTitle: String) -> String {
        let source = [values["companyName"], values["campaignName"], fallbackTitle]
            .map(trim)
            .first { !$0.isEmpty } ?? ""
        return initials(source)
    }

    // MARK: People

    static func members(from payload: [APIClient.CompanyMemberPayload]) -> [BusinessSetupTeamMember] {
        payload
            .filter { ["ACTIVE", "INVITED"].contains($0.status.uppercased()) }
            .map {
                BusinessSetupTeamMember(
                    id: $0.membershipId,
                    name: trim($0.displayName),
                    membershipType: $0.membershipType,
                    status: $0.status,
                    isSelf: $0.isSelf ?? false
                )
            }
    }

    static func me(_ members: [BusinessSetupTeamMember]) -> BusinessSetupTeamMember? {
        members.first { $0.isSelf }
    }

    static func others(_ members: [BusinessSetupTeamMember]) -> [BusinessSetupTeamMember] {
        members.filter { !$0.isSelf }
    }

    static func pendingCount(_ members: [BusinessSetupTeamMember]) -> Int {
        others(members).filter(\.isPending).count
    }

    static func teamTitle(companyName: String) -> String {
        let name = trim(companyName)
        return name.isEmpty ? "Team" : "Team on \(name)"
    }

    static func memberSubtitle(_ member: BusinessSetupTeamMember) -> String {
        member.isPending ? "Invite sent · \(member.roleLabel)" : "Added · \(member.roleLabel)"
    }

    /// "Kiran can open Brightline without a manager…" — only for the owner, with a real company name.
    static func noApprovalText(me: BusinessSetupTeamMember?, companyName: String) -> String? {
        guard let me, me.isOwner else { return nil }
        let company = trim(companyName)
        guard !company.isEmpty else { return nil }
        let first = me.name.split(separator: " ").first.map(String.init) ?? ""
        let subject = first.isEmpty ? "You" : first
        return "\(subject) can open \(company) without a manager. Invite is not approval and not payment."
    }

    static func roleLabel(_ membershipType: String) -> String {
        switch membershipType.uppercased() {
        case "OWNER": return "Owner"
        case "ADMIN": return "Admin"
        case "CONTRACTOR": return "Contractor"
        case "OBSERVER": return "Observer"
        default: return "Team Member"
        }
    }

    // MARK: Review

    /// "Client Campaign · INR · 01 Nov 2026 · Still open" — empty parts are skipped.
    static func momentLine(values: [String: String]) -> String {
        let currency = trim(values["currency"]).components(separatedBy: " · ").first ?? ""
        let start = trim(values["startDate"])
        let end = trim(values["endDate"])
        var parts = [typeLabel]
        if !currency.isEmpty { parts.append(currency) }
        if !start.isEmpty {
            parts.append(start)
            parts.append(end.isEmpty ? "Still open" : end)
        }
        return parts.joined(separator: " · ")
    }

    static func channelsLine(values: [String: String]) -> String? {
        let channels = splitPipe(values["channels"] ?? "")
        return channels.isEmpty ? nil : "Channels · \(channels.joined(separator: ", "))"
    }

    static let privacyLine =
        "This stays private to your business. Only the owner can change who has access. Nothing is counted until you start."

    /// Readiness lines that are actually true for the current values.
    static func readinessLines(values: [String: String]) -> [String] {
        var lines: [String] = []
        let basics = !trim(values["campaignName"]).isEmpty
            && !trim(values["currency"]).isEmpty
            && !splitPipe(values["channels"] ?? "").isEmpty
        if basics { lines.append("Name, currency and channels are set.") }
        if hasAmount(values["monthlyBudget"]) && hasAmount(values["monthlyTarget"]) {
            lines.append("Budget and target are filled in.")
        }
        return lines
    }

    static func isReadyToStart(values: [String: String]) -> Bool {
        readinessLines(values: values).count == 2 && !trim(values["clientName"]).isEmpty
    }

    // MARK: Helpers

    static func initials(_ raw: String) -> String {
        let words = raw.split(whereSeparator: { $0 == " " || $0 == "·" || $0 == "&" })
        let letters = words.prefix(2).compactMap(\.first).map { String($0).uppercased() }
        return letters.joined()
    }

    private static func splitPipe(_ pipe: String) -> [String] {
        pipe.split(separator: "|").map { trim(String($0)) }.filter { !$0.isEmpty }
    }

    private static func hasAmount(_ raw: String?) -> Bool {
        let plain = BusinessSetupAmountFormatting.plainAmount(raw ?? "")
        return (Double(plain) ?? 0) > 0
    }

    private static func trim(_ raw: String?) -> String {
        (raw ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
    }
}
