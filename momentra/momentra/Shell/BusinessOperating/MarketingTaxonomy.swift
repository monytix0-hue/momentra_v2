import Foundation

/// Marketing Campaigns v6 lifecycle + channel-family catalog (mirrors backend `marketing-taxonomy.ts`).
enum MarketingTaxonomy {
    static let lifecycleStages = ["Plan", "Create", "Prepare", "Execute", "Measure", "Optimize", "Review"]

    static let activityScopes = ["Campaign", "Channel"]

    static let channelFamilies = [
        "Social Media",
        "Search Marketing",
        "Digital Advertising",
        "Website & Landing Pages",
        "Direct Communication",
        "Influencers & Partnerships",
        "Print Media",
        "Outdoor Advertising",
        "Broadcast Media",
        "Events & Activations",
        "Public Relations",
        "Other / Custom",
    ]

    /// Operational action chips — independent of lifecycle stage (evidence / booking gates).
    static let operationalActions = [
        "Creative", "Publish", "Booking", "Event", "Outreach", "Research", "Reporting", "Other",
    ]

    static func stageCode(_ label: String) -> String {
        switch label.trimmingCharacters(in: .whitespacesAndNewlines).uppercased() {
        case "PLAN", "ATY-01": return "PLAN"
        case "CREATE", "ATY-02": return "CREATE"
        case "PREPARE", "ATY-03": return "PREPARE"
        case "EXECUTE", "ATY-04": return "EXECUTE"
        case "MEASURE", "ATY-05": return "MEASURE"
        case "OPTIMIZE", "ATY-06": return "OPTIMIZE"
        case "REVIEW", "ATY-07": return "REVIEW"
        default: return label.uppercased()
        }
    }

    static func scopeCode(_ label: String) -> String {
        let v = label.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        if v.hasPrefix("CHANNEL") { return "CHANNEL" }
        return "CAMPAIGN"
    }

    static func familyCode(_ label: String) -> String {
        switch label.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() {
        case "social media", "social", "ch-01": return "SOCIAL"
        case "search marketing", "search", "ch-02": return "SEARCH"
        case "digital advertising", "digital_ads", "ch-03": return "DIGITAL_ADS"
        case "website & landing pages", "website", "ch-04": return "WEBSITE"
        case "direct communication", "direct", "ch-05": return "DIRECT"
        case "influencers & partnerships", "influencers", "ch-06": return "INFLUENCERS"
        case "print media", "print", "ch-07": return "PRINT"
        case "outdoor advertising", "outdoor", "ch-08": return "OUTDOOR"
        case "broadcast media", "broadcast", "ch-09": return "BROADCAST"
        case "events & activations", "events", "ch-10": return "EVENTS"
        case "public relations", "pr", "ch-11": return "PR"
        default: return "OTHER"
        }
    }

    static func familyLabel(_ code: String) -> String {
        switch code.uppercased() {
        case "SOCIAL": return "Social Media"
        case "SEARCH": return "Search Marketing"
        case "DIGITAL_ADS": return "Digital Advertising"
        case "WEBSITE": return "Website & Landing Pages"
        case "DIRECT": return "Direct Communication"
        case "INFLUENCERS": return "Influencers & Partnerships"
        case "PRINT": return "Print Media"
        case "OUTDOOR": return "Outdoor Advertising"
        case "BROADCAST": return "Broadcast Media"
        case "EVENTS": return "Events & Activations"
        case "PR": return "Public Relations"
        default: return "Other / Custom"
        }
    }

    static func stageLabel(_ code: String) -> String {
        let c = stageCode(code)
        return lifecycleStages.first { stageCode($0) == c } ?? code
    }

    /// Suggested name + operational action for stage × scope × family.
    static func suggestion(stage: String, scope: String, family: String?) -> (name: String, action: String) {
        let s = stageCode(stage)
        if scopeCode(scope) == "CAMPAIGN" {
            switch s {
            case "PLAN": return ("Define objective, audience, message and targets", "Research")
            case "CREATE": return ("Master creative concept", "Creative")
            case "PREPARE": return ("Assign owners and confirm resources", "Booking")
            case "EXECUTE": return ("Coordinate cross-channel launch", "Publish")
            case "MEASURE": return ("Consolidate compatible results", "Reporting")
            case "OPTIMIZE": return ("Review strategy and propose revisions", "Other")
            case "REVIEW": return ("Final report and lessons", "Reporting")
            default: return ("Custom work", "Other")
            }
        }
        let f = familyCode(family ?? "OTHER")
        let matrix: [String: [String: (String, String)]] = [
            "SOCIAL": [
                "PLAN": ("Audience strategy", "Research"),
                "CREATE": ("Posts/reels", "Creative"),
                "PREPARE": ("Schedule or configure ads", "Booking"),
                "EXECUTE": ("Publish or run ads", "Publish"),
                "MEASURE": ("Track engagement/leads", "Reporting"),
                "OPTIMIZE": ("Refine content/targeting", "Other"),
                "REVIEW": ("Review social results", "Reporting"),
            ],
            "SEARCH": [
                "PLAN": ("Keyword strategy", "Research"),
                "CREATE": ("Search copy/content", "Creative"),
                "PREPARE": ("Configure tracking or SEO", "Booking"),
                "EXECUTE": ("Launch ads/publish SEO pages", "Publish"),
                "MEASURE": ("Track conversions/traffic", "Reporting"),
                "OPTIMIZE": ("Refine bids/content", "Other"),
                "REVIEW": ("Review search results", "Reporting"),
            ],
            "DIGITAL_ADS": [
                "PLAN": ("Media strategy", "Research"),
                "CREATE": ("Ad assets/video", "Creative"),
                "PREPARE": ("Configure placements", "Booking"),
                "EXECUTE": ("Launch digital ads", "Publish"),
                "MEASURE": ("Track impressions/clicks", "Reporting"),
                "OPTIMIZE": ("Refine placements", "Other"),
                "REVIEW": ("Review ad performance", "Reporting"),
            ],
            "WEBSITE": [
                "PLAN": ("Conversion journey", "Research"),
                "CREATE": ("Page content", "Creative"),
                "PREPARE": ("Configure forms/tracking", "Booking"),
                "EXECUTE": ("Publish page", "Publish"),
                "MEASURE": ("Track visits/conversions", "Reporting"),
                "OPTIMIZE": ("Improve conversion", "Other"),
                "REVIEW": ("Review website results", "Reporting"),
            ],
            "DIRECT": [
                "PLAN": ("Audience segments", "Research"),
                "CREATE": ("Message/script", "Creative"),
                "PREPARE": ("Prepare eligible contact list", "Booking"),
                "EXECUTE": ("Send messages/contact", "Outreach"),
                "MEASURE": ("Track responses", "Reporting"),
                "OPTIMIZE": ("Refine message", "Other"),
                "REVIEW": ("Review outreach", "Reporting"),
            ],
            "INFLUENCERS": [
                "PLAN": ("Partner selection", "Research"),
                "CREATE": ("Collaboration brief", "Creative"),
                "PREPARE": ("Agree deliverables", "Booking"),
                "EXECUTE": ("Launch collaboration", "Publish"),
                "MEASURE": ("Track attributed results", "Reporting"),
                "OPTIMIZE": ("Refine partnership", "Other"),
                "REVIEW": ("Review partner outcomes", "Reporting"),
            ],
            "PRINT": [
                "PLAN": ("Publication strategy", "Research"),
                "CREATE": ("Artwork", "Creative"),
                "PREPARE": ("Book placement", "Booking"),
                "EXECUTE": ("Publish/distribute", "Publish"),
                "MEASURE": ("Track enquiries", "Reporting"),
                "OPTIMIZE": ("Revise placement/message", "Other"),
                "REVIEW": ("Review print results", "Reporting"),
            ],
            "OUTDOOR": [
                "PLAN": ("Location strategy", "Research"),
                "CREATE": ("Billboard creative", "Creative"),
                "PREPARE": ("Book/install readiness", "Booking"),
                "EXECUTE": ("Display campaign", "Publish"),
                "MEASURE": ("Record measured response", "Reporting"),
                "OPTIMIZE": ("Refine location/message", "Other"),
                "REVIEW": ("Review outdoor results", "Reporting"),
            ],
            "BROADCAST": [
                "PLAN": ("Audience strategy", "Research"),
                "CREATE": ("Commercial/audio", "Creative"),
                "PREPARE": ("Book airtime", "Booking"),
                "EXECUTE": ("Broadcast", "Publish"),
                "MEASURE": ("Track measured response", "Reporting"),
                "OPTIMIZE": ("Adjust frequency", "Other"),
                "REVIEW": ("Review broadcast results", "Reporting"),
            ],
            "EVENTS": [
                "PLAN": ("Event objective", "Research"),
                "CREATE": ("Event materials", "Creative"),
                "PREPARE": ("Arrange resources", "Booking"),
                "EXECUTE": ("Conduct activation", "Event"),
                "MEASURE": ("Track attendance/orders", "Reporting"),
                "OPTIMIZE": ("Improve format/follow-up", "Other"),
                "REVIEW": ("Review event results", "Reporting"),
            ],
            "PR": [
                "PLAN": ("Communication strategy", "Research"),
                "CREATE": ("Press release", "Creative"),
                "PREPARE": ("Coordinate media", "Booking"),
                "EXECUTE": ("Release/interview", "Publish"),
                "MEASURE": ("Track coverage", "Reporting"),
                "OPTIMIZE": ("Refine messaging", "Other"),
                "REVIEW": ("Review PR results", "Reporting"),
            ],
            "OTHER": [
                "PLAN": ("Custom plan", "Research"),
                "CREATE": ("Custom assets", "Creative"),
                "PREPARE": ("Custom preparation", "Booking"),
                "EXECUTE": ("Custom execution", "Other"),
                "MEASURE": ("Custom measurement", "Reporting"),
                "OPTIMIZE": ("Custom improvement", "Other"),
                "REVIEW": ("Custom review", "Reporting"),
            ],
        ]
        if let hit = matrix[f]?[s] { return hit }
        return ("Custom work", "Other")
    }

    static func suggestionNames(stage: String, scope: String, family: String?) -> [String] {
        let primary = suggestion(stage: stage, scope: scope, family: family).name
        return [primary, "Custom"]
    }
}
