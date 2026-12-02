package com.example.momentra.ui.shell.business.shared

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Color
import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingAttentionDto
import com.example.momentra.data.api.OperatingPaymentDto
import com.example.momentra.data.api.OperatingProjectionDto

object OperatingChromeState {
    var participantNames by mutableStateOf<List<String>>(emptyList())
    var editing by mutableStateOf<OperatingActivityDto?>(null)
    /** Activity row chosen for Edit → opens capture seeded with revisesEventId. */
    var reviseCapture by mutableStateOf<OperatingActivityDto?>(null)
    /** Confirm reverse/void for a posted activity row. */
    var reverseConfirm by mutableStateOf<OperatingActivityDto?>(null)
    /** Master id to open in edit form from Activity / masters deep-link. */
    var mastersEditId by mutableStateOf<String?>(null)
    var settling by mutableStateOf<OperatingPaymentDto?>(null)
    var previewStoryId by mutableStateOf<String?>(null)
    var charging by mutableStateOf<OperatingActivityDto?>(null)
    var quickAddHint by mutableStateOf<String?>(null)
    var record: (suspend (OperatingCaptureDraft) -> Unit)? = null

    /** Memory-tab `Generate business story` sheet (TRD-MEMORY-v12 / DST-MEMORY-v12). */
    var storyConfigOpen by mutableStateOf(false)

    /** Masters sheet tab name, so Quick Add can deep-link into `Create SKU`. */
    var mastersOpen by mutableStateOf<String?>(null)

    /**
     * Parts / Materials / Batch FEFO / Open-orders browser (`MTO-SHEET` / DST-SHEET).
     * Values: `"parts"`, `"materials"`, `"batch"`, `"orders"`.
     */
    var partsBrowserOpen by mutableStateOf<String?>(null)

    /**
     * Consumer Service catalogue browser (`SVC-SHEET · Services browser`).
     * Value is the capture hint the open sheet should absorb (`SERVICE` / `APPOINTMENT`).
     */
    var servicesBrowserOpen by mutableStateOf<String?>(null)

    /**
     * Master chosen in the Parts/Materials/Services browser. Capture sheets consume this on open
     * (name / id / qty defaults); hubs open the matching Quick Add when no capture is up.
     */
    var browserSelection by mutableStateOf<OperatingBrowserSelection?>(null)

    /** True while an `OperatingCaptureSheet` is mounted and can absorb [browserSelection]. */
    var captureOpen by mutableStateOf(false)

    /** `Switch Moment` sheet (TRD-SWITCH 2566:33577). */
    var switchMomentOpen by mutableStateOf(false)

    /** Set by the shell so the Switch Moment sheet can move the selected moment. */
    var onSwitchMoment: ((String) -> Unit)? = null

    /** Bumped after a master write so the open projection reloads. */
    var refresh by mutableStateOf(0)

    /** True while pull-to-refresh is in flight; cleared when [OperatingMomentPage] finishes reload. */
    var pullRefreshing by mutableStateOf(false)

    /**
     * View-all sheet period chip → API `period` query (`this_month` / `last_month` / `custom`).
     * Null keeps the historic unscoped load until the operator taps a chip.
     */
    var periodFilter by mutableStateOf<String?>(null)

    /** ISO dates for `period=custom` (`from` / `to` query params). */
    var periodFrom by mutableStateOf<String?>(null)
    var periodTo by mutableStateOf<String?>(null)

    /** The moment chrome sheets act on; set by `OperatingMomentPage` before rendering. */
    var momentId by mutableStateOf<String?>(null)

    /**
     * Drop sheet/hint chrome that must not leak across tabs or moments.
     * Keeps [quickAddHint] when a pending Quick Add is queued for the current moment so
     * Pulse → CREATE navigation still opens the capture sheet after AppShell remounts.
     */
    fun clearTransientUi() {
        editing = null
        reviseCapture = null
        reverseConfirm = null
        mastersEditId = null
        settling = null
        charging = null
        val keepHint = !momentId.isNullOrBlank() &&
            BusinessMomentFamilyConfig.peekPendingQuickAdd(momentId!!) != null
        if (!keepHint) quickAddHint = null
        previewStoryId = null
        storyConfigOpen = false
        marketingViewAll = null
        mastersOpen = null
        partsBrowserOpen = null
        servicesBrowserOpen = null
        browserSelection = null
        captureOpen = false
        switchMomentOpen = false
        // keep momentId / record / onSwitchMoment / theme colors; period already cleared on momentId
    }

    /** Remap Figma period chip labels onto the operating projection query and reload. */
    fun applySheetPeriod(label: String) {
        when (label) {
            "Last month" -> {
                periodFilter = "last_month"
                periodFrom = null
                periodTo = null
            }
            "Custom range ›" -> {
                periodFilter = "custom"
                val today = java.time.LocalDate.now()
                if (periodFrom.isNullOrBlank()) periodFrom = today.withDayOfYear(1).toString()
                if (periodTo.isNullOrBlank()) periodTo = today.toString()
            }
            else -> {
                periodFilter = "this_month"
                periodFrom = null
                periodTo = null
            }
        }
        refresh += 1
    }

    /** Vertical accent/surface for the shared chrome sheets. */
    var storyAccent by mutableStateOf(Color(0xFF10B981))
    /** Soft / CTA-end accent — Own amber `#F59E0B`; Client violet; else mirrors [storyAccent]. */
    var storyAccentSoft by mutableStateOf(Color(0xFF10B981))
    var storySurface by mutableStateOf(Color(0xFF090D16))
    var storyBorder by mutableStateOf(Color(0xFF1E293B))
    var storyInk by mutableStateOf(Color.White)
    var storyBody by mutableStateOf(Color(0xFF94A3B8))
    var storyInset by mutableStateOf(Color.Black.copy(alpha = 0.25f))
    /** When true, masters / Switch Moment / SKU browser use Dist Figma copy. */
    var distributionChrome by mutableStateOf(false)

    /** When true, masters / story / parts browser use Retail rose Harbor Mart chrome. */
    var retailChrome by mutableStateOf(false)

    /** When true, masters / story / parts browser use Restaurant ember Spice Route chrome. */
    var restaurantChrome by mutableStateOf(false)

    /** BrightCare Consumer Services teal/lime chrome and StoryFlavor.CONSUMER. */
    var consumerChrome by mutableStateOf(false)

    /**
     * When true, chrome sheets use MKT Client (CLIENT_CAMPAIGN) indigo chrome: Marketing masters
     * tabs, story noun "campaign" + `MARKETING_STORY_PAGES`. Never set for OWN_BUSINESS_CAMPAIGN.
     */
    var marketingChrome by mutableStateOf(false)

    /**
     * When true, chrome sheets use MKT Own (OWN_BUSINESS_CAMPAIGN): magenta masters / view-all
     * ("Vendors & creators", "Vendor rates"), indigo `#6366F1` story with the Own flavor.
     * Mutually exclusive with [marketingChrome].
     */
    var ownMarketingChrome by mutableStateOf(false)

    /** STANDARD_PRODUCTION story / view-all chrome (dark `#090D16` + amber `#F59E0B`). */
    var manufacturingStandardChrome by mutableStateOf(false)

    /** MADE_TO_ORDER story / view-all chrome (dark `#090D16` + soft-amber `#FBBF24`→`#F59E0B`). */
    var manufacturingMtoChrome by mutableStateOf(false)

    /** Client view-all sheet widget id (P01…ME04) — `ClientMarketingViewAllSheet`. */
    var marketingViewAll by mutableStateOf<String?>(null)

    fun storyTheme(): OperatingSheetTheme = OperatingSheetTheme(
        accent = storyAccent,
        accentSoft = storyAccentSoft,
        canvas = storySurface,
        surface = storySurface,
        inset = storyInset,
        border = storyBorder,
        ink = storyInk,
        body = storyBody,
        warning = Color(0xFFF59E0B),
        negative = Color(0xFFF87171),
    )
}

fun openOperatingAttention(
    item: OperatingAttentionDto,
    model: OperatingProjectionDto,
    onOpenQuickAdd: (() -> Unit)? = null,
) {
    val sourceId = item.sourceEventId
        ?: if (item.id.startsWith("open-")) item.id.removePrefix("open-") else item.id
    when (item.cta) {
        "collect", "pay" -> {
            model.paymentReadiness.firstOrNull { it.id == sourceId }?.let { OperatingChromeState.settling = it }
        }
        "booking", "approval" -> {
            model.activity.firstOrNull { it.id == sourceId }?.let { OperatingChromeState.editing = it }
        }
        "charge" -> {
            model.activity.firstOrNull { it.id == sourceId }?.let { OperatingChromeState.charging = it }
        }
        "stock", "budget", "shipment", "activity" -> {
            OperatingChromeState.quickAddHint = item.cta
            onOpenQuickAdd?.invoke()
        }
        else -> {
            model.paymentReadiness.firstOrNull { it.id == sourceId }?.let { OperatingChromeState.settling = it }
                ?: model.activity.firstOrNull { it.id == sourceId }?.let { OperatingChromeState.editing = it }
        }
    }
}

fun operatingAttentionCtaLabel(item: OperatingAttentionDto): String = when (item.cta) {
    "collect" -> "Collect"
    "pay" -> "Pay"
    "booking" -> "Update booking"
    "charge" -> "Finalize charge"
    "approval" -> "Review"
    "stock" -> "Review stock"
    "budget" -> "Review budget"
    "activity" -> "Open activity"
    "shipment" -> "Record shipment"
    else -> "Open"
}
