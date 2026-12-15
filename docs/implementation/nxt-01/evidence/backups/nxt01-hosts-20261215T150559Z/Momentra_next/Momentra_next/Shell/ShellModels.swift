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
}
