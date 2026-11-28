package com.example.momentra.ui.shell.business.shared

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.TradingStoryChartDto
import com.example.momentra.ui.theme.PlusJakartaSans
import kotlin.math.roundToInt

/**
 * Story v3 copy / period / chart flavor. [DEFAULT] reproduces the Trading / Distribution /
 * Client Marketing copy exactly; [MARKETING_OWN] is the Own Business campaign story
 * (`mode = marketing_own`): "invested" hero, no SINCE_BEGINNING, RING on P3, no revenue words.
 */
data class StoryFlavor(
    val key: String,
    /** Thumb caption under the hero amount (`"$heroCaption · $month"`). */
    val heroCaption: String,
    /** Config subtitle; `{period}` is replaced with the period label. */
    val readyLine: String,
    val composingLine: String,
    val emptyBody: String,
    val emptyRows: List<String>,
    val footer: String,
    /** Share line verb after the amount; null keeps `amount — hero.label`. */
    val shareVerb: String?,
    /** Filter period chips by server `allowedPeriods` (Own only — others keep every chip). */
    val filterPeriods: Boolean,
    /** Render `chart.kind == RING` on story pages. */
    val ringChart: Boolean,
) {
    fun ready(periodLabel: String): String = readyLine.replace("{period}", periodLabel)
    fun empty(periodLabel: String): String = emptyBody.replace("{period}", periodLabel)

    /** Share sheet body. */
    fun shareText(name: String, periodLabel: String, amount: String?, heroLabel: String?): String =
        if (shareVerb == null) {
            "$name · $periodLabel · 8 slides\n${amount ?: "Business Story"} — ${heroLabel ?: "Story"}\nRecorded activity only."
        } else {
            "$name · $periodLabel · 8 slides\n${amount?.let { "$it $shareVerb" } ?: "Business Story"}\nRecorded activity only."
        }

    /**
     * Visible period chips. Own: intersect with server `allowedPeriods` (never SINCE_BEGINNING);
     * an empty / unknown server list keeps every local chip (minus SINCE_BEGINNING).
     */
    fun periods(all: List<Pair<String, String>>, allowed: List<String>?): List<Pair<String, String>> {
        if (!filterPeriods) return all
        val base = all.filterNot { it.second.equals(SINCE_BEGINNING, true) }
        val allow = allowed.orEmpty().map { it.trim().uppercase() }.filter { it != SINCE_BEGINNING }.toSet()
        if (allow.isEmpty()) return base
        val kept = base.filter { it.second.uppercase() in allow }
        return kept.ifEmpty { base }
    }

    companion object {
        const val SINCE_BEGINNING = "SINCE_BEGINNING"

        val STORY_PERIOD_CHIPS: List<Pair<String, String>> = listOf(
            "This week" to "THIS_WEEK",
            "This month" to "THIS_MONTH",
            "Last month" to "LAST_MONTH",
            "Quarter" to "QUARTER",
            "Year" to "YEAR",
            "Custom" to "CUSTOM",
        )

        val DEFAULT = StoryFlavor(
            key = "default",
            heroCaption = "net sales",
            readyLine = "Your {period} story is ready to compose",
            composingLine = "Replaying stock & orders…",
            emptyBody = "We found no reconciled trades for {period}. We won’t show zeros for data we don’t have.",
            emptyRows = listOf("Trades", "Revenue", "Payouts"),
            footer = "Every page is built from recorded activity (M01–M18). Nothing is estimated.",
            shareVerb = null,
            filterPeriods = false,
            ringChart = false,
        )

        /** Own Business campaign story (Figma Own story frames; indigo `#6366F1` chrome). */
        val MARKETING_OWN = StoryFlavor(
            key = "marketing_own",
            heroCaption = "invested · own campaigns",
            readyLine = "Your own-campaign story is ready to compose",
            composingLine = "Replaying campaigns & deliverables…",
            emptyBody = "We found no recorded spend or results for {period}. We won’t show zeros for data we don’t have.",
            emptyRows = listOf("Spend", "Enquiries", "Vendor bills"),
            footer = "Every page is built from recorded spend, deliverables and observed results. Attributed sales are observed, never booked. Nothing is estimated.",
            shareVerb = "invested",
            filterPeriods = true,
            ringChart = true,
        )

        /** Standard Production Story (Forge & Form, mode = manufacturing_standard). */
        val MANUFACTURING_STANDARD = StoryFlavor(
            key = "manufacturing_standard",
            heroCaption = "net sales",
            readyLine = "Your plant story is ready to compose",
            composingLine = "Replaying plant output & orders…",
            emptyBody = "We found no recorded plant activity for {period}. We won’t show zeros for data we don’t have.",
            emptyRows = listOf("Production", "Orders", "Deliveries"),
            footer = "Every page is built from recorded plant activity. Nothing is estimated.",
            shareVerb = null,
            filterPeriods = false,
            ringChart = true,
        )

        /** Made-to-Order Story (Zinc & Copper, mode = manufacturing_mto). */
        val MANUFACTURING_MTO = StoryFlavor(
            key = "manufacturing_mto",
            heroCaption = "invoiced on orders",
            readyLine = "Your job-order story is ready to compose",
            composingLine = "Replaying jobs, quotes & invoices…",
            emptyBody = "We found no recorded job activity for {period}. We won’t show zeros for data we don’t have.",
            emptyRows = listOf("Quotes", "Jobs", "Invoices"),
            footer = "Quote & order ≠ revenue. Production alone posts no money. Every page is built from recorded job activity.",
            shareVerb = null,
            filterPeriods = false,
            ringChart = true,
        )

        /** Harbor Mart Retail Story (mode = retail). Rose on #0B0A1F; watermark rtl-v3 is server-issued. */
        val RETAIL = StoryFlavor(
            key = "retail",
            heroCaption = "Net sales",
            readyLine = "Your {period} retail story is ready to compose",
            composingLine = "Replaying stock, sales & collections…",
            emptyBody = "We found no recorded store activity for {period}. We won’t show zeros for data we don’t have.",
            emptyRows = listOf("Sales", "Stock", "Collections"),
            footer = "Every page is built from recorded store activity. Nothing is estimated.",
            shareVerb = "Net sales",
            filterPeriods = false,
            ringChart = true,
        )

        /** Spice Route Restaurant Story (mode = restaurant). Ember #EA580C; watermark rst-v3 is server-issued. */
        val RESTAURANT = StoryFlavor(
            key = "restaurant",
            heroCaption = "Net sales",
            readyLine = "Your {period} restaurant story is ready to compose",
            composingLine = "Replaying covers, tickets & collections…",
            emptyBody = "We found no recorded restaurant activity for {period}. We won’t show zeros for data we don’t have.",
            emptyRows = listOf("Sales", "Tickets", "Collections"),
            footer = "Every page is built from recorded restaurant activity. Nothing is estimated.",
            shareVerb = "Net sales",
            filterPeriods = true,
            ringChart = true,
        )

        /** BrightCare Consumer Services Story (mode = consumer). Teal #0D9488 / lime #84CC16 on #042F2E; watermark svc-v3 is server-issued. */
        val CONSUMER = StoryFlavor(
            key = "consumer",
            heroCaption = "Net sales",
            readyLine = "Your {period} service story is ready to compose",
            composingLine = "Replaying bookings, charges & collections…",
            emptyBody = "We found no recorded service activity for {period}. We won’t show zeros for data we don’t have.",
            emptyRows = listOf("Charges", "Bookings", "Collections"),
            footer = "Every page is built from recorded service activity. Booking and completion are never revenue. Nothing is estimated.",
            shareVerb = "Net sales",
            filterPeriods = true,
            ringChart = true,
        )
    }
}

/** Pure ring model for a story `chart` (`kind = RING`, `unit = PERCENT`). */
data class StoryRingChartModel(
    /** 0f…1f sweep; null when the server value is unavailable. */
    val fraction: Float?,
    val center: String,
    val label: String?,
    val caption: String?,
) {
    companion object {
        fun from(chart: TradingStoryChartDto?): StoryRingChartModel? {
            if (chart == null || !chart.kind.equals("RING", true)) return null
            val max = chart.max?.takeIf { it > 0 } ?: 100.0
            val v = chart.value
            val fraction = v?.let { (it / max).coerceIn(0.0, 1.0).toFloat() }
            val center = when {
                v == null -> "—"
                chart.unit.equals("PERCENT", true) || chart.unit == null -> "${((v / max) * 100).roundToInt()}%"
                else -> v.roundToInt().toString()
            }
            return StoryRingChartModel(fraction, center, chart.label?.takeIf { it.isNotBlank() }, chart.caption?.takeIf { it.isNotBlank() })
        }
    }
}

@Composable
internal fun StoryRingChart(model: StoryRingChartModel, accent: Color, ink: Color, muted: Color) {
    Row(Modifier.fillMaxWidth().padding(top = 14.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(112.dp), contentAlignment = Alignment.Center) {
            Canvas(Modifier.size(112.dp)) {
                val stroke = 12.dp.toPx()
                val inset = stroke / 2
                val arcSize = androidx.compose.ui.geometry.Size(size.width - stroke, size.height - stroke)
                val topLeft = androidx.compose.ui.geometry.Offset(inset, inset)
                drawArc(Color.White.copy(alpha = 0.10f), -90f, 360f, false, topLeft, arcSize, style = Stroke(stroke))
                model.fraction?.let { f ->
                    drawArc(accent, -90f, 360f * f, false, topLeft, arcSize, style = Stroke(stroke, cap = StrokeCap.Round))
                }
            }
            Text(model.center, color = ink, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 24.sp)
        }
        Spacer(Modifier.width(16.dp))
        Column(Modifier.weight(1f)) {
            model.label?.let { Text(it, color = ink, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 15.sp) }
            model.caption?.let { Text(it, color = muted, fontFamily = PlusJakartaSans, fontSize = 13.sp) }
        }
    }
}
