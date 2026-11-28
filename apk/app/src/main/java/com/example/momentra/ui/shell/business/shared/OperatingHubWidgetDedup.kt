package com.example.momentra.ui.shell.business.shared

import com.example.momentra.data.api.OperatingBoardSectionDto
import com.example.momentra.data.api.OperatingPulseMetricGroupDto
import com.example.momentra.data.api.OperatingWidgetDto
import com.example.momentra.ui.shell.business.marketing.ClientMarketingViewAll

/**
 * Drops plain `/widgets` summary cards already rendered as rich Pulse metric
 * groups or Moments/Life/Memory board sections.
 *
 * Client and Own marketing compose both lists on Pulse, Moments, Life and Memory.
 * Prefer the rich tile (metrics + View all) and keep any widget with no rich
 * counterpart. AN-P* display codes do **not** equal widget ids (P02 is AN-P04
 * Finance); matching is by widget id (`widgetForPulseGroup` /
 * `widgetIdForBoardSection` / `widgetForSection`) or full display-code equality,
 * never by stripping "AN-".
 *
 * Own-specific Moments widgets `MKT-RESULTS` and `MKT-ATTRIBUTION` are covered
 * when a board section uses those ids or the server code `results` / `attribution`.
 */
object OperatingHubWidgetDedup {
    fun withoutRichTileDuplicates(
        widgets: List<OperatingWidgetDto>,
        typeCode: String?,
        pulseGroups: List<OperatingPulseMetricGroupDto> = emptyList(),
        boardSections: List<OperatingBoardSectionDto> = emptyList(),
    ): List<OperatingWidgetDto> {
        val unique = uniqued(widgets)
        if (pulseGroups.isEmpty() && boardSections.isEmpty()) return unique

        val ids = mutableSetOf<String>()
        val display = mutableSetOf<String>()

        fun noteDisplay(raw: String?) {
            val normalized = raw?.trim()?.uppercase().orEmpty()
            if (normalized.isNotEmpty()) display += normalized
        }

        pulseGroups.forEach { group ->
            ClientMarketingViewAll.widgetForPulseGroup(group.code)?.let { ids += it.uppercase() }
            noteDisplay(pulseDisplayCode(group, typeCode))
        }
        boardSections.forEach { section ->
            (
                widgetIdForBoardSection(section.code)
                    ?: widgetIdForBoardSection(section.displayCode)
                )?.let { ids += it.uppercase() }
            noteDisplay(section.displayCode)
        }

        return unique.filter { widget ->
            if (widget.widgetId.uppercase() in ids) return@filter false
            val code = widgetDisplayCode(widget, typeCode)?.trim()?.uppercase().orEmpty()
            if (code.isNotEmpty() && code in display) return@filter false
            true
        }
    }

    /** Board section code → widget id. Leaves `widgetForSection("MKT-RESULTS")` nil. */
    fun widgetIdForBoardSection(code: String?): String? {
        val raw = code?.trim().orEmpty()
        if (raw.isEmpty()) return null
        ClientMarketingViewAll.widgetForSection(raw)?.let { return it }
        return when (raw.uppercase().replace("_", "-")) {
            "RESULTS", "RESULT", "CAMPAIGN-RESULTS", "MKT-RESULTS" -> "MKT-RESULTS"
            "ATTRIBUTION", "ATTRIBUTED-SALES", "MKT-ATTRIBUTION" -> "MKT-ATTRIBUTION"
            else -> null
        }
    }

    private fun uniqued(widgets: List<OperatingWidgetDto>): List<OperatingWidgetDto> {
        val seen = mutableSetOf<String>()
        return widgets.filter { seen.add(it.widgetId.uppercase()) }
    }

    private fun widgetDisplayCode(widget: OperatingWidgetDto, typeCode: String?): String? = when {
        ClientMarketingHub.isClient(typeCode) ->
            ClientMarketingHub.displayCode(widget.widgetId, widget.displayCode)
        OwnMarketingHub.isOwn(typeCode) ->
            OwnMarketingHub.displayCode(widget.widgetId, widget.displayCode)
        else -> widget.displayCode
    }

    private fun pulseDisplayCode(
        group: OperatingPulseMetricGroupDto,
        typeCode: String?,
    ): String? = when {
        ClientMarketingHub.isClient(typeCode) ->
            ClientMarketingHub.pulseGroupDisplayCode(group.code, group.displayCode)
        OwnMarketingHub.isOwn(typeCode) ->
            OwnMarketingHub.pulseGroupDisplayCode(group.code, group.displayCode)
        else -> group.displayCode
    }
}
