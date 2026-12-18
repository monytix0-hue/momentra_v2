import Foundation

enum StoryMetricCoverage: String, Equatable {
    case recorded
    case missing
    case unavailable
    case restricted
    case notApplicable

    var storyLabel: String {
        switch self {
        case .recorded: return "Recorded"
        case .missing: return "Not recorded"
        case .unavailable: return "Unavailable"
        case .restricted: return "Restricted"
        case .notApplicable: return "Not part of this story"
        }
    }
}

enum StoryNarrativeKind: String, Equatable {
    case opening
    case motion
    case commercial
    case money
    case operations
    case people
    case attention
    case close
}

struct StoryMetric: Equatable, Identifiable {
    let id: String
    let label: String
    let displayValue: String
    let coverage: StoryMetricCoverage
    let source: String
}

struct StoryPageModel: Equatable, Identifiable {
    let index: Int
    let title: String
    let narrativeKind: StoryNarrativeKind
    let narrative: String
    let metrics: [StoryMetric]

    var id: Int { index }
}

/// In-session live preview. Carries no company, moment, or user identifiers.
struct BusinessStoryDocument: Equatable, Identifiable {
    let id: String
    let kind: BusinessStoryKind
    let momentName: String
    let period: TradingReportingPeriod
    let pages: [StoryPageModel]
    let previewOnly: Bool
    let generatedAt: Date
}
