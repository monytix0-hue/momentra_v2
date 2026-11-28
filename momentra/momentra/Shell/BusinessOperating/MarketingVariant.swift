import SwiftUI

/// Marketing vertical variant — `CLIENT_CAMPAIGN` (agency, bills a client) vs
/// `OWN_BUSINESS_CAMPAIGN` (spend-led, no clients). Lockstep with APK `MarketingVariant.kt`.
enum MarketingVariant: String, Equatable, CaseIterable {
    case client
    case own

    static let clientSubtype = "CLIENT_CAMPAIGN"
    static let ownSubtype = "OWN_BUSINESS_CAMPAIGN"

    var isOwn: Bool { self == .own }

    static func forSubtype(_ subtype: String?) -> MarketingVariant? {
        switch (subtype ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased() {
        case clientSubtype: return .client
        case ownSubtype: return .own
        default: return nil
        }
    }
}

/// Per-variant Quick Add / masters / copy rules (APK `MarketingVariantRules`).
enum MarketingVariantRules {
    /// v5.1 AT-11 — client billing actions never exist on Own (server 403 `CLIENT_ONLY`).
    static let clientOnlyActions: Set<String> = ["INVOICE", "COLLECTION", "SALE", "REPRINT"]
    static let clientOnlyReason = "CLIENT_ONLY"
    static let ownClientOnlyMessage = "Own-business campaigns do not book invoices or collections."
    /// Own QA-03: vendor is required only for these vendor-billed categories.
    static let ownVendorExpenseCategories: Set<String> = ["Paid advertising", "Production", "Influencer", "Print", "Events"]

    static func modes(_ variant: MarketingVariant) -> [String] {
        switch variant {
        case .client: return MarketingClientModes.all
        case .own: return MarketingClientModes.all.filter { $0 != MarketingClientModes.invoice && $0 != MarketingClientModes.collection }
        }
    }

    /// True for INVOICE / COLLECTION / SALE / REPRINT and their aliases.
    static func isClientOnly(_ code: String?) -> Bool {
        let c = (code ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        if clientOnlyActions.contains(c) { return true }
        let mode = MarketingClientModes.forCode(c)
        return mode == MarketingClientModes.invoice || mode == MarketingClientModes.collection
    }

    /// Hub tile / pending code → capture mode for this variant (nil = not a capture here).
    static func captureMode(_ variant: MarketingVariant, _ code: String?) -> String? {
        if variant.isOwn && isClientOnly(code) { return nil }
        guard let mode = MarketingClientModes.forCode(code) else { return nil }
        return modes(variant).contains(mode) ? mode : nil
    }

    /// Utility sheets per variant — Own has Hold + Transfer only (no Reprint).
    static func utilities(_ variant: MarketingVariant) -> Set<String> {
        switch variant {
        case .client: return [MarketingClientUtilities.hold, MarketingClientUtilities.transfer, MarketingClientUtilities.reprint]
        case .own: return [MarketingClientUtilities.hold, MarketingClientUtilities.transfer]
        }
    }

    static func isUtility(_ variant: MarketingVariant, _ code: String?) -> Bool {
        utilities(variant).contains((code ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased())
    }

    /// Hub support tile / legacy masters label → masters tab label (nil = not a masters tile).
    static func masterTabForTile(_ variant: MarketingVariant, _ code: String?) -> String? {
        switch variant {
        case .client: return MarketingMasterCopy.tabForTile(code)
        case .own:
            switch (code ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased() {
            case "VENDORS_CREATORS", "PRINCIPALS", "CLIENTS_VENDORS": return MarketingMasterCopy.ownTabVendors
            case "VENDOR_RATES", "CATALOGUE", "SERVICES_RATE_CARD": return MarketingMasterCopy.ownTabRates
            case "CHANNELS_TEAMS", "CHANNELS": return MarketingMasterCopy.Tab.channelsTeams.rawValue
            case "INVITE_QR", "PEOPLE": return MarketingMasterCopy.Tab.invite.rawValue
            default: return nil
            }
        }
    }

    /// Own QA-03: Activity optional; Client keeps it mandatory.
    static func spendNeedsActivity(_ variant: MarketingVariant) -> Bool { !variant.isOwn }

    /// Own QA-03: Vendor required only for a vendor-billed category; Client always.
    static func spendNeedsVendor(_ variant: MarketingVariant, category: String?) -> Bool {
        switch variant {
        case .client: return true
        case .own: return ownVendorExpenseCategories.contains((category ?? "").trimmingCharacters(in: .whitespacesAndNewlines))
        }
    }

    static func title(_ variant: MarketingVariant, _ mode: String) -> String {
        variant.isOwn ? MarketingOwnQuickAddCopy.title(mode) : MarketingClientQuickAddCopy.title(mode)
    }

    static func why(_ variant: MarketingVariant, _ mode: String) -> String {
        variant.isOwn ? MarketingOwnQuickAddCopy.why(mode) : MarketingClientQuickAddCopy.why(mode)
    }

    static func accent(_ variant: MarketingVariant) -> Color {
        variant.isOwn ? BusinessTokens.Colors.marketingOwnAccent : BusinessTokens.Colors.marketingAccent
    }

    static func sheetTheme(_ variant: MarketingVariant) -> OperatingSheetTheme {
        variant.isOwn ? .marketingOwn : .marketingClient
    }
}

/// What a Marketing hub opens for a tapped code (APK `ClientHubTarget`).
enum MarketingHubTarget: Equatable {
    case capture(String)
    case utility(String)
    case masters(String)
    case unavailable(String)

    /// HOLD / TRANSFER (/ REPRINT on Client) open utility sheets; Own never resolves client-only codes.
    static func forCode(_ code: String, variant: MarketingVariant = .client) -> MarketingHubTarget {
        let c = code.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        if variant.isOwn && MarketingVariantRules.isClientOnly(c) { return .unavailable(c) }
        if MarketingVariantRules.isUtility(variant, c) { return .utility(c) }
        if let tab = MarketingVariantRules.masterTabForTile(variant, c) { return .masters(tab) }
        if let mode = MarketingVariantRules.captureMode(variant, c) { return .capture(mode) }
        return .unavailable(c)
    }
}

extension OperatingSheetTheme {
    /// Own Business magenta sheet chrome (MKT-OWN-QA / MASTER / SHEET).
    static let marketingOwn = OperatingSheetTheme(
        accent: BusinessTokens.Colors.marketingOwnAccent,
        accentSoft: BusinessTokens.Colors.marketingOwnAccentSoftLink,
        canvas: BusinessTokens.Colors.marketingOwnCanvas,
        surface: BusinessTokens.Colors.marketingOwnSurface,
        inset: BusinessTokens.Colors.marketingOwnInset,
        border: BusinessTokens.Colors.marketingOwnAccent.opacity(0.28),
        ink: .white,
        body: BusinessTokens.Colors.marketingOwnHint,
        warning: Color(hex: "#F59E0B"),
        negative: Color(hex: "#F87171")
    )

    /// Own Business Story — indigo `#6366F1` (MKTO-STORY `5:42383`–`5:43161`).
    static let marketingOwnStory = OperatingSheetTheme(
        accent: Color(hex: "#6366F1"),
        accentSoft: Color(hex: "#A5B4FC"),
        canvas: Color(hex: "#0B0B1E"),
        surface: Color(hex: "#0B0B1E"),
        inset: Color(hex: "#1E1B4B"),
        border: Color(hex: "#6366F1").opacity(0.35),
        ink: .white,
        body: Color(hex: "#C7D2FE"),
        warning: Color(hex: "#F59E0B"),
        negative: Color(hex: "#F87171")
    )
}
