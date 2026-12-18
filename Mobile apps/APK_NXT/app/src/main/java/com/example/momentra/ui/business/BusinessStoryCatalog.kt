package com.example.momentra.ui.business

/**
 * Native Business Story kinds. Restaurant and Services are outside Retail scope.
 * Standard manufacturing and make-to-order share [BusinessStoryKind.MANUFACTURING] titles.
 */
enum class BusinessStoryKind {
    TRADING,
    RETAIL,
    MANUFACTURING,
    CLIENT_CAMPAIGN,
    OWN_BUSINESS_CAMPAIGN,
}

object BusinessStoryCatalog {
    fun pageTitles(kind: BusinessStoryKind): List<String> = when (kind) {
        BusinessStoryKind.TRADING -> listOf(
            "The Business Moment",
            "The Business in Motion",
            "The Sales & Order Story",
            "The Money Story",
            "Purchases, Goods & Stock",
            "People & Channels",
            "What Needs Attention",
            "The Story So Far",
        )
        BusinessStoryKind.RETAIL -> listOf(
            "The Business Moment",
            "A Business in Motion",
            "What the Business Earned",
            "Money Moving",
            "The Work Behind It",
            "The People Behind It",
            "What Carries Forward",
            "The Story So Far",
        )
        BusinessStoryKind.MANUFACTURING -> listOf(
            "The Manufacturing Moment",
            "The Period in Motion",
            "What We Made / What We Promised",
            "The Money Story",
            "Materials to Delivery",
            "People Behind Production",
            "What Still Needs Attention",
            "The Story So Far",
        )
        BusinessStoryKind.CLIENT_CAMPAIGN -> listOf(
            "The Campaign We Took On",
            "From Brief to Execution",
            "The Results We Delivered",
            "The Economics of Delivery",
            "Where the Campaign Worked",
            "The People Behind the Campaign",
            "What Remains Open",
            "The Campaign Chapter",
        )
        BusinessStoryKind.OWN_BUSINESS_CAMPAIGN -> listOf(
            "The Growth Moment We Created",
            "Turning Our Plan into Action",
            "The Response We Generated",
            "The Investment Behind Growth",
            "What Connected with Our Audience",
            "The People Who Made It Happen",
            "What Still Needs Attention",
            "What This Campaign Taught Us",
        )
    }

    /**
     * Maps a business moment type to a story kind.
     * Restaurant and Services operating models are rejected for retail — they are not a Retail Story.
     */
    fun resolveKind(momentType: String, operatingModel: String?): BusinessStoryKind {
        val type = momentType.trim().uppercase()
        val model = operatingModel?.trim()?.uppercase().orEmpty()
        val retailish = type.contains("RETAIL") || model == "STORE"
        if (retailish && isRestaurantOrServices(model)) {
            throw IllegalArgumentException("Restaurant and Services are outside Retail Story scope")
        }
        return when {
            type.contains("OWN") && (type.contains("CAMPAIGN") || type.contains("BUSINESS")) ->
                BusinessStoryKind.OWN_BUSINESS_CAMPAIGN
            type.contains("CLIENT") -> BusinessStoryKind.CLIENT_CAMPAIGN
            type.contains("MANUF") -> BusinessStoryKind.MANUFACTURING
            type.contains("RETAIL") -> BusinessStoryKind.RETAIL
            type.contains("TRAD") || type.contains("DISTRIB") -> BusinessStoryKind.TRADING
            model.contains("MANUF") || model == "MTO" || model.contains("MAKE_TO_ORDER") ->
                BusinessStoryKind.MANUFACTURING
            else -> BusinessStoryKind.TRADING
        }
    }

    fun isRestaurantOrServices(operatingModel: String?): Boolean {
        val model = operatingModel?.trim()?.uppercase().orEmpty()
        return model.contains("RESTAURANT") || model.contains("SERVICE")
    }
}
