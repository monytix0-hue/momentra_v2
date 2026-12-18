package com.example.momentra.ui.group

import com.example.momentra.data.repository.GroupNamedRow
import com.example.momentra.data.repository.GroupWeddingBundle
import com.example.momentra.ui.money.formatGroupedAmount
import com.example.momentra.ui.money.moneyNumber
import com.google.gson.JsonObject

internal fun GroupWeddingBundle.coupleName(): String {
    val prefs = base.setup.setupRoot()?.obj("setupPreferences")
        ?: base.setup.setupRoot()
    return prefs.str("couple")?.takeIf { it.isNotBlank() }
        ?: base.selected?.title
        ?: "Wedding"
}

internal fun GroupWeddingBundle.setupPrefs(): JsonObject? =
    base.setup.setupRoot()?.obj("setupPreferences")

internal fun GroupWeddingBundle.budgetAmount(): String =
    base.budgets.firstOrNull()?.amount ?: "0"

internal fun GroupWeddingBundle.budgetSpent(): String =
    base.budgets.firstOrNull()?.spent ?: "0"

internal fun GroupWeddingBundle.availableBudget(): String {
    val amount = moneyNumber(budgetAmount())
    val spent = moneyNumber(budgetSpent())
    return formatGroupedAmount((amount - spent).coerceAtLeast(0.0).toString())
}

internal fun GroupWeddingBundle.confirmedGuests(): Int =
    kind("guests").count { it.status.equals("Confirmed", true) || it.subtitle.contains("Confirmed", true) }

internal fun GroupWeddingBundle.guestTotal(): Int = kind("guests").size

internal fun GroupWeddingBundle.taskDone(): Int =
    (base.tasks + base.planning).count { it.status.equals("DONE", true) || it.status.equals("Done", true) }

internal fun GroupWeddingBundle.taskTotal(): Int = (base.tasks + base.planning).size

internal fun GroupWeddingBundle.readinessPct(): Int {
    val total = taskTotal()
    if (total == 0) return 0
    return ((taskDone() * 100) / total).coerceIn(0, 100)
}

internal fun GroupWeddingBundle.vendorsBooked(): Int =
    vendors.count { it.status.equals("Confirmed", true) || it.status.equals("Completed", true) }

internal fun GroupWeddingBundle.rowsFor(kind: String): List<GroupNamedRow> = when (kind) {
    "vendors" -> vendors
    "members" -> base.participants
    "expenses" -> base.expenses
    "contributions" -> base.contributions
    "budgets" -> base.budgets.mapIndexed { index, budget ->
        GroupNamedRow(
            id = "budget-$index",
            title = budget.currency.ifBlank { "Budget" },
            subtitle = formatGroupedAmount(budget.amount),
            status = formatGroupedAmount(budget.spent),
        )
    }
    "tasks" -> base.tasks.ifEmpty { base.planning }
    "polls" -> base.polls
    "memories" -> base.memories
    else -> kind(kind)
}

internal fun GroupWeddingBundle.kindCount(kinds: List<String>): Int =
    kinds.sumOf { rowsFor(it).size }

internal fun visibleWeddingError(bundle: GroupWeddingBundle): String? {
    val hidden = setOf(
        "budget HTTP 404",
        "tasks HTTP 404",
        "settlements HTTP 404",
        "actions HTTP 404",
        "story HTTP 404",
        "vendors HTTP 404",
        "wedding-records HTTP 404",
    )
    return bundle.base.errors.firstOrNull { err -> hidden.none { err.equals(it, true) } }
}

internal fun liveWeddingSetup(bundle: GroupWeddingBundle): WeddingSetupDraft {
    val root = bundle.base.setup.setupRoot()
    val prefs = bundle.setupPrefs()
    return WeddingSetupDraft(
        name = bundle.base.selected?.title.orEmpty(),
        couple = prefs.str("couple").orEmpty(),
        tradition = prefs.str("tradition") ?: "Custom",
        start = bundle.base.tripStart(),
        end = bundle.base.tripEnd(),
        zone = root.str("timezone") ?: "Asia/Kolkata",
        creator = prefs.str("creator") ?: "Family or couple",
        ownerName = prefs.str("ownerName").orEmpty().ifBlank {
            bundle.base.participants.firstOrNull()?.title.orEmpty()
        },
        model = prefs.str("model") ?: "Family managed",
        currency = bundle.base.budgets.firstOrNull()?.currency?.ifBlank { null }
            ?: root.str("budgetCurrencyCode")
            ?: "INR",
        budget = bundle.budgetAmount(),
        momentId = bundle.base.selected?.id,
    )
}

private fun JsonObject?.moneyText(key: String): String? =
    this?.get(key)?.takeIf { !it.isJsonNull && it.isJsonPrimitive }?.asString
