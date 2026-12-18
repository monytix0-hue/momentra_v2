package com.example.momentra.ui.group

/**
 * Last V4.1 wedding locators. IDs are locators, not invented routes.
 */
object WeddingScreenCatalog {
    const val html = "momentra screens/group/wedding/Momentra_Group_Unified_V4_1.html"
    const val emptyCopy = "Your people, your plans"
    const val invitePathPrefix = "/j/"

    val surfaces = listOf("Pulse", "Moments", "Add", "Life", "Memory")
    val setupSteps = listOf("Your wedding", "Your celebrations", "Your people", "Your game plan", "Ready to celebrate")
    val setupBlurbs = listOf(
        "Tell us about the big day.",
        "Make every celebration yours.",
        "Bring families and planners together.",
        "Plan the money and the details.",
        "One shared journey.",
    )
    val traditions = listOf("Indian", "Western", "Muslim", "Sikh", "Jewish", "Buddhist", "Civil", "Multicultural", "Custom")
    val traditionCeremonies = mapOf(
        "Indian" to listOf("Engagement", "Mehendi", "Haldi", "Sangeet", "Wedding", "Reception"),
        "Western" to listOf("Engagement", "Rehearsal dinner", "Ceremony", "Reception"),
        "Muslim" to listOf("Nikah", "Walima"),
        "Sikh" to listOf("Anand Karaj", "Reception"),
        "Jewish" to listOf("Ceremony", "Reception"),
        "Buddhist" to listOf("Ceremony", "Reception"),
        "Civil" to listOf("Civil ceremony", "Celebration"),
        "Multicultural" to listOf("Welcome dinner", "Traditional ceremony", "Wedding", "Reception"),
        "Custom" to listOf("Main ceremony", "Celebration"),
    )
    val creators = listOf("Family or couple", "Wedding planner")
    val models = listOf("Family managed", "Planner assisted", "Professionally managed")
    val vendorStatuses = listOf("Prospect", "Shortlisted", "Confirmed", "Completed", "Cancelled")

    val momentTiles = listOf(
        WeddingTile("Celebrations", "Events · Schedule", listOf("ceremonies", "run")),
        WeddingTile("Money", "Budget · Payments", listOf("budgets", "families", "expenses", "contributions", "payments", "approvals")),
        WeddingTile("Vendors", "Quotes · Contracts", listOf("vendors", "quotations", "contracts", "deliverables", "invoices")),
        WeddingTile("Guests", "RSVP · Seating", listOf("guests", "seating", "members")),
        WeddingTile("Planning", "Tasks · Checklist", listOf("tasks", "shopping", "reminders", "polls")),
        WeddingTile("Arrangements", "Stay · Travel", listOf("rooms", "transport", "documents")),
    )

    val qaFamilies = listOf(
        WeddingTile("Money", "Spend · Pay · Contribute", listOf("expenses", "contributions", "payments", "budgets")),
        WeddingTile("Vendor", "Quote · Book · Deliver", listOf("vendors", "quotations", "contracts", "deliverables", "invoices")),
        WeddingTile("Plan together", "Ceremony · Task · Poll", listOf("ceremonies", "tasks", "run", "polls", "reminders", "shopping")),
        WeddingTile("Guests", "Invite · RSVP · Seat", listOf("guests", "seating", "members", "families")),
        WeddingTile("Arrangements", "Rooms · Travel · Files", listOf("rooms", "transport", "documents")),
        WeddingTile("Capture", "Photo · Story", listOf("memories")),
    )

    val kindTitles = mapOf(
        "ceremonies" to "Celebrations",
        "families" to "Family groups",
        "members" to "Team",
        "guests" to "Guests",
        "vendors" to "Vendors",
        "quotations" to "Quotations",
        "contracts" to "Contracts",
        "deliverables" to "Deliverables",
        "invoices" to "Invoices",
        "payments" to "Payments",
        "expenses" to "Expenses",
        "contributions" to "Contributions",
        "budgets" to "Budgets",
        "tasks" to "Tasks",
        "shopping" to "Shopping",
        "rooms" to "Rooms",
        "transport" to "Transport",
        "seating" to "Seating",
        "run" to "Run sheet",
        "reminders" to "Reminders",
        "documents" to "Documents",
        "memories" to "Memories",
        "approvals" to "Approvals",
        "polls" to "Polls",
        "business" to "Business",
    )

    val failClosed = mapOf(
        "Live maps" to "Live maps and GPS share are not available. Saved venues stay on this wedding.",
        "Live AI" to "Rules from saved records, not a live AI service.",
        "Guest portal" to "Public guest RSVP is not available in the team app. Team invites stay /j/{code}.",
        "Ownership simulation" to "Family owner acceptance stays on the live membership record. Simulated acceptance is not used.",
        "Role preview" to "Role preview is not used. Live membership decides what this wedding shows.",
    )
}

data class WeddingTile(val title: String, val subtitle: String, val kinds: List<String>)
