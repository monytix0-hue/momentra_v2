package com.example.momentra.ui.shell.business.marketing

/** Marketing Campaigns v6 lifecycle + channel-family catalog (mirrors backend marketing-taxonomy.ts). */
object MarketingTaxonomy {
    val LIFECYCLE_STAGES = listOf("Plan", "Create", "Prepare", "Execute", "Measure", "Optimize", "Review")

    val ACTIVITY_SCOPES = listOf("Campaign", "Channel")

    val CHANNEL_FAMILIES = listOf(
        "Social Media",
        "Search Marketing",
        "Digital Advertising",
        "Website & Landing Pages",
        "Direct Communication",
        "Influencers & Partnerships",
        "Print Media",
        "Outdoor Advertising",
        "Broadcast Media",
        "Events & Activations",
        "Public Relations",
        "Other / Custom",
    )

    val OPERATIONAL_ACTIONS = listOf(
        "Creative", "Publish", "Booking", "Event", "Outreach", "Research", "Reporting", "Other",
    )

    fun stageCode(label: String): String = when (label.trim().uppercase()) {
        "PLAN", "ATY-01" -> "PLAN"
        "CREATE", "ATY-02" -> "CREATE"
        "PREPARE", "ATY-03" -> "PREPARE"
        "EXECUTE", "ATY-04" -> "EXECUTE"
        "MEASURE", "ATY-05" -> "MEASURE"
        "OPTIMIZE", "ATY-06" -> "OPTIMIZE"
        "REVIEW", "ATY-07" -> "REVIEW"
        else -> label.uppercase()
    }

    fun scopeCode(label: String): String {
        val v = label.trim().uppercase()
        return if (v.startsWith("CHANNEL")) "CHANNEL" else "CAMPAIGN"
    }

    fun familyCode(label: String): String = when (label.trim().lowercase()) {
        "social media", "social", "ch-01" -> "SOCIAL"
        "search marketing", "search", "ch-02" -> "SEARCH"
        "digital advertising", "digital_ads", "ch-03" -> "DIGITAL_ADS"
        "website & landing pages", "website", "ch-04" -> "WEBSITE"
        "direct communication", "direct", "ch-05" -> "DIRECT"
        "influencers & partnerships", "influencers", "ch-06" -> "INFLUENCERS"
        "print media", "print", "ch-07" -> "PRINT"
        "outdoor advertising", "outdoor", "ch-08" -> "OUTDOOR"
        "broadcast media", "broadcast", "ch-09" -> "BROADCAST"
        "events & activations", "events", "ch-10" -> "EVENTS"
        "public relations", "pr", "ch-11" -> "PR"
        else -> "OTHER"
    }

    fun familyLabel(code: String): String = when (code.uppercase()) {
        "SOCIAL" -> "Social Media"
        "SEARCH" -> "Search Marketing"
        "DIGITAL_ADS" -> "Digital Advertising"
        "WEBSITE" -> "Website & Landing Pages"
        "DIRECT" -> "Direct Communication"
        "INFLUENCERS" -> "Influencers & Partnerships"
        "PRINT" -> "Print Media"
        "OUTDOOR" -> "Outdoor Advertising"
        "BROADCAST" -> "Broadcast Media"
        "EVENTS" -> "Events & Activations"
        "PR" -> "Public Relations"
        else -> "Other / Custom"
    }

    fun stageLabel(code: String): String {
        val c = stageCode(code)
        return LIFECYCLE_STAGES.firstOrNull { stageCode(it) == c } ?: code
    }

    fun suggestion(stage: String, scope: String, family: String?): Pair<String, String> {
        val s = stageCode(stage)
        if (scopeCode(scope) == "CAMPAIGN") {
            return when (s) {
                "PLAN" -> "Define objective, audience, message and targets" to "Research"
                "CREATE" -> "Master creative concept" to "Creative"
                "PREPARE" -> "Assign owners and confirm resources" to "Booking"
                "EXECUTE" -> "Coordinate cross-channel launch" to "Publish"
                "MEASURE" -> "Consolidate compatible results" to "Reporting"
                "OPTIMIZE" -> "Review strategy and propose revisions" to "Other"
                "REVIEW" -> "Final report and lessons" to "Reporting"
                else -> "Custom work" to "Other"
            }
        }
        val f = familyCode(family ?: "OTHER")
        val byStage = MATRIX[f] ?: MATRIX["OTHER"]!!
        return byStage[s] ?: ("Custom work" to "Other")
    }

    fun suggestionNames(stage: String, scope: String, family: String?): List<String> {
        val primary = suggestion(stage, scope, family).first
        return listOf(primary, "Custom")
    }

    private val MATRIX: Map<String, Map<String, Pair<String, String>>> = mapOf(
        "SOCIAL" to mapOf(
            "PLAN" to ("Audience strategy" to "Research"),
            "CREATE" to ("Posts/reels" to "Creative"),
            "PREPARE" to ("Schedule or configure ads" to "Booking"),
            "EXECUTE" to ("Publish or run ads" to "Publish"),
            "MEASURE" to ("Track engagement/leads" to "Reporting"),
            "OPTIMIZE" to ("Refine content/targeting" to "Other"),
            "REVIEW" to ("Review social results" to "Reporting"),
        ),
        "SEARCH" to mapOf(
            "PLAN" to ("Keyword strategy" to "Research"),
            "CREATE" to ("Search copy/content" to "Creative"),
            "PREPARE" to ("Configure tracking or SEO" to "Booking"),
            "EXECUTE" to ("Launch ads/publish SEO pages" to "Publish"),
            "MEASURE" to ("Track conversions/traffic" to "Reporting"),
            "OPTIMIZE" to ("Refine bids/content" to "Other"),
            "REVIEW" to ("Review search results" to "Reporting"),
        ),
        "DIGITAL_ADS" to mapOf(
            "PLAN" to ("Media strategy" to "Research"),
            "CREATE" to ("Ad assets/video" to "Creative"),
            "PREPARE" to ("Configure placements" to "Booking"),
            "EXECUTE" to ("Launch digital ads" to "Publish"),
            "MEASURE" to ("Track impressions/clicks" to "Reporting"),
            "OPTIMIZE" to ("Refine placements" to "Other"),
            "REVIEW" to ("Review ad performance" to "Reporting"),
        ),
        "WEBSITE" to mapOf(
            "PLAN" to ("Conversion journey" to "Research"),
            "CREATE" to ("Page content" to "Creative"),
            "PREPARE" to ("Configure forms/tracking" to "Booking"),
            "EXECUTE" to ("Publish page" to "Publish"),
            "MEASURE" to ("Track visits/conversions" to "Reporting"),
            "OPTIMIZE" to ("Improve conversion" to "Other"),
            "REVIEW" to ("Review website results" to "Reporting"),
        ),
        "DIRECT" to mapOf(
            "PLAN" to ("Audience segments" to "Research"),
            "CREATE" to ("Message/script" to "Creative"),
            "PREPARE" to ("Prepare eligible contact list" to "Booking"),
            "EXECUTE" to ("Send messages/contact" to "Outreach"),
            "MEASURE" to ("Track responses" to "Reporting"),
            "OPTIMIZE" to ("Refine message" to "Other"),
            "REVIEW" to ("Review outreach" to "Reporting"),
        ),
        "INFLUENCERS" to mapOf(
            "PLAN" to ("Partner selection" to "Research"),
            "CREATE" to ("Collaboration brief" to "Creative"),
            "PREPARE" to ("Agree deliverables" to "Booking"),
            "EXECUTE" to ("Launch collaboration" to "Publish"),
            "MEASURE" to ("Track attributed results" to "Reporting"),
            "OPTIMIZE" to ("Refine partnership" to "Other"),
            "REVIEW" to ("Review partner outcomes" to "Reporting"),
        ),
        "PRINT" to mapOf(
            "PLAN" to ("Publication strategy" to "Research"),
            "CREATE" to ("Artwork" to "Creative"),
            "PREPARE" to ("Book placement" to "Booking"),
            "EXECUTE" to ("Publish/distribute" to "Publish"),
            "MEASURE" to ("Track enquiries" to "Reporting"),
            "OPTIMIZE" to ("Revise placement/message" to "Other"),
            "REVIEW" to ("Review print results" to "Reporting"),
        ),
        "OUTDOOR" to mapOf(
            "PLAN" to ("Location strategy" to "Research"),
            "CREATE" to ("Billboard creative" to "Creative"),
            "PREPARE" to ("Book/install readiness" to "Booking"),
            "EXECUTE" to ("Display campaign" to "Publish"),
            "MEASURE" to ("Record measured response" to "Reporting"),
            "OPTIMIZE" to ("Refine location/message" to "Other"),
            "REVIEW" to ("Review outdoor results" to "Reporting"),
        ),
        "BROADCAST" to mapOf(
            "PLAN" to ("Audience strategy" to "Research"),
            "CREATE" to ("Commercial/audio" to "Creative"),
            "PREPARE" to ("Book airtime" to "Booking"),
            "EXECUTE" to ("Broadcast" to "Publish"),
            "MEASURE" to ("Track measured response" to "Reporting"),
            "OPTIMIZE" to ("Adjust frequency" to "Other"),
            "REVIEW" to ("Review broadcast results" to "Reporting"),
        ),
        "EVENTS" to mapOf(
            "PLAN" to ("Event objective" to "Research"),
            "CREATE" to ("Event materials" to "Creative"),
            "PREPARE" to ("Arrange resources" to "Booking"),
            "EXECUTE" to ("Conduct activation" to "Event"),
            "MEASURE" to ("Track attendance/orders" to "Reporting"),
            "OPTIMIZE" to ("Improve format/follow-up" to "Other"),
            "REVIEW" to ("Review event results" to "Reporting"),
        ),
        "PR" to mapOf(
            "PLAN" to ("Communication strategy" to "Research"),
            "CREATE" to ("Press release" to "Creative"),
            "PREPARE" to ("Coordinate media" to "Booking"),
            "EXECUTE" to ("Release/interview" to "Publish"),
            "MEASURE" to ("Track coverage" to "Reporting"),
            "OPTIMIZE" to ("Refine messaging" to "Other"),
            "REVIEW" to ("Review PR results" to "Reporting"),
        ),
        "OTHER" to mapOf(
            "PLAN" to ("Custom plan" to "Research"),
            "CREATE" to ("Custom assets" to "Creative"),
            "PREPARE" to ("Custom preparation" to "Booking"),
            "EXECUTE" to ("Custom execution" to "Other"),
            "MEASURE" to ("Custom measurement" to "Reporting"),
            "OPTIMIZE" to ("Custom improvement" to "Other"),
            "REVIEW" to ("Custom review" to "Reporting"),
        ),
    )
}
