package com.example.momentra.ui.group

import com.example.momentra.data.repository.GroupMomentCard
import com.example.momentra.ui.shell.ShellDestination

/**
 * Last Master V1.6 Group empty, selector, create, and family setup locators.
 */
object GroupMasterCatalog {
    const val html = "momentra screens/Momentra_Master_Unified_V1_6.html"
    const val emptyKicker = "Your people, your plans"
    const val chooseMoment = "Choose a group moment"
    const val selectorTitle = "Your group moments"
    const val newMoment = "＋ New group moment"
    const val createMoment = "＋ Create a Group Moment"
    const val joinInvite = "Join with invite code / QR"
    const val openMoment = "Open a Group Moment"
    const val createAnother = "Create another Moment"
    const val chooseAnother = "Choose another Group Moment"
    const val findKind = "Find your kind of moment"
    const val availableAfter = "Available after activation"
    const val nothingMissing = "Nothing is missing. Start with a Group Moment."
    const val noActivity = "No group activity yet"
    const val noMemories = "No shared memories yet"
    const val savedSetups = "Saved setups"
    const val myCommunities = "My communities"

    data class EmptyCore(
        val heading: String,
        val title: String,
        val copy: String,
        val art: String,
    )

    fun emptyCore(destination: ShellDestination): EmptyCore = when (destination) {
        ShellDestination.Moments -> EmptyCore("Your Group Moments", "No Group Moments yet.", "Create a shared Moment or join one with an invitation.", "plan")
        ShellDestination.Add -> EmptyCore("Quick Adds", "Choose a Moment first.", "An active Group Moment is required before recording shared expenses, tasks or contributions.", "purchase")
        ShellDestination.Life -> EmptyCore("Life together.", "Nothing to coordinate yet.", "Upcoming activities, tasks and group updates appear once you create or join a Moment.", "plan")
        ShellDestination.Memory -> EmptyCore("Shared memories", "Your shared story starts here.", "Create or join a Moment to collect memories and milestones together.", "memory")
        else -> EmptyCore("Better together.", "Make something happen together.", "Create a trip, plan an event, live together or pursue a shared goal.", "people")
    }

    val familyTiles = listOf(
        Triple("Shared Experiences", "trip", "Experience"),
        Triple("Shared Living", "living", "Living"),
        Triple("Shared Pursuits", "purchase", "Pursuits"),
        Triple("Community", "people", "Community"),
    )

    val addLockedRows = listOf(
        "Expenses" to "money",
        "Contributions" to "money",
        "Plans" to "plan",
        "Memories" to "Memory",
    )

    data class FamilyCard(val id: String, val title: String, val blurb: String, val detail: String, val art: String)

    val createFamilies = listOf(
        FamilyCard("Experience", "Experience", "Plan something together", "Trip · wedding · party · offsite", "trip"),
        FamilyCard("Living", "Living", "Manage everyday life together", "Flatmates · family · co-living", "living"),
        FamilyCard("Pursuits", "Pursuits", "Work towards something together", "Buy · save · achieve", "purchase"),
        FamilyCard("Community", "Community", "Bring people together", "Clubs · neighbourhood · interests", "people"),
    )

    data class TypeCard(val id: String, val title: String, val blurb: String, val art: String, val typeCode: String)

    val experienceTypes = listOf(
        TypeCard("trip", "Trip / vacation", "Plan a journey", "trip", "TRIP"),
        TypeCard("wedding", "Wedding", "Plan your wedding", "people", "WEDDING"),
        TypeCard("experience", "Celebration", "Celebrate together", "party", "HOUSE_PARTY"),
        TypeCard("office", "Team offsite", "Connect your team", "people", "OFFICE_OUTING"),
    )

    val livingTypes = listOf(
        TypeCard("flatmates", "Flatmates", "Share daily life", "living", "FLATMATES"),
        TypeCard("family", "Family", "Share daily life", "living", "FAMILY_HOUSEHOLD"),
        TypeCard("coliving", "Co-living", "Share daily life", "living", "CO_LIVING"),
        TypeCard("custom-living", "Custom Living", "Share daily life", "living", "SHARED_LIVING"),
    )

    val pursuitWorkspaces = listOf(
        TypeCard("group-purchase", "Shared Purchase", "Buy, pool money or share ownership.", "purchase", "GROUP_PURCHASE"),
        TypeCard("pursuit-save", "Shared Goals", "Save, raise funds, build or achieve.", "plan", "SHARED_GOAL"),
    )

    val pursuitTypes = listOf(
        TypeCard("group-purchase", "Buy together", "Friends buying a camera", "purchase", "GROUP_PURCHASE"),
        TypeCard("gift-pool", "Gift pool", "Collect for a special gift", "party", "GIFT_POOL"),
        TypeCard("shared-asset", "Co-own an asset", "Share ownership of equipment", "purchase", "SHARED_ASSET"),
        TypeCard("pursuit-save", "Save together", "Build a shared savings target", "money", "SHARED_GOAL"),
        TypeCard("pursuit-project", "Complete a project", "Build a garden together", "plan", "SHARED_GOAL"),
        TypeCard("pursuit-challenge", "Take a challenge", "Finish 20 reading sessions", "games", "SHARED_GOAL"),
        TypeCard("pursuit-funds", "Raise funds", "Support a defined cause", "money", "SHARED_GOAL"),
        TypeCard("pursuit-custom", "Custom pursuit", "Choose your own outcome", "goal", "SHARED_GOAL"),
    )

    val communityTypes = listOf(
        TypeCard("neighbourhood", "Neighbourhood", "Apartment and local groups", "living", "COMMUNITY_COORDINATION"),
        TypeCard("social", "Friends & social", "Stay connected with friends", "people", "COMMUNITY_COORDINATION"),
        TypeCard("sports", "Sports & fitness", "Tennis or running club", "games", "COMMUNITY_COORDINATION"),
        TypeCard("hobbies", "Hobbies & interests", "Reading, dance, photography", "music", "COMMUNITY_COORDINATION"),
        TypeCard("learning", "Learning", "Study group or alumni network", "plan", "COMMUNITY_COORDINATION"),
        TypeCard("volunteering", "Volunteering", "Organise local service", "people", "COMMUNITY_COORDINATION"),
        TypeCard("clubs", "Clubs & associations", "Cultural and informal groups", "party", "COMMUNITY_COORDINATION"),
        TypeCard("custom", "Custom community", "Your own ongoing group", "goal", "COMMUNITY_COORDINATION"),
    )

    fun typesFor(family: String): List<TypeCard> = when (family) {
        "Living" -> livingTypes
        "Pursuits" -> pursuitWorkspaces
        "Community" -> communityTypes
        else -> experienceTypes
    }

    fun typePickerTitle(family: String): String = when (family) {
        "Pursuits" -> "Shared Pursuits"
        "Community" -> "New community"
        else -> "Choose your ${family.lowercase()}"
    }

    fun typePickerKicker(family: String): String = when (family) {
        "Pursuits" -> "GROUP · PURSUITS"
        "Community" -> "SET UP YOUR COMMUNITY"
        else -> "GROUP · ${family.uppercase()}"
    }

    fun typePickerHeading(family: String): String = when (family) {
        "Pursuits" -> "What are you doing together?"
        "Community" -> "Choose community type"
        else -> "Make it yours"
    }

    fun typePickerCopy(family: String): String = when (family) {
        "Pursuits" -> "Choose purchase or goals."
        "Community" -> "Choose a starting point."
        else -> "Choose a starting point."
    }

    val celebrationTypes = listOf(
        "Rooftop party", "Birthday", "Anniversary", "House party", "Watch party",
        "Festive celebration", "Milestone party", "Reunion", "Custom gathering",
    )
    val celebrationSteps = listOf("What’s the occasion?", "Your people", "Make it happen")
    val celebrationBlurbs = listOf(
        "Start with the little details.",
        "Bring your favorite people together.",
        "Keep it simple. Add more whenever you need.",
    )
    val celebrationArt = listOf("party", "people", "plan")

    val offsiteTypes = listOf(
        "Team outing", "Corporate retreat", "Team building", "Workshop", "Annual meet",
        "Conference", "Strategy meet", "Company celebration", "Custom offsite",
    )
    val offsiteSteps = listOf("Your offsite", "Your people", "Your plan")
    val offsiteBlurbs = listOf("Set the occasion and dates.", "Bring your team together.", "Choose funding and get ready.")
    val offsiteArt = listOf("trip", "people", "plan")
    val offsiteFunds = listOf("Company-sponsored", "Self-funded", "Hybrid")

    val livingSteps = listOf("Your home", "Your people", "Your plan")
    val livingBlurbs = listOf("Choose the way you live.", "Add your household members.", "Keep money and tasks flexible.")
    val livingArt = listOf("living", "people", "money")

    val pursuitModes = listOf("Financial", "Outcome", "Hybrid")
    val communitySteps = listOf("About", "Features", "People", "Review")
    val communityArt = listOf("people", "plan", "people", "memory")
    val communityFeatures = listOf("Activities", "Updates", "Polls", "Attendance", "Issues", "Initiatives", "Resources")
    val communitySchedules = listOf("None", "Daily", "Weekly", "Monthly")

    fun selectorSection(moment: GroupMomentCard): String = when (moment.typeCode.uppercase()) {
        "TRIP", "WEDDING", "HOUSE_PARTY", "OFFICE_OUTING", "SHARED_EXPERIENCE" -> "Shared Experience"
        "FLATMATES", "FAMILY_HOUSEHOLD", "CO_LIVING", "SHARED_LIVING", "SHARED_RENTAL", "COMMUNITY_LIVING", "LIVING" -> "Shared Living"
        "GROUP_PURCHASE", "GIFT_POOL", "SHARED_ASSET", "FAMILY_PURCHASE", "COMMUNITY_PURCHASE", "SHARED_GOAL", "PURCHASE" -> "Shared Pursuits"
        "COMMUNITY_COORDINATION", "COMMUNITY" -> "Community"
        else -> when (moment.family.uppercase()) {
            "SHARED_LIVING" -> "Shared Living"
            "SHARED_PURCHASE", "SHARED_GOAL" -> "Shared Pursuits"
            "COMMUNITY_COORDINATION" -> "Community"
            else -> "Shared Experience"
        }
    }

    fun typeLabel(moment: GroupMomentCard): String = when (moment.typeCode.uppercase()) {
        "TRIP" -> "Trip / Vacation"
        "WEDDING" -> "Wedding"
        "HOUSE_PARTY" -> "Celebration"
        "OFFICE_OUTING" -> "Team offsite"
        "FLATMATES" -> "Flatmates"
        "FAMILY_HOUSEHOLD" -> "Family"
        "CO_LIVING" -> "Co-living"
        "SHARED_LIVING" -> "Shared Living"
        "GROUP_PURCHASE" -> "Group purchase"
        "GIFT_POOL" -> "Gift pool"
        "SHARED_ASSET" -> "Shared asset"
        "SHARED_GOAL" -> "Shared goal"
        "COMMUNITY_COORDINATION" -> "Community"
        else -> moment.typeCode.ifBlank { "Group moment" }
    }

    fun familyTemplate(moment: GroupMomentCard): String = when (moment.typeCode.uppercase()) {
        "WEDDING" -> "wedding"
        "HOUSE_PARTY" -> "celebration"
        "OFFICE_OUTING" -> "offsite"
        "FLATMATES" -> "flatmates"
        "FAMILY_HOUSEHOLD" -> "family"
        "CO_LIVING" -> "coliving"
        "SHARED_LIVING", "SHARED_RENTAL", "COMMUNITY_LIVING" -> "customliving"
        "GROUP_PURCHASE", "GIFT_POOL", "SHARED_ASSET", "FAMILY_PURCHASE", "COMMUNITY_PURCHASE", "PURCHASE", "SHARED_PURCHASE" -> "purchase"
        "SHARED_GOAL" -> "goals"
        "COMMUNITY_COORDINATION", "COMMUNITY" -> "community"
        else -> "customliving"
    }

    fun selectorArt(section: String): String = when (section) {
        "Shared Living" -> "living"
        "Shared Pursuits" -> "purchase"
        "Community" -> "people"
        else -> "trip"
    }
}
