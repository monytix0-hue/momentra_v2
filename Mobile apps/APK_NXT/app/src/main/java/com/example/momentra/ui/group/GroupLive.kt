package com.example.momentra.ui.group

import com.example.momentra.data.repository.GroupTripBundle
import com.example.momentra.ui.money.formatGroupedAmount
import com.example.momentra.ui.money.moneyNumber as groupedMoneyNumber
import com.google.gson.JsonObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale
import java.util.TimeZone

private val dayFmt = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply {
    timeZone = TimeZone.getTimeZone("Asia/Kolkata")
}

internal fun JsonObject?.str(key: String): String? =
    this?.get(key)?.takeIf { !it.isJsonNull && it.isJsonPrimitive }?.asString

internal fun JsonObject?.obj(key: String): JsonObject? =
    this?.get(key)?.takeIf { it.isJsonObject }?.asJsonObject

internal fun JsonObject?.setupRoot(): JsonObject? {
    val root = this ?: return null
    return root.obj("payload") ?: root
}

internal fun JsonObject?.destinations(): String {
    val setup = setupRoot() ?: return ""
    setup.str("destinationText")?.takeIf { it.isNotBlank() }?.let { return it }
    val places = setup.get("places")?.takeIf { it.isJsonArray }?.asJsonArray
        ?: setup.obj("setup")?.get("places")?.takeIf { it.isJsonArray }?.asJsonArray
        ?: setup.obj("trip")?.get("places")?.takeIf { it.isJsonArray }?.asJsonArray
    return places?.mapNotNull { el ->
        when {
            el.isJsonPrimitive -> el.asString
            el.isJsonObject -> el.asJsonObject.str("label") ?: el.asJsonObject.str("name")
            else -> null
        }
    }?.joinToString(" · ").orEmpty()
}

internal fun JsonObject?.spentLabel(): String {
    val payload = this?.obj("payload") ?: this ?: return ""
    val totals = payload.get("totals")?.takeIf { it.isJsonArray }?.asJsonArray ?: return ""
    val first = totals.firstOrNull()?.takeIf { it.isJsonObject }?.asJsonObject ?: return ""
    return formatGroupedAmount(first.str("expenseTotal") ?: first.moneyText("expenseTotal"))
}

internal fun GroupTripBundle.tripStart(): String {
    val root = setup.setupRoot()
    return setup.str("startAt")
        ?: root?.str("startAt")
        ?: setup?.obj("trip")?.str("startAt")
        ?: setup?.obj("setup")?.str("startAt")
        ?: ""
}

internal fun GroupTripBundle.tripEnd(): String {
    val root = setup.setupRoot()
    return setup.str("endAt")
        ?: root?.str("endAt")
        ?: setup?.obj("trip")?.str("endAt")
        ?: setup?.obj("setup")?.str("endAt")
        ?: ""
}

internal fun GroupTripBundle.coverKey(): String {
    val root = setup.setupRoot()
    val cover = setup.str("cover")
        ?: root?.str("cover")
        ?: setup?.obj("setup")?.str("cover")
        ?: setup?.obj("trip")?.str("cover")
        ?: root?.obj("setupPreferences")?.str("cover")
    return when (cover?.lowercase()) {
        "city" -> "city"
        "people", "together" -> "people"
        else -> "mountain"
    }
}

internal fun GroupTripBundle.liveDestinations(): List<String> =
    liveSetupDraft().destinations

internal fun GroupTripBundle.tripDayKeys(): List<String> {
    val start = dayKey(tripStart())
    val end = dayKey(tripEnd())
    if (start.length < 10 || end.length < 10 || end < start) return emptyList()
    val out = mutableListOf<String>()
    val cal = Calendar.getInstance(TimeZone.getTimeZone("Asia/Kolkata"))
    val fmt = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply {
        timeZone = TimeZone.getTimeZone("Asia/Kolkata")
    }
    runCatching {
        cal.time = fmt.parse(start) ?: return emptyList()
        val last = fmt.parse(end) ?: return emptyList()
        while (!cal.time.after(last) && out.size < 31) {
            out += fmt.format(cal.time)
            cal.add(Calendar.DATE, 1)
        }
    }
    return out
}

internal fun GroupTripBundle.liveSetupDraft(): GroupSetupDraft {
    val root = setup.setupRoot()
    val dest = setup.destinations().split(" · ").map { it.trim() }.filter { it.isNotBlank() }
    val budget = budgets.firstOrNull()
    val setupBudget = root?.get("budgets")?.takeIf { it.isJsonArray }?.asJsonArray
        ?.firstOrNull()?.takeIf { it.isJsonObject }?.asJsonObject
    return GroupSetupDraft(
        name = selected?.title.orEmpty().ifBlank { root?.str("title").orEmpty() },
        destinations = dest,
        start = dayKey(tripStart()),
        end = dayKey(tripEnd()),
        currency = budget?.currency?.ifBlank { null }
            ?: setupBudget?.str("currencyCode")
            ?: setupBudget?.str("budgetCurrencyCode")
            ?: "INR",
        budget = budget?.amount ?: setupBudget?.moneyText("amount") ?: setupBudget?.moneyText("budgetAmount") ?: "0",
        cover = coverKey(),
        travellers = participants.map { it.title }.filter { it.isNotBlank() },
        momentId = selected?.id,
    )
}

internal fun JsonObject.moneyText(key: String): String? {
    val el = get(key)?.takeIf { !it.isJsonNull && it.isJsonPrimitive } ?: return null
    return el.asString
}

internal fun dayKey(raw: String): String = raw.take(10)

internal fun todayKey(): String = dayFmt.format(Calendar.getInstance(TimeZone.getTimeZone("Asia/Kolkata")).time)

internal fun tripPhase(start: String, end: String, status: String): String {
    val today = todayKey()
    val s = dayKey(start)
    val e = dayKey(end)
    if (status.equals("CANCELLED", true)) return "Cancelled"
    if (status.equals("COMPLETED", true) || (e.isNotBlank() && today > e)) return "After trip"
    if (s.isBlank()) return "Before trip"
    if (today < s) {
        val n = dayDiff(today, s)
        return if (n <= 1) "Final preparation" else "Before trip"
    }
    if (today == s) return "Departure day"
    if (e.isNotBlank() && today == e) return "Return day"
    return "During trip"
}

internal fun phaseHeadline(phase: String): String = when (phase) {
    "After trip" -> "Relive the journey"
    "Before trip" -> "Get trip-ready"
    "Final preparation" -> "Almost time to go"
    "Cancelled" -> "Trip cancelled"
    else -> "Ready for today?"
}

internal fun dayDiff(from: String, to: String): Int {
    return try {
        val a = dayFmt.parse(from)?.time ?: return 0
        val b = dayFmt.parse(to)?.time ?: return 0
        ((b - a) / 86_400_000L).toInt()
    } catch (_: Exception) {
        0
    }
}

internal fun tripDayCount(start: String, end: String): Int {
    val s = dayKey(start)
    val e = dayKey(end)
    if (s.isBlank() || e.isBlank()) return 0
    return (dayDiff(s, e) + 1).coerceAtLeast(0)
}

internal fun tripDayIndex(start: String, end: String): Int {
    val n = tripDayCount(start, end)
    if (n <= 0) return 0
    val today = todayKey()
    val s = dayKey(start)
    if (today < s) return 0
    return (dayDiff(s, today) + 1).coerceIn(1, n)
}

internal fun tripStage(status: String, start: String, end: String): String {
    return when (tripPhase(start, end, status)) {
        "After trip" -> "Completed"
        "Before trip", "Final preparation" -> "Upcoming"
        else -> status.ifBlank { "Ongoing" }.replaceFirstChar { it.uppercase() }
    }
}

internal fun moneyNumber(raw: String?): Double = groupedMoneyNumber(raw)

internal fun formatMoney(amount: Double): String = formatGroupedAmount(amount)

internal fun displayMoney(raw: String?): String = formatGroupedAmount(raw)

internal fun remainingMoney(amount: String, spent: String): String =
    formatMoney((moneyNumber(amount) - moneyNumber(spent)).coerceAtLeast(0.0))

internal fun spentFraction(amount: String, spent: String): Float {
    val total = moneyNumber(amount)
    if (total <= 0.0) return 0f
    return (moneyNumber(spent) / total).toFloat().coerceIn(0f, 1f)
}

internal fun hideMoney(hide: Boolean, value: String): String = if (hide) "Hidden" else displayMoney(value)

internal fun visibleGroupError(bundle: GroupTripBundle): String? {
    val hidden = setOf(
        "budget HTTP 404",
        "tasks HTTP 404",
        "settlements HTTP 404",
        "actions HTTP 404",
        "story HTTP 404",
    )
    return bundle.errors.firstOrNull { err -> hidden.none { err.equals(it, true) } }
}

internal fun packedCount(bundle: GroupTripBundle): Int =
    bundle.packing.count { it.status.equals("DONE", true) }

internal fun itineraryDone(bundle: GroupTripBundle): Int =
    bundle.planning.count { it.status.equals("DONE", true) || it.status.equals("COMPLETED", true) }
