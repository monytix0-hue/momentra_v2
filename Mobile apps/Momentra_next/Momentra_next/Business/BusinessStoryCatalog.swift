import Foundation

/// Which 8-page business story a Moment composes.
enum BusinessStoryKind: String, Equatable, CaseIterable, Identifiable {
    case trading
    case retail
    case manufacturing
    case client
    case own

    var id: String { rawValue }

    var chapterTitle: String {
        switch self {
        case .trading: return "Trading story"
        case .retail: return "Retail story"
        case .manufacturing: return "Manufacturing story"
        case .client: return "Client campaign story"
        case .own: return "Own campaign story"
        }
    }
}

enum BusinessStoryCatalog {
    static func pageTitles(for kind: BusinessStoryKind) -> [String] {
        switch kind {
        case .trading:
            return [
                "The Business Moment",
                "The Business in Motion",
                "The Sales & Order Story",
                "The Money Story",
                "Purchases, Goods & Stock",
                "People & Channels",
                "What Needs Attention",
                "The Story So Far",
            ]
        case .retail:
            return [
                "The Business Moment",
                "A Business in Motion",
                "What the Business Earned",
                "Money Moving",
                "The Work Behind It",
                "The People Behind It",
                "What Carries Forward",
                "The Story So Far",
            ]
        case .manufacturing:
            return [
                "The Manufacturing Moment",
                "The Period in Motion",
                "What We Made / What We Promised",
                "The Money Story",
                "Materials to Delivery",
                "People Behind Production",
                "What Still Needs Attention",
                "The Story So Far",
            ]
        case .client:
            return [
                "The Campaign We Took On",
                "From Brief to Execution",
                "The Results We Delivered",
                "The Economics of Delivery",
                "Where the Campaign Worked",
                "The People Behind the Campaign",
                "What Remains Open",
                "The Campaign Chapter",
            ]
        case .own:
            return [
                "The Growth Moment We Created",
                "Turning Our Plan into Action",
                "The Response We Generated",
                "The Investment Behind Growth",
                "What Connected with Our Audience",
                "The People Who Made It Happen",
                "What Still Needs Attention",
                "What This Campaign Taught Us",
            ]
        }
    }

    /// Moment type wins. Operating model only breaks a tie, and `OWN_STOCK` stays trading.
    static func resolveKind(momentType: String?, operatingModel: String?) -> BusinessStoryKind {
        let type = (momentType ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        let model = (operatingModel ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        switch type {
        case "TRADING_DISTRIBUTION", "TRADING":
            return .trading
        case "RETAIL_STORE", "RETAIL":
            return .retail
        case "MANUFACTURING":
            return .manufacturing
        case "CLIENT_CAMPAIGN":
            return .client
        case "OWN_BUSINESS_CAMPAIGN":
            return .own
        default:
            break
        }
        switch model {
        case "CLIENT":
            return .client
        case "OWN_BUSINESS":
            return .own
        case "STORE":
            return .retail
        case "MIXED", "STANDARD_PRODUCTION", "MTO":
            return .manufacturing
        case "OWN_STOCK", "BUY_RESELL", "DISTRIBUTE", "WHOLESALE", "DEALERSHIP":
            return .trading
        default:
            return .trading
        }
    }
}
