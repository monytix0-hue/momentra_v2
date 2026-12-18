package com.example.momentra.ui.business

/** How much of a metric is backed by a projection field. Never a fabricated total. */
enum class StoryMetricCoverage {
    LIVE,
    INSUFFICIENT,
    UNAVAILABLE,
    RESTRICTED,
}

/** Why the page narrative reads the way it does. */
enum class StoryNarrativeKind {
    MEASURED,
    DERIVED,
    REFLECTION,
    INSUFFICIENT,
    UNAVAILABLE,
}

/** Summary keeps the short template. Detailed only lengthens wording; it does not add facts. */
enum class BusinessStoryDetail {
    SUMMARY,
    DETAILED,
}

data class StoryMetric(
    val label: String,
    val value: String,
    val unit: String? = null,
    val coverage: StoryMetricCoverage,
    val sourceRef: String? = null,
)

data class StoryPageModel(
    val index: Int,
    val title: String,
    val eyebrow: String,
    val heroMetric: StoryMetric? = null,
    val cards: List<StoryMetric> = emptyList(),
    val narrative: String,
    val narrativeKind: StoryNarrativeKind,
    val timeline: List<String> = emptyList(),
    val milestones: List<String> = emptyList(),
)

data class BusinessStoryDocument(
    val companyId: String,
    val momentId: String,
    val momentName: String,
    val kind: BusinessStoryKind,
    val periodLabel: String,
    val periodApiCode: String,
    val currencyCode: String,
    val generatedAtIso: String,
    val authorizedUserId: String? = null,
    val pages: List<StoryPageModel>,
    val dataCoverageNotes: List<String>,
    val isLivePreview: Boolean,
    val persistedStoryId: String? = null,
)

/** Save never succeeds inside the client. Only a confirmed id from an approved schema counts. */
sealed interface BusinessStorySaveOutcome {
    data object BlockedPendingSchema : BusinessStorySaveOutcome
    data class Confirmed(val persistedStoryId: String) : BusinessStorySaveOutcome
}
