import Foundation

enum AppContextKind: String, CaseIterable, Identifiable {
    case personal = "Personal"
    case group = "Group"
    case business = "Business"
    var id: String { rawValue }
}

enum ShellDestination: String, CaseIterable, Identifiable {
    case pulse = "Pulse"
    case moments = "Moments"
    case add = "Add"
    case life = "Life"
    case memory = "Memory"
    var id: String { rawValue }

    var systemImage: String {
        switch self {
        case .pulse: "waveform.path.ecg"
        case .moments: "square.stack.3d.up"
        case .add: "plus.circle.fill"
        case .life: "heart"
        case .memory: "clock.arrow.circlepath"
        }
    }

    var tabAssetName: String {
        switch self {
        case .pulse: "ic_cat_navigation_pulse"
        case .moments: "ic_cat_navigation_moments"
        case .add: "ic_cat_navigation_add"
        case .life: "ic_cat_navigation_life"
        case .memory: "ic_cat_navigation_memory"
        }
    }
}
