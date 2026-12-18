package com.example.momentra.ui.group

/**
 * Binding Group Trip inventory locators from last V3.9 HTML. IDs are locators, not invented routes.
 */
data class GroupCatalogEntry(
    val id: String,
    val kind: String,
    val title: String,
    val prototypeSource: String,
)

object GroupScreenCatalog {
    const val html = "momentra screens/group/trip/Momentra_Group_Unified_V3_9.html"
    const val emptyCopy = "Your people, your plans"
    const val invitePathPrefix = "/j/"

    val surfaces = listOf("Pulse", "Moments", "Add", "Life", "Memory")

    val setupSteps = listOf("Your trip", "Your travellers", "Your money", "Get trip ready", "Ready to go!")

    val setupStyles = listOf(
        "Family" to "people",
        "Friends" to "heart",
        "Couple" to "heart",
        "Solo" to "people",
        "Adventure" to "place",
        "Road trip" to "road trip",
        "Pilgrimage" to "place",
        "Custom" to "custom",
    )

    val setupRoles = listOf("Member", "Viewer", "Organizer", "Guest")

    val currencies = listOf(
        "INR", "USD", "EUR", "GBP", "AED", "SGD", "JPY", "AUD", "CAD", "CHF",
        "THB", "IDR", "MYR", "NZD", "ZAR", "SAR", "HKD", "KRW", "CNY", "VND",
        "PHP", "MXN", "BRL", "SEK", "NOK", "DKK", "PLN", "TRY",
    )

    val zones = listOf(
        "Asia/Kolkata", "UTC", "Europe/London", "Europe/Paris", "America/New_York",
        "America/Los_Angeles", "Asia/Dubai", "Asia/Singapore", "Asia/Tokyo",
        "Australia/Sydney", "Asia/Bangkok",
    )

    val qaFamilies = listOf(
        Triple("Money", "Expenses · contributions · settlement", listOf("Expense", "Contribute", "Settle up", "Budget")),
        Triple("Plan together", "Itinerary · bookings · packing", listOf("Itinerary", "Booking", "Transport", "Packing", "Task", "Poll", "Save place", "Document", "Meeting point")),
        Triple("People", "Travellers · group updates", listOf("Traveller", "Update", "Attendance")),
        Triple("Shared memories", "Photos · memories · milestones", listOf("Memory", "Milestone")),
    )

    val qaActions: List<String> = qaFamilies.flatMap { it.third }

    val shortcuts = listOf(
        "Expense" to "Money",
        "Itinerary" to "Activity",
        "Booking" to "Booking",
        "Transport" to "Transport",
        "Packing" to "Packing",
        "Save place" to "Place",
        "Document" to "Ticket / document",
        "Poll" to "Poll",
        "Update" to "Update",
    )

    val momentsChips = listOf("All", "Money", "Trip plans", "People & documents", "Updates & memories")
    val lifeChips = listOf("Overview", "Money", "People", "Journey")
    val memoryChips = listOf("All", "Saved stories", "Gallery", "Milestones")
    val moneyCircleChips = listOf("Breakdown", "Balances", "Members")

    val pulseStrip = listOf(
        "brief" to "Daily briefing",
        "day pass" to "Day pass",
        "packing" to "Packing",
        "coordination" to "Group check-in",
        "wallet" to "Travel wallet",
        "intelligence" to "Trip intelligence",
        "fund" to "Group Fund",
        "activity" to "Activity",
    )

    val tripTools = listOf(
        "Bookings", "Tickets", "Travel reminders", "Trip directory", "Action center",
        "Trip tools", "Activity", "Balances", "Group Fund",
    )

    val failClosed = mapOf(
        "Gmail import" to "Rules from saved records, not a live Gmail import.",
        "Live flight status" to "Live flight status is not a Momentra service. Saved booking times stay on this trip.",
        "Live maps" to "Live maps and GPS share are not available. Saved places stay on this trip.",
        "Live AI" to "Rules from saved records, not a live AI service.",
    )

    val entries: List<GroupCatalogEntry> = buildList {
        add(GroupCatalogEntry("PG-empty", "page", emptyCopy, "$html#empty L73"))
        add(GroupCatalogEntry("PG-01", "page", "Pulse", "$html last pulse overrides"))
        add(GroupCatalogEntry("PG-02", "page", "Moments", "$html last moments overrides"))
        add(GroupCatalogEntry("PG-03", "page", "Quick adds", "$html hub family24 L385"))
        add(GroupCatalogEntry("PG-04", "page", "Life", "$html last life overrides"))
        add(GroupCatalogEntry("PG-05", "page", "Memory", "$html last memory overrides L363"))
        add(GroupCatalogEntry("WZ-setup", "wizard", "Trip setup", "$html V3.9 wizard L2460–2521"))
        qaFamilies.forEachIndexed { i, fam ->
            add(GroupCatalogEntry("QA-family-$i", "qa-family", fam.first, "$html family24"))
            fam.third.forEach { action ->
                add(GroupCatalogEntry("QA-$action", "quick-add", action, "$html names24 / rows24 L407"))
            }
        }
        tripTools.forEach { add(GroupCatalogEntry("TOOL-$it", "tool", it, "$html route35 / tools")) }
        add(GroupCatalogEntry("INVITE-join", "invite", "Join with invite", "$html empty + /j/{code}"))
    }

    fun byId(id: String): GroupCatalogEntry? = entries.firstOrNull { it.id == id }

    fun familyTitle(action: String): String =
        qaFamilies.firstOrNull { action in it.third }?.first ?: "Plan together"

    fun familyModes(action: String): List<String> =
        qaFamilies.firstOrNull { action in it.third }?.third ?: emptyList()

    val categoryLabels = listOf("Food", "Travel", "Stay", "Shopping", "Events", "Home", "Other")

    val categoryCodes = mapOf(
        "Food" to "FOOD",
        "Travel" to "TRAVEL",
        "Stay" to "STAY",
        "Shopping" to "SHOPPING",
        "Events" to "EVENTS",
        "Home" to "HOME",
        "Other" to "OTHER",
    )

    val subcategoryLabels = mapOf(
        "Food" to listOf("Breakfast", "Lunch", "Dinner", "Snacks", "Coffee & tea", "Drinks", "Groceries", "Food delivery"),
        "Travel" to listOf("Flights", "Train tickets", "Bus", "Taxi & rides", "Scooter rental", "Car rental", "Fuel", "Parking", "Tolls"),
        "Stay" to listOf("Hotels", "Villa / homestay", "Hostel", "Accommodation", "Camping"),
        "Shopping" to listOf("Souvenirs", "Gifts", "Clothing", "Essentials"),
        "Events" to listOf("Sightseeing", "Activities", "Tours", "Tickets", "Entertainment", "Adventure"),
        "Home" to listOf("Household supplies", "Maintenance"),
        "Other" to listOf("Travel insurance", "Visa & documents", "Fees", "Miscellaneous"),
    )

    val subcategoryCodes = mapOf(
        "Breakfast" to "TRIP_BREAKFAST",
        "Lunch" to "TRIP_LUNCH",
        "Dinner" to "TRIP_DINNER",
        "Snacks" to "TRIP_SNACKS",
        "Coffee & tea" to "TRIP_COFFEE_TEA",
        "Drinks" to "TRIP_DRINKS",
        "Groceries" to "TRIP_GROCERIES",
        "Food delivery" to "TRIP_FOOD_DELIVERY",
        "Flights" to "TRIP_FLIGHTS",
        "Train tickets" to "TRIP_TRAIN",
        "Bus" to "TRIP_BUS",
        "Taxi & rides" to "TRIP_TAXI",
        "Scooter rental" to "TRIP_SCOOTER",
        "Car rental" to "TRIP_CAR_RENTAL",
        "Fuel" to "TRIP_FUEL",
        "Parking" to "TRIP_PARKING",
        "Tolls" to "TRIP_TOLLS",
        "Hotels" to "TRIP_HOTELS",
        "Villa / homestay" to "TRIP_VILLA",
        "Hostel" to "TRIP_HOSTEL",
        "Accommodation" to "TRIP_ACCOMMODATION",
        "Camping" to "TRIP_CAMPING",
        "Souvenirs" to "TRIP_SOUVENIRS",
        "Gifts" to "TRIP_GIFTS",
        "Clothing" to "TRIP_CLOTHING",
        "Essentials" to "TRIP_ESSENTIALS",
        "Sightseeing" to "TRIP_SIGHTSEEING",
        "Activities" to "TRIP_ACTIVITIES",
        "Tours" to "TRIP_TOURS",
        "Tickets" to "TRIP_TICKETS",
        "Entertainment" to "TRIP_ENTERTAINMENT",
        "Adventure" to "TRIP_ADVENTURE",
        "Household supplies" to "TRIP_HOUSEHOLD",
        "Maintenance" to "TRIP_MAINTENANCE",
        "Travel insurance" to "TRIP_INSURANCE",
        "Visa & documents" to "TRIP_VISA",
        "Fees" to "TRIP_FEES",
        "Miscellaneous" to "TRIP_MISC",
    )

    val actionDescriptions = mapOf(
        "Expense" to "Split a shared cost",
        "Contribute" to "Record money into the group",
        "Settle up" to "Record repayment between travellers",
        "Budget" to "Adjust your travel budget",
        "Itinerary" to "Plan the next activity",
        "Booking" to "Keep reservations together",
        "Transport" to "Save a journey leg",
        "Packing" to "Keep track of essentials",
        "Task" to "Share a responsibility",
        "Poll" to "Decide together",
        "Save place" to "Save a spot to explore",
        "Document" to "Keep your tickets and documents handy",
        "Meeting point" to "Save a contact or meeting point",
        "Traveller" to "Add a traveller to the group",
        "Update" to "Share a travel update",
        "Attendance" to "Record who is joining",
        "Memory" to "Capture a moment from the trip",
        "Milestone" to "Celebrate a little win",
    )

    fun defaultSubcategory(category: String): String =
        subcategoryLabels[category]?.firstOrNull() ?: "Lunch"

    fun categoryCode(label: String): String = categoryCodes[label] ?: "OTHER"

    fun subcategoryCode(label: String): String = subcategoryCodes[label] ?: "TRIP_MISC"

    fun paymentCode(label: String): String = when (label) {
        "Card" -> "CARD"
        "Bank transfer" -> "BANK_TRANSFER"
        "Other" -> "OTHER"
        else -> "CASH"
    }

    fun contributionPaymentCode(label: String): String? = when (label) {
        "Cash" -> "CASH"
        "Card" -> "CARD"
        "Bank transfer" -> "BANK_TRANSFER"
        else -> null
    }

    fun splitStrategy(label: String): String = when (label) {
        "Exact" -> "EXACT"
        "Percentage" -> "PERCENTAGE"
        "Shares" -> "SHARES"
        else -> "EQUAL"
    }

    fun attendanceCode(label: String): String = when (label) {
        "Absent" -> "ABSENT"
        "Maybe" -> "EXPECTED"
        else -> "ATTENDED"
    }

    fun bookingStatus(label: String): String = when (label) {
        "Pending" -> "PLANNED"
        "Cancelled" -> "CANCELLED"
        "Done" -> "COMPLETED"
        else -> "CONFIRMED"
    }

    val paymentLabels = listOf("Cash", "Card", "Bank transfer", "Other")
    val splitLabels = listOf("Equal", "Exact", "Percentage", "Shares")
    val itineraryTypes = listOf("Activity", "Food", "Transport", "Stay", "Experience", "Free time")
    val itineraryStatuses = listOf("Planned", "Done", "Cancelled")
    val bookingTypes = listOf("Hotel", "Flight", "Train", "Bus", "Activity", "Other")
    val bookingStatuses = listOf("Confirmed", "Pending", "Cancelled", "Done")
    val transportModes = listOf("Flight", "Train", "Bus", "Taxi", "Car rental", "Scooter", "Walk", "Other")
    val packingTypes = listOf("Personal", "Shared", "Essentials", "Documents", "Clothing", "Health")
    val packingStatuses = listOf("Planned", "Done")
    val placeTypes = listOf("Beach", "Restaurant", "Café", "Sightseeing", "Activity", "Shopping", "Other")
    val placeStatuses = listOf("Saved", "Visited")
    val documentTypes = listOf("Ticket", "Booking confirmation", "Passport / visa", "Insurance", "Other")
    val meetingTypes = listOf("Emergency contact", "Meeting point", "Accommodation contact")
    val taskStatuses = listOf("Open", "In progress", "Done")
    val attendanceLabels = listOf("Present", "Absent", "Maybe")
}
