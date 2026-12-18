import Foundation

enum PersonalPulseFixture: String, CaseIterable {
    case live
    case empty
    case populated
    case partial

    static func fromId(_ raw: String?) -> PersonalPulseFixture {
        PersonalPulseFixture(rawValue: raw?.lowercased() ?? "") ?? .live
    }
}

enum PersonalPulseFixturePreview {
    static let storageKey = "nxt_pulse"

    static func applyDebugId(_ raw: String?) {
        #if DEBUG
        UserDefaults.standard.set(PersonalPulseFixture.fromId(raw).rawValue, forKey: storageKey)
        #endif
    }

    static var resolved: PersonalPulseFixture {
        #if DEBUG
        return PersonalPulseFixture.fromId(UserDefaults.standard.string(forKey: storageKey))
        #else
        return .live
        #endif
    }
}

func personalPulseFixtureSnapshot(_ mode: PersonalPulseFixture) -> PersonalPulseSnapshot? {
    switch mode {
    case .live:
        return nil
    case .empty:
        var snap = PersonalPulseSnapshot()
        snap.spendLabel = "—"
        snap.remainingLabel = "—"
        snap.moneyHint = "Room in your spending plan — no recorded spend yet"
        snap.workoutMinutes = 0
        snap.sleepMinutes = nil
        snap.comingUpTitle = "Make a little plan"
        snap.comingUpDate = "Nothing scheduled"
        snap.journeys = []
        snap.todayActivity = []
        snap.cold = true
        snap.loadError = nil
        return snap
    case .populated:
        var snap = PersonalPulseSnapshot()
        snap.spendLabel = "1,240"
        snap.remainingLabel = "₹8,450"
        snap.moneyHint = "Room in your spending plan · ₹8,450 remaining"
        snap.workoutMinutes = 42
        snap.sleepMinutes = 440
        snap.comingUpTitle = "Dinner with friends"
        snap.comingUpDate = String(ISO8601DateFormatter().string(from: Date().addingTimeInterval(2 * 86400)).prefix(10))
        snap.journeys = [
            PersonalMomentCard(id: "fx-life", title: "My life operations rhythm", status: "ACTIVE", typeCode: "LIFE_OPERATIONS"),
        ]
        snap.todayActivity = ["Coffee · ₹180", "Walk · 42 min", "Sleep · 7h 20m"]
        snap.cold = false
        snap.loadError = nil
        return snap
    case .partial:
        var snap = PersonalPulseSnapshot()
        snap.spendLabel = "0"
        snap.remainingLabel = "—"
        snap.moneyHint = "Room in your spending plan"
        snap.workoutMinutes = 0
        snap.sleepMinutes = nil
        snap.comingUpTitle = "Make a little plan"
        snap.comingUpDate = "Nothing scheduled"
        snap.journeys = [
            PersonalMomentCard(id: "fx-life", title: "My life operations rhythm", status: "ACTIVE", typeCode: "LIFE_OPERATIONS"),
        ]
        snap.todayActivity = []
        snap.cold = false
        snap.loadError = "Bills could not load."
        return snap
    }
}
