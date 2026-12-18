import Foundation

enum GroupScreenCatalog {
    static let html = "momentra screens/group/trip/Momentra_Group_Unified_V3_9.html"
    static let emptyCopy = "Your people, your plans"
    static let invitePathPrefix = "/j/"
    static let surfaces = ["Pulse", "Moments", "Add", "Life", "Memory"]
    static let setupSteps = ["Your trip", "Your travellers", "Your money", "Get trip ready", "Ready to go!"]
    static let setupStyles: [(String, String)] = [
        ("Family", "people"), ("Friends", "heart"), ("Couple", "heart"), ("Solo", "people"),
        ("Adventure", "place"), ("Road trip", "road trip"), ("Pilgrimage", "place"), ("Custom", "custom"),
    ]
    static let setupRoles = ["Member", "Viewer", "Organizer", "Guest"]
    static let currencies = ["INR", "USD", "EUR", "GBP", "AED", "SGD", "JPY", "AUD", "CAD", "CHF", "THB", "IDR", "MYR", "NZD", "ZAR", "SAR", "HKD", "KRW", "CNY", "VND", "PHP", "MXN", "BRL", "SEK", "NOK", "DKK", "PLN", "TRY"]
    static let zones = ["Asia/Kolkata", "UTC", "Europe/London", "Europe/Paris", "America/New_York", "America/Los_Angeles", "Asia/Dubai", "Asia/Singapore", "Asia/Tokyo", "Australia/Sydney", "Asia/Bangkok"]
    static let qaFamilies: [(String, String, [String])] = [
        ("Money", "Expenses · contributions · settlement", ["Expense", "Contribute", "Settle up", "Budget"]),
        ("Plan together", "Itinerary · bookings · packing", ["Itinerary", "Booking", "Transport", "Packing", "Task", "Poll", "Save place", "Document", "Meeting point"]),
        ("People", "Travellers · group updates", ["Traveller", "Update", "Attendance"]),
        ("Shared memories", "Photos · memories · milestones", ["Memory", "Milestone"]),
    ]
    static var qaActions: [String] { qaFamilies.flatMap(\.2) }
    static let shortcuts: [(String, String)] = [
        ("Expense", "Money"), ("Itinerary", "Activity"), ("Booking", "Booking"),
        ("Transport", "Transport"), ("Packing", "Packing"), ("Save place", "Place"),
        ("Document", "Ticket / document"), ("Poll", "Poll"), ("Update", "Update"),
    ]
    static let momentsChips = ["All", "Money", "Trip plans", "People & documents", "Updates & memories"]
    static let lifeChips = ["Overview", "Money", "People", "Journey"]
    static let memoryChips = ["All", "Saved stories", "Gallery", "Milestones"]
    static let moneyCircleChips = ["Breakdown", "Balances", "Members"]
    static let pulseStrip: [(String, String)] = [
        ("brief", "Daily briefing"), ("day pass", "Day pass"), ("packing", "Packing"),
        ("coordination", "Group check-in"), ("wallet", "Travel wallet"),
        ("intelligence", "Trip intelligence"), ("fund", "Group Fund"), ("activity", "Activity"),
    ]
    static let tripTools = ["Bookings", "Tickets", "Travel reminders", "Trip directory", "Action center", "Trip tools", "Activity", "Balances", "Group Fund"]
    static let failClosed: [String: String] = [
        "Gmail import": "Rules from saved records, not a live Gmail import.",
        "Live flight status": "Live flight status is not a Momentra service. Saved booking times stay on this trip.",
        "Live maps": "Live maps and GPS share are not available. Saved places stay on this trip.",
        "Live AI": "Rules from saved records, not a live AI service.",
    ]

    static func familyTitle(_ action: String) -> String {
        qaFamilies.first { $0.2.contains(action) }?.0 ?? "Plan together"
    }

    static func familyModes(_ action: String) -> [String] {
        qaFamilies.first { $0.2.contains(action) }?.2 ?? []
    }

    static let categoryLabels = ["Food", "Travel", "Stay", "Shopping", "Events", "Home", "Other"]
    static let categoryCodes: [String: String] = [
        "Food": "FOOD", "Travel": "TRAVEL", "Stay": "STAY", "Shopping": "SHOPPING",
        "Events": "EVENTS", "Home": "HOME", "Other": "OTHER",
    ]
    static let subcategoryLabels: [String: [String]] = [
        "Food": ["Breakfast", "Lunch", "Dinner", "Snacks", "Coffee & tea", "Drinks", "Groceries", "Food delivery"],
        "Travel": ["Flights", "Train tickets", "Bus", "Taxi & rides", "Scooter rental", "Car rental", "Fuel", "Parking", "Tolls"],
        "Stay": ["Hotels", "Villa / homestay", "Hostel", "Accommodation", "Camping"],
        "Shopping": ["Souvenirs", "Gifts", "Clothing", "Essentials"],
        "Events": ["Sightseeing", "Activities", "Tours", "Tickets", "Entertainment", "Adventure"],
        "Home": ["Household supplies", "Maintenance"],
        "Other": ["Travel insurance", "Visa & documents", "Fees", "Miscellaneous"],
    ]
    static let subcategoryCodes: [String: String] = [
        "Breakfast": "TRIP_BREAKFAST", "Lunch": "TRIP_LUNCH", "Dinner": "TRIP_DINNER", "Snacks": "TRIP_SNACKS",
        "Coffee & tea": "TRIP_COFFEE_TEA", "Drinks": "TRIP_DRINKS", "Groceries": "TRIP_GROCERIES", "Food delivery": "TRIP_FOOD_DELIVERY",
        "Flights": "TRIP_FLIGHTS", "Train tickets": "TRIP_TRAIN", "Bus": "TRIP_BUS", "Taxi & rides": "TRIP_TAXI",
        "Scooter rental": "TRIP_SCOOTER", "Car rental": "TRIP_CAR_RENTAL", "Fuel": "TRIP_FUEL", "Parking": "TRIP_PARKING", "Tolls": "TRIP_TOLLS",
        "Hotels": "TRIP_HOTELS", "Villa / homestay": "TRIP_VILLA", "Hostel": "TRIP_HOSTEL", "Accommodation": "TRIP_ACCOMMODATION", "Camping": "TRIP_CAMPING",
        "Souvenirs": "TRIP_SOUVENIRS", "Gifts": "TRIP_GIFTS", "Clothing": "TRIP_CLOTHING", "Essentials": "TRIP_ESSENTIALS",
        "Sightseeing": "TRIP_SIGHTSEEING", "Activities": "TRIP_ACTIVITIES", "Tours": "TRIP_TOURS", "Tickets": "TRIP_TICKETS",
        "Entertainment": "TRIP_ENTERTAINMENT", "Adventure": "TRIP_ADVENTURE",
        "Household supplies": "TRIP_HOUSEHOLD", "Maintenance": "TRIP_MAINTENANCE",
        "Travel insurance": "TRIP_INSURANCE", "Visa & documents": "TRIP_VISA", "Fees": "TRIP_FEES", "Miscellaneous": "TRIP_MISC",
    ]
    static let actionDescriptions: [String: String] = [
        "Expense": "Split a shared cost", "Contribute": "Record money into the group", "Settle up": "Record repayment between travellers",
        "Budget": "Adjust your travel budget", "Itinerary": "Plan the next activity", "Booking": "Keep reservations together",
        "Transport": "Save a journey leg", "Packing": "Keep track of essentials", "Task": "Share a responsibility",
        "Poll": "Decide together", "Save place": "Save a spot to explore", "Document": "Keep your tickets and documents handy",
        "Meeting point": "Save a contact or meeting point", "Traveller": "Add a traveller to the group", "Update": "Share a travel update",
        "Attendance": "Record who is joining", "Memory": "Capture a moment from the trip", "Milestone": "Celebrate a little win",
    ]
    static let paymentLabels = ["Cash", "Card", "Bank transfer", "Other"]
    static let splitLabels = ["Equal", "Exact", "Percentage", "Shares"]
    static let itineraryTypes = ["Activity", "Food", "Transport", "Stay", "Experience", "Free time"]
    static let itineraryStatuses = ["Planned", "Done", "Cancelled"]
    static let bookingTypes = ["Hotel", "Flight", "Train", "Bus", "Activity", "Other"]
    static let bookingStatuses = ["Confirmed", "Pending", "Cancelled", "Done"]
    static let transportModes = ["Flight", "Train", "Bus", "Taxi", "Car rental", "Scooter", "Walk", "Other"]
    static let packingTypes = ["Personal", "Shared", "Essentials", "Documents", "Clothing", "Health"]
    static let packingStatuses = ["Planned", "Done"]
    static let placeTypes = ["Beach", "Restaurant", "Café", "Sightseeing", "Activity", "Shopping", "Other"]
    static let placeStatuses = ["Saved", "Visited"]
    static let documentTypes = ["Ticket", "Booking confirmation", "Passport / visa", "Insurance", "Other"]
    static let meetingTypes = ["Emergency contact", "Meeting point", "Accommodation contact"]
    static let taskStatuses = ["Open", "In progress", "Done"]
    static let attendanceLabels = ["Present", "Absent", "Maybe"]

    static func defaultSubcategory(_ category: String) -> String { subcategoryLabels[category]?.first ?? "Breakfast" }
    static func categoryCode(_ label: String) -> String { categoryCodes[label] ?? "OTHER" }
    static func subcategoryCode(_ label: String) -> String { subcategoryCodes[label] ?? "TRIP_MISC" }
    static func paymentCode(_ label: String) -> String {
        switch label { case "Card": return "CARD"; case "Bank transfer": return "BANK_TRANSFER"; case "Other": return "OTHER"; default: return "CASH" }
    }
    static func contributionPaymentCode(_ label: String) -> String? {
        switch label { case "Cash": return "CASH"; case "Card": return "CARD"; case "Bank transfer": return "BANK_TRANSFER"; default: return nil }
    }
    static func splitStrategy(_ label: String) -> String {
        switch label { case "Exact": return "EXACT"; case "Percentage": return "PERCENTAGE"; case "Shares": return "SHARES"; default: return "EQUAL" }
    }
    static func attendanceCode(_ label: String) -> String {
        switch label { case "Absent": return "ABSENT"; case "Maybe": return "EXPECTED"; default: return "ATTENDED" }
    }
    static func bookingStatus(_ label: String) -> String {
        switch label { case "Pending": return "PLANNED"; case "Cancelled": return "CANCELLED"; case "Done": return "COMPLETED"; default: return "CONFIRMED" }
    }
}

enum GroupLive {
    static func dayKey(_ raw: String) -> String { String(raw.prefix(10)) }

    static func todayKey() -> String {
        let f = DateFormatter()
        f.dateFormat = "yyyy-MM-dd"
        f.timeZone = TimeZone(identifier: "Asia/Kolkata")
        return f.string(from: Date())
    }

    static func phase(start: String, end: String, status: String) -> String {
        let today = todayKey()
        let s = dayKey(start)
        let e = dayKey(end)
        if status.uppercased() == "CANCELLED" { return "Cancelled" }
        if status.uppercased() == "COMPLETED" || (!e.isEmpty && today > e) { return "After trip" }
        if s.isEmpty { return "Before trip" }
        if today < s { return dayDiff(today, s) <= 1 ? "Final preparation" : "Before trip" }
        if today == s { return "Departure day" }
        if !e.isEmpty && today == e { return "Return day" }
        return "During trip"
    }

    static func headline(_ phase: String) -> String {
        switch phase {
        case "After trip": return "Relive the journey"
        case "Before trip": return "Get trip-ready"
        case "Final preparation": return "Almost time to go"
        case "Cancelled": return "Trip cancelled"
        default: return "Ready for today?"
        }
    }

    static func dayDiff(_ from: String, _ to: String) -> Int {
        let f = DateFormatter()
        f.dateFormat = "yyyy-MM-dd"
        f.timeZone = TimeZone(identifier: "Asia/Kolkata")
        guard let a = f.date(from: from), let b = f.date(from: to) else { return 0 }
        return Int((b.timeIntervalSince(a) / 86400).rounded())
    }

    static func dayCount(start: String, end: String) -> Int {
        let s = dayKey(start), e = dayKey(end)
        if s.isEmpty || e.isEmpty { return 0 }
        return max(0, dayDiff(s, e) + 1)
    }

    static func dayIndex(start: String, end: String) -> Int {
        let n = dayCount(start: start, end: end)
        if n <= 0 { return 0 }
        let today = todayKey()
        let s = dayKey(start)
        if today < s { return 0 }
        return min(n, max(1, dayDiff(s, today) + 1))
    }

    static func stage(status: String, start: String, end: String) -> String {
        switch phase(start: start, end: end, status: status) {
        case "After trip": return "Completed"
        case "Before trip", "Final preparation": return "Upcoming"
        default: return status.isEmpty ? "Ongoing" : status.capitalized
        }
    }

    static func money(_ raw: String?) -> Double { MoneyFormat.number(raw) }

    static func grouped(_ raw: String?) -> String { MoneyFormat.grouped(raw) }

    static func remaining(amount: String, spent: String) -> String {
        let value = max(0, money(amount) - money(spent))
        return MoneyFormat.grouped(value)
    }

    static func fraction(amount: String, spent: String) -> CGFloat {
        let total = money(amount)
        if total <= 0 { return 0 }
        return CGFloat(min(1, max(0, money(spent) / total)))
    }

    static func hide(_ hide: Bool, _ value: String) -> String { hide ? "Hidden" : grouped(value) }

    static func visibleError(_ bundle: GroupTripBundle) -> String? {
        let hidden: Set<String> = ["budget HTTP 404", "tasks HTTP 404", "settlements HTTP 404", "actions HTTP 404", "story HTTP 404"]
        return bundle.errors.first { err in !hidden.contains(where: { $0.caseInsensitiveCompare(err) == .orderedSame }) }
    }

    static func setupRoot(_ bundle: GroupTripBundle) -> [String: Any] {
        (bundle.setup["payload"] as? [String: Any]) ?? bundle.setup
    }

    static func start(_ bundle: GroupTripBundle) -> String {
        let root = setupRoot(bundle)
        return (bundle.setup["startAt"] as? String)
            ?? (root["startAt"] as? String)
            ?? ((bundle.setup["trip"] as? [String: Any])?["startAt"] as? String)
            ?? ((bundle.setup["setup"] as? [String: Any])?["startAt"] as? String)
            ?? ""
    }

    static func end(_ bundle: GroupTripBundle) -> String {
        let root = setupRoot(bundle)
        return (bundle.setup["endAt"] as? String)
            ?? (root["endAt"] as? String)
            ?? ((bundle.setup["trip"] as? [String: Any])?["endAt"] as? String)
            ?? ((bundle.setup["setup"] as? [String: Any])?["endAt"] as? String)
            ?? ""
    }

    static func cover(_ bundle: GroupTripBundle) -> String {
        let root = setupRoot(bundle)
        let cover = (bundle.setup["cover"] as? String)
            ?? (root["cover"] as? String)
            ?? ((bundle.setup["setup"] as? [String: Any])?["cover"] as? String)
            ?? ((bundle.setup["trip"] as? [String: Any])?["cover"] as? String)
            ?? ((root["setupPreferences"] as? [String: Any])?["cover"] as? String)
            ?? ""
        switch cover.lowercased() {
        case "city": return "city"
        case "people", "together": return "people"
        default: return "mountain"
        }
    }

    static func liveSetup(_ bundle: GroupTripBundle) -> GroupSetupDraft {
        let root = setupRoot(bundle)
        var draft = GroupSetupDraft()
        draft.name = bundle.selected?.title ?? (root["title"] as? String) ?? ""
        if let text = root["destinationText"] as? String, !text.isEmpty {
            draft.destinations = text.split(separator: "·").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }
        } else {
            let places = root["places"] as? [[String: Any]] ?? []
            draft.destinations = places.compactMap { ($0["label"] as? String) ?? ($0["name"] as? String) }
        }
        draft.start = dayKey(start(bundle))
        draft.end = dayKey(end(bundle))
        let setupBudget = (root["budgets"] as? [[String: Any]])?.first
        draft.currency = bundle.budgets.first?.currency.isEmpty == false
            ? bundle.budgets.first!.currency
            : ((setupBudget?["currencyCode"] as? String) ?? (setupBudget?["budgetCurrencyCode"] as? String) ?? "INR")
        draft.budget = bundle.budgets.first?.amount
            ?? jsonAmount(setupBudget?["amount"])
            ?? jsonAmount(setupBudget?["budgetAmount"])
            ?? "0"
        draft.cover = cover(bundle)
        draft.travellers = bundle.participants.map(\.title).filter { !$0.isEmpty }
        draft.momentId = bundle.selected?.id
        return draft
    }

    static func liveDestinations(_ bundle: GroupTripBundle) -> [String] { liveSetup(bundle).destinations }

    static func tripDayKeys(_ bundle: GroupTripBundle) -> [String] {
        let start = dayKey(start(bundle))
        let end = dayKey(end(bundle))
        guard start.count >= 10, end.count >= 10, end >= start else { return [] }
        let fmt = DateFormatter(); fmt.dateFormat = "yyyy-MM-dd"; fmt.timeZone = TimeZone(identifier: "Asia/Kolkata")
        guard var cursor = fmt.date(from: start), let last = fmt.date(from: end) else { return [] }
        var out: [String] = []
        while cursor <= last && out.count < 31 {
            out.append(fmt.string(from: cursor))
            cursor = Calendar(identifier: .gregorian).date(byAdding: .day, value: 1, to: cursor) ?? last.addingTimeInterval(86400)
        }
        return out
    }

    static func jsonAmount(_ any: Any?) -> String? {
        if let s = any as? String, !s.isEmpty { return s }
        if let n = any as? NSNumber { return n.stringValue }
        return nil
    }
}
