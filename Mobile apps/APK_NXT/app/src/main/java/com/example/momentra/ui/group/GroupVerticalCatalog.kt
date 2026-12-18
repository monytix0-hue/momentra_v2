package com.example.momentra.ui.group

import com.example.momentra.data.repository.GroupMomentCard

/**
 * Thin adapters for remaining Group verticals. Copy follows last V9 + V8.9.
 * Shared chrome, sheets, money, Life, and Memory stay on the shared kit.
 */
data class GroupVerticalAdapter(
    val family: String,
    val heading: String,
    val kicker: String,
    val pulseCopy: String,
    val collectionTitle: String?,
    val momentsTiles: List<Pair<String, String>>,
    val addFamilies: List<Triple<String, String, List<String>>>,
    val lifeChips: List<String>,
    val memoryChips: List<String>,
    val recordKinds: List<String>,
    val failClosed: Map<String, String>,
    val agreementOwnerOnly: Boolean = false,
)

object GroupVerticalCatalog {
    const val html = "momentra screens/group/commnunity/Momentra_Group_Unified_V9_0_Community_V2_3_Roles.html"
    const val surfaces = "Pulse · Moments · Add · Life · Memory"
    const val lifeTab = "Life"
    const val liveMaps = "Live maps and GPS share are not available. Saved venues stay on this moment."
    const val liveAi = "Rules from saved records, not a live AI service."
    const val guestPortal = GroupRoles.guestPortal
    const val rolePreview = "Demo actor preview is not authentication. Live membership is the authority."
    const val payments = "Money is recorded, never transferred."
    const val pendingMoney = "Pending member reports stay out of posted totals."
    val moneyCircle = listOf("Breakdown", "Balances", "Members")
    val sharedQa = listOf("Money", "Plan together", "People", "Shared memories")

    private val commonFail = mapOf(
        "Live maps" to liveMaps,
        "Live AI" to liveAi,
        "Guest portal" to guestPortal,
        "Role preview" to rolePreview,
        "Payments" to payments,
    )

    fun adapter(moment: GroupMomentCard): GroupVerticalAdapter = when (moment.typeCode.uppercase()) {
        "HOUSE_PARTY" -> experience("celebration", "CELEBRATION", "Together for the occasion", listOf("agenda", "guests", "rsvp", "menu", "games", "documents"))
        "OFFICE_OUTING" -> experience("offsite", "TEAM OFFSITE", "Keep the team moving", listOf("sessions", "registration", "rooms", "claims", "rsvp", "documents"))
        "FLATMATES", "FAMILY_HOUSEHOLD", "CO_LIVING", "SHARED_LIVING", "SHARED_RENTAL", "COMMUNITY_LIVING" -> living(moment)
        "SHARED_GOAL" -> pursuits("goals", "SHARED GOALS", "Work towards the outcome", listOf("milestones", "checkins", "evidence", "documents"), true)
        "GROUP_PURCHASE", "GIFT_POOL", "SHARED_ASSET", "FAMILY_PURCHASE", "COMMUNITY_PURCHASE", "PURCHASE", "SHARED_PURCHASE" ->
            pursuits("purchase", "SHARED PURCHASE", "Buy and own together", listOf("options", "quotations", "delivery", "documents"), true)
        // Community is an explicit vertical: all 8 community type cards map to
        // COMMUNITY_COORDINATION and share this adapter. Do not rely on the
        // catch-all below to route Community.
        "COMMUNITY_COORDINATION" -> community()
        else -> community()
    }

    fun community(): GroupVerticalAdapter = GroupVerticalAdapter(
        family = "community",
        heading = "Community",
        kicker = "GROUP · COMMUNITY",
        pulseCopy = "Next activity, members, open issues, and optional money.",
        collectionTitle = GroupMasterCatalog.myCommunities,
        momentsTiles = listOf(
            "Activities" to "plan",
            "Money" to "money",
            "People" to "people",
            "Coordinate" to "plan",
            "Memories" to "memory",
            "Issues" to "goal",
        ),
        addFamilies = listOf(
            Triple("Money", "Expenses · contributions · settlement", listOf("Expense", "Contribute", "Settle up", "Fund", "Fee", "Claim")),
            Triple("Activity", "Activities · RSVP · attendance", listOf("Activity", "RSVP", "Attendance")),
            Triple("People", "Help · shifts · committees", listOf("Help", "Shift", "Committee", "Update")),
            Triple("Shared memories", "Photos · feedback · milestones", listOf("Memory", "Feedback", "Milestone")),
        ),
        lifeChips = listOf("Current", "Upcoming", "Attendance", "Overview"),
        memoryChips = listOf("All", "Saved stories", "Gallery", "Feedback"),
        recordKinds = listOf(
            "activities", "rsvp", "issues", "initiatives", "resources", "reservations",
            "shifts", "committees", "funds", "fees", "claims", "help", "feedback",
            "linkedMoments", "documents",
        ),
        failClosed = commonFail + ("Pending money" to pendingMoney),
    )

    private fun living(moment: GroupMomentCard): GroupVerticalAdapter {
        val type = GroupMasterCatalog.typeLabel(moment)
        return GroupVerticalAdapter(
            family = "living",
            heading = type,
            kicker = "GROUP · LIVING",
            pulseCopy = "Household Pulse, bills, chores, residents, and living-rules.",
            collectionTitle = null,
            momentsTiles = listOf(
                "Bills" to "money",
                "Chores" to "plan",
                "Residents" to "people",
                "Rules" to "plan",
                "Rooms" to "living",
                "Memories" to "memory",
            ),
            addFamilies = listOf(
                Triple("Money", "Bills · expenses · settlement", listOf("Bill", "Expense", "Contribute", "Settle up")),
                Triple("Plan together", "Chores · maintenance · rules", listOf("Chore", "Maintenance", "Rule", "Task")),
                Triple("People", "Residents · rooms · updates", listOf("Resident", "Room", "Update")),
                Triple("Shared memories", "Photos · milestones", listOf("Memory", "Milestone")),
            ),
            lifeChips = listOf("Overview", "Money", "People", "Household"),
            memoryChips = listOf("All", "Saved stories", "Gallery", "Milestones"),
            recordKinds = listOf("chores", "bills", "residents", "rooms", "maintenance", "documents"),
            failClosed = commonFail,
        )
    }

    private fun pursuits(family: String, kicker: String, copy: String, kinds: List<String>, ownerOnly: Boolean): GroupVerticalAdapter {
        val goals = family == "goals"
        return GroupVerticalAdapter(
            family = family,
            heading = if (goals) "Shared Goals" else "Shared Purchase",
            kicker = "GROUP · $kicker",
            pulseCopy = copy,
            collectionTitle = null,
            momentsTiles = if (goals) {
                listOf("Milestones" to "goal", "Check-ins" to "plan", "Evidence" to "plan", "Money" to "money", "People" to "people", "Memories" to "memory")
            } else {
                listOf("Options" to "purchase", "Quotations" to "money", "Delivery" to "plan", "Ownership" to "people", "Money" to "money", "Memories" to "memory")
            },
            addFamilies = if (goals) {
                listOf(
                    Triple("Money", "Contributions · settlement", listOf("Contribute", "Expense", "Settle up")),
                    Triple("Plan together", "Milestones · check-ins · evidence", listOf("Milestone", "Check-in", "Evidence", "Task")),
                    Triple("People", "Members · updates", listOf("Update", "Attendance")),
                    Triple("Shared memories", "Photos · stories", listOf("Memory", "Document")),
                )
            } else {
                listOf(
                    Triple("Money", "Pool · expenses · settlement", listOf("Expense", "Contribute", "Settle up", "Budget")),
                    Triple("Plan together", "Options · quotes · delivery", listOf("Option", "Quotation", "Delivery", "Task")),
                    Triple("People", "Ownership · updates", listOf("Ownership", "Update")),
                    Triple("Shared memories", "Photos · documents", listOf("Memory", "Document")),
                )
            },
            lifeChips = listOf("Overview", "Money", "People", if (goals) "Progress" else "Purchase"),
            memoryChips = listOf("All", "Saved stories", "Gallery", "Milestones"),
            recordKinds = kinds,
            failClosed = commonFail,
            agreementOwnerOnly = ownerOnly,
        )
    }

    private fun experience(family: String, kicker: String, copy: String, kinds: List<String>): GroupVerticalAdapter {
        val celebration = family == "celebration"
        return GroupVerticalAdapter(
            family = family,
            heading = if (celebration) "Celebration" else "Team offsite",
            kicker = "GROUP · $kicker",
            pulseCopy = copy,
            collectionTitle = null,
            momentsTiles = if (celebration) {
                listOf("Guests" to "people", "Agenda" to "plan", "Menu" to "party", "Games" to "games", "Money" to "money", "Memories" to "memory")
            } else {
                listOf("Registration" to "people", "Sessions" to "plan", "Rooms" to "trip", "Claims" to "money", "Money" to "money", "Memories" to "memory")
            },
            addFamilies = if (celebration) {
                listOf(
                    Triple("Money", "Expenses · contributions", listOf("Expense", "Contribute", "Settle up")),
                    Triple("Plan together", "Agenda · menu · games", listOf("Agenda", "Menu", "Games", "Task")),
                    Triple("People", "Guests · RSVP · attendance", listOf("Guest", "RSVP", "Attendance")),
                    Triple("Shared memories", "Photos · milestones", listOf("Memory", "Milestone")),
                )
            } else {
                listOf(
                    Triple("Money", "Claims · expenses · settlement", listOf("Expense", "Contribute", "Settle up", "Claim")),
                    Triple("Plan together", "Sessions · rooms · documents", listOf("Session", "Room", "Document", "Task")),
                    Triple("People", "Registration · RSVP · attendance", listOf("Registration", "RSVP", "Attendance")),
                    Triple("Shared memories", "Photos · milestones", listOf("Memory", "Milestone")),
                )
            },
            lifeChips = listOf("Overview", "Money", "People", if (celebration) "Party" else "Offsite"),
            memoryChips = listOf("All", "Saved stories", "Gallery", "Milestones"),
            recordKinds = kinds,
            failClosed = commonFail,
        )
    }

    fun recordKind(action: String): String = when (action) {
        "Activity" -> "activities"
        "RSVP" -> "rsvp"
        "Issue" -> "issues"
        "Initiative" -> "initiatives"
        "Resource" -> "resources"
        "Reservation" -> "reservations"
        "Shift" -> "shifts"
        "Committee" -> "committees"
        "Fund" -> "funds"
        "Fee" -> "fees"
        "Claim" -> "claims"
        "Help" -> "help"
        "Feedback" -> "feedback"
        "Agenda" -> "agenda"
        "Guest" -> "guests"
        "Menu" -> "menu"
        "Games" -> "games"
        "Session" -> "sessions"
        "Registration" -> "registration"
        "Room" -> "rooms"
        "Chore" -> "chores"
        "Bill" -> "bills"
        "Resident" -> "residents"
        "Maintenance" -> "maintenance"
        "Option" -> "options"
        "Quotation" -> "quotations"
        "Delivery" -> "delivery"
        "Milestone" -> "milestones"
        "Check-in" -> "checkins"
        "Evidence" -> "evidence"
        "Document" -> "documents"
        else -> ""
    }

    fun usesGroupRecord(action: String): Boolean = recordKind(action).isNotBlank()
}
