package com.example.momentra.ui.personal

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.temporal.ChronoUnit

data class PersonalActivityRow(
    val id: String,
    val activityCode: String,
    val title: String,
    val occurredAt: String,
    val typeLabel: String,
    val amountLabel: String? = null,
    val payload: Map<String, String> = emptyMap(),
)

enum class ActivityDomainFilter { All, Money, Lifestyle, Relationships, Future }

enum class ActivityDateFilter { Today, Yesterday, Week, Month, Year }

enum class ActivityKindFilter { Any, Expenses, Experiences, Mood, Learning, Investments, Milestones }

/**
 * HTML V4.5 Activity center: search + type select.
 * NXT-03 / DOCX ch.26 proposed domain/date/kind chips are applied as extra client filters.
 * PMA C-07: those chips are not the HTML Activity center itself.
 */
object PersonalActivityFilters {
    val htmlDomains35: Map<String, List<String>> = mapOf(
        "Money" to listOf("Expense", "Income", "Transfer", "Save money", "Pay bill", "Refund", "Investment", "Adjust balance"),
        "Fitness" to listOf("Workout"),
        "Recovery" to listOf("Sleep", "Recovery", "Meditation"),
        "Time" to listOf("Plan", "Important date"),
        "Growth" to listOf("Learning", "Habit", "Challenge"),
        "People" to listOf("Connection"),
        "Experiences" to listOf("Experience", "Memory", "Reflection", "Milestone", "Mood"),
        "Future" to listOf("Wishlist", "New goal"),
    )

    fun typeOf(row: PersonalActivityRow): String {
        val code = row.activityCode.uppercase()
        val payloadType = row.payload["type"] ?: row.payload["activityType"] ?: row.typeLabel
        return when {
            payloadType.isNotBlank() && payloadType != row.activityCode -> payloadType
            code.contains("EXPENSE") -> "Expense"
            code.contains("INCOME") -> "Income"
            code.contains("TRANSFER") -> "Transfer"
            code.contains("MOOD") -> "Mood"
            code.contains("WORKOUT") || code.contains("MOVEMENT") || code.contains("EXERCISE") -> "Workout"
            code.contains("SLEEP") -> "Sleep"
            code.contains("RECOVERY") -> "Recovery"
            code.contains("LEARNING") -> "Learning"
            code.contains("MILESTONE") -> "Milestone"
            code.contains("INVEST") -> "Investment"
            code.contains("RELATION") || code.contains("CONNECTION") -> "Connection"
            code.contains("LIFESTYLE") || code.contains("EXPERIENCE") -> "Experience"
            code.contains("FUTURE") || code.contains("WISH") || code.contains("GOAL") -> "New goal"
            else -> row.typeLabel.ifBlank { row.activityCode }
        }
    }

    fun matchesHtmlType(row: PersonalActivityRow, typeSelect: String): Boolean {
        if (typeSelect == "All" || typeSelect.isBlank()) return true
        return typeOf(row).equals(typeSelect, ignoreCase = true) ||
            row.activityCode.equals(typeSelect, ignoreCase = true) ||
            row.title.contains(typeSelect, ignoreCase = true)
    }

    fun matchesSearch(row: PersonalActivityRow, query: String): Boolean {
        if (query.isBlank()) return true
        val blob = listOf(row.title, row.activityCode, row.typeLabel, row.occurredAt, row.amountLabel.orEmpty())
            .joinToString(" ")
            .lowercase()
        return blob.contains(query.lowercase())
    }

    fun matchesDomain(row: PersonalActivityRow, domain: ActivityDomainFilter): Boolean {
        if (domain == ActivityDomainFilter.All) return true
        val t = typeOf(row)
        return when (domain) {
            ActivityDomainFilter.All -> true
            ActivityDomainFilter.Money -> htmlDomains35.getValue("Money").any { it.equals(t, true) } ||
                row.activityCode.contains("EXPENSE", true) || row.activityCode.contains("INCOME", true)
            ActivityDomainFilter.Lifestyle -> {
                val life = htmlDomains35.getValue("Fitness") + htmlDomains35.getValue("Recovery") +
                    htmlDomains35.getValue("Experiences")
                life.any { it.equals(t, true) } ||
                    row.activityCode.contains("LIFESTYLE", true) ||
                    row.activityCode.contains("RECOVERY", true) ||
                    row.activityCode.contains("MOOD", true)
            }
            ActivityDomainFilter.Relationships -> t.equals("Connection", true) ||
                row.activityCode.contains("RELATION", true)
            ActivityDomainFilter.Future -> htmlDomains35.getValue("Future").any { it.equals(t, true) } ||
                t.equals("Learning", true) || t.equals("Challenge", true) ||
                row.activityCode.contains("FUTURE", true)
        }
    }

    fun matchesKind(row: PersonalActivityRow, kind: ActivityKindFilter): Boolean {
        if (kind == ActivityKindFilter.Any) return true
        val t = typeOf(row)
        return when (kind) {
            ActivityKindFilter.Any -> true
            ActivityKindFilter.Expenses -> t.equals("Expense", true) || t.equals("Pay bill", true) ||
                row.activityCode.contains("EXPENSE", true)
            ActivityKindFilter.Experiences -> t.equals("Experience", true) ||
                row.activityCode.contains("LIFESTYLE", true)
            ActivityKindFilter.Mood -> t.equals("Mood", true) || row.activityCode.contains("MOOD", true)
            ActivityKindFilter.Learning -> t.equals("Learning", true) || row.activityCode.contains("LEARNING", true)
            ActivityKindFilter.Investments -> t.equals("Investment", true) || row.activityCode.contains("INVEST", true)
            ActivityKindFilter.Milestones -> t.equals("Milestone", true) || row.activityCode.contains("MILESTONE", true)
        }
    }

    fun matchesDate(row: PersonalActivityRow, date: ActivityDateFilter, today: LocalDate = LocalDate.now()): Boolean {
        val day = parseDay(row.occurredAt) ?: return date == ActivityDateFilter.Year
        return when (date) {
            ActivityDateFilter.Today -> day == today
            ActivityDateFilter.Yesterday -> day == today.minusDays(1)
            ActivityDateFilter.Week -> !day.isBefore(today.minusDays(6)) && !day.isAfter(today)
            ActivityDateFilter.Month -> day.year == today.year && day.month == today.month
            ActivityDateFilter.Year -> day.year == today.year
        }
    }

    fun apply(
        rows: List<PersonalActivityRow>,
        search: String,
        typeSelect: String,
        domain: ActivityDomainFilter,
        date: ActivityDateFilter,
        kind: ActivityKindFilter,
        today: LocalDate = LocalDate.now(),
    ): List<PersonalActivityRow> = rows.filter { row ->
        matchesSearch(row, search) &&
            matchesHtmlType(row, typeSelect) &&
            matchesDomain(row, domain) &&
            matchesDate(row, date, today) &&
            matchesKind(row, kind)
    }

    fun parseDay(occurredAt: String): LocalDate? = runCatching {
        when {
            occurredAt.length >= 10 && occurredAt[4] == '-' -> LocalDate.parse(occurredAt.take(10))
            else -> Instant.parse(occurredAt).atZone(ZoneId.systemDefault()).toLocalDate()
        }
    }.getOrNull()

    fun groupingLabel(occurredAt: String, today: LocalDate = LocalDate.now()): String {
        val day = parseDay(occurredAt) ?: return "Earlier"
        val delta = ChronoUnit.DAYS.between(day, today)
        return when (delta) {
            0L -> "Today"
            1L -> "Yesterday"
            else -> day.toString()
        }
    }
}
