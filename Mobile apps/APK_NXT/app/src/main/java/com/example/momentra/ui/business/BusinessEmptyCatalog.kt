package com.example.momentra.ui.business

import androidx.compose.ui.graphics.Color
import com.example.momentra.ui.shell.ShellDestination

/**
 * Pack authority: momentra_business_empty_states_v3.html (Implementation Pack 02_workspace).
 * Master V1.6 embedded Global V1.3 bizEmpty copy is cross-check only — pack v3 wins on wording.
 */
enum class BusinessEmptyScenario {
    NoCompany,
    NoActiveMoment,
    MomentsUnselected,
}

data class BusinessEmptyTabCopy(
    val eyebrow: String,
    val pageTitle: String,
    val headline: String,
    val body: String,
    val primaryCta: String,
    val art: String,
)

data class BusinessMomentKind(
    val id: String,
    val name: String,
    val shortName: String,
    val title: String,
    val headline: String,
    val accent: Color,
    val icon: String,
    val tasks: List<String>,
    val actions: List<String>,
)

object BusinessEmptyCatalog {
    val kinds: List<BusinessMomentKind> = listOf(
        BusinessMomentKind(
            id = "trading_distribution",
            name = "Trading & Distribution",
            shortName = "Trading",
            title = "Buy. Sell. Grow.",
            headline = "Your next big deal starts here.",
            accent = Color(0xFF79E9BC),
            icon = "truck",
            tasks = listOf("Add your first product", "Add a customer or supplier", "Record your first sale"),
            actions = listOf("Record a sale", "Buy something", "Add product", "Collect money", "Pay someone", "Record expense"),
        ),
        BusinessMomentKind(
            id = "manufacturing_mto",
            name = "Manufacturing & MTO",
            shortName = "Manufacturing",
            title = "Make something great.",
            headline = "Great things are made here.",
            accent = Color(0xFFFFCF71),
            icon = "factory",
            tasks = listOf("Add your materials", "Add a finished product", "Plan your first production"),
            actions = listOf("Plan production", "Start production", "Add material", "Add product", "Record sale", "Record expense"),
        ),
        BusinessMomentKind(
            id = "retail_store",
            name = "Retail Store",
            shortName = "Retail",
            title = "Open for business.",
            headline = "Ready for your first customer?",
            accent = Color(0xFF76D9FA),
            icon = "store",
            tasks = listOf("Add your products", "Set your opening stock", "Make your first sale"),
            actions = listOf("Make a sale", "Add product", "Buy stock", "Update stock", "Return goods", "Record expense"),
        ),
        BusinessMomentKind(
            id = "marketing_campaigns",
            name = "Marketing & Campaigns",
            shortName = "Marketing",
            title = "Make an impact.",
            headline = "Turn ideas into impact.",
            accent = Color(0xFFBCA8FA),
            icon = "megaphone",
            tasks = listOf("Set your campaign goals", "Plan your first creative", "Record your first result"),
            actions = listOf("Add campaign activity", "Plan creative", "Record result", "Add expense", "Add contact", "Set goals"),
        ),
    )

    val pulseNoCompanyTiles = listOf("Money", "Operations", "Growth")

    fun pageTitle(destination: ShellDestination): String =
        if (destination == ShellDestination.Add) "Quick Adds" else destination.name

    fun noCompanyCopy(destination: ShellDestination): BusinessEmptyTabCopy = when (destination) {
        ShellDestination.Pulse -> BusinessEmptyTabCopy(
            eyebrow = "YOUR BUSINESS. YOUR NEXT CHAPTER.",
            pageTitle = "Pulse",
            headline = "Big things start small.",
            body = "From your first sale to your next big milestone. Bring your business together, one Moment at a time.",
            primaryCta = "Let’s get started →",
            art = "growth",
        )
        ShellDestination.Moments -> BusinessEmptyTabCopy(
            eyebrow = "BUSINESS · DAY ONE",
            pageTitle = "Moments",
            headline = "Your next big thing starts here.",
            body = "Create a company to give your business activities a home.",
            primaryCta = "Create your company →",
            art = "layers",
        )
        ShellDestination.Add -> BusinessEmptyTabCopy(
            eyebrow = "BUSINESS · DAY ONE",
            pageTitle = "Quick Adds",
            headline = "Small actions. Big progress.",
            body = "Set up your company before recording sales, expenses or other activities.",
            primaryCta = "Set up your business →",
            art = "plus",
        )
        ShellDestination.Life -> BusinessEmptyTabCopy(
            eyebrow = "BUSINESS · DAY ONE",
            pageTitle = "Life",
            headline = "Make every day count.",
            body = "Your daily business activity will appear here once you start.",
            primaryCta = "Set up your business →",
            art = "life",
        )
        ShellDestination.Memory -> BusinessEmptyTabCopy(
            eyebrow = "BUSINESS · DAY ONE",
            pageTitle = "Memory",
            headline = "Every business has a story.",
            body = "Keep your first sale, milestones and big wins together.",
            primaryCta = "Start your story →",
            art = "memory",
        )
    }

    fun noActiveMomentCopy(destination: ShellDestination): BusinessEmptyTabCopy = when (destination) {
        ShellDestination.Pulse -> BusinessEmptyTabCopy(
            eyebrow = "DAY ONE",
            pageTitle = "Pulse",
            headline = "Let’s get your business moving.",
            body = "What are you working on? Pick a Moment to bring it to life.",
            primaryCta = "Create your first Moment →",
            art = "growth",
        )
        ShellDestination.Moments -> BusinessEmptyTabCopy(
            eyebrow = "BUSINESS · DAY ONE",
            pageTitle = "Moments",
            headline = "Make room for your next big thing.",
            body = "Create your first Moment to organize your business.",
            primaryCta = "Create your first Moment →",
            art = "layers",
        )
        ShellDestination.Add -> BusinessEmptyTabCopy(
            eyebrow = "BUSINESS · DAY ONE",
            pageTitle = "Quick Adds",
            headline = "Small actions. Big progress.",
            body = "Choose a business Moment to unlock relevant Quick Adds.",
            primaryCta = "Create your first Moment →",
            art = "plus",
        )
        ShellDestination.Life -> BusinessEmptyTabCopy(
            eyebrow = "BUSINESS · DAY ONE",
            pageTitle = "Life",
            headline = "A day full of possibilities.",
            body = "Your activity timeline starts with your first Moment.",
            primaryCta = "Create your first Moment →",
            art = "life",
        )
        ShellDestination.Memory -> BusinessEmptyTabCopy(
            eyebrow = "BUSINESS · DAY ONE",
            pageTitle = "Memory",
            headline = "Every business has a story.",
            body = "Your milestones will appear here as your business grows.",
            primaryCta = "Create your first Moment →",
            art = "memory",
        )
    }

    fun unselectedCopy(destination: ShellDestination): BusinessEmptyTabCopy = BusinessEmptyTabCopy(
        eyebrow = "BUSINESS · NO MOMENT SELECTED",
        pageTitle = pageTitle(destination),
        headline = "Choose a Business Moment.",
        body = "Select an existing Moment to see its records and continue where you left off.",
        primaryCta = "Select a Moment",
        art = "layers",
    )

    fun copyFor(destination: ShellDestination, scenario: BusinessEmptyScenario): BusinessEmptyTabCopy =
        when (scenario) {
            BusinessEmptyScenario.NoCompany -> noCompanyCopy(destination)
            BusinessEmptyScenario.NoActiveMoment -> noActiveMomentCopy(destination)
            BusinessEmptyScenario.MomentsUnselected -> unselectedCopy(destination)
        }

    /**
     * @return null when a Moment is selected — active Business hub is out of scope for this pass.
     */
    fun resolveScenario(
        hasCompany: Boolean,
        moments: List<BusinessEmptyMoment>,
        selectedMomentId: String?,
    ): BusinessEmptyScenario? = when {
        !hasCompany -> BusinessEmptyScenario.NoCompany
        moments.isEmpty() -> BusinessEmptyScenario.NoActiveMoment
        selectedMomentId.isNullOrBlank() || moments.none { it.id == selectedMomentId } ->
            BusinessEmptyScenario.MomentsUnselected
        else -> null
    }

    /** Map pack art tokens onto GlobalV11Art kinds already in the registry. */
    fun artKind(art: String): String = when (art) {
        "growth" -> "goal"
        "layers" -> "plan"
        "plus" -> "check"
        "life" -> "living"
        "memory" -> "memory"
        "wallet", "money" -> "money"
        "package" -> "purchase"
        "truck" -> "trip"
        "factory" -> "plan"
        "store" -> "purchase"
        "megaphone" -> "people"
        else -> "goal"
    }

    val pulseTileArts = listOf("money", "purchase", "goal")
}

data class BusinessEmptyMoment(
    val id: String,
    val title: String,
    val detail: String,
)
