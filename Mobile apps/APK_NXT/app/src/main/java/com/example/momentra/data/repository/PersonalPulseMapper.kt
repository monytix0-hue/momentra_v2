package com.example.momentra.data.repository

import com.example.momentra.ui.personal.PersonalActivityFilters
import com.example.momentra.ui.personal.PersonalActivityRow
import java.time.LocalDate

object PersonalPulseMapper {
    fun workoutMinutesToday(rows: List<PersonalActivityRow>, today: LocalDate = LocalDate.now()): Int =
        rows.filter { PersonalActivityFilters.parseDay(it.occurredAt) == today }
            .filter { PersonalActivityFilters.typeOf(it).equals("Workout", true) }
            .sumOf { durationMinutes(it) ?: 0 }

    fun sleepMinutesToday(rows: List<PersonalActivityRow>, today: LocalDate = LocalDate.now()): Int? {
        val sleep = rows.filter { PersonalActivityFilters.parseDay(it.occurredAt) == today }
            .filter { PersonalActivityFilters.typeOf(it).equals("Sleep", true) }
        if (sleep.isEmpty()) return null
        val minutes = sleep.mapNotNull { durationMinutes(it) }
        return if (minutes.isEmpty()) null else minutes.sum()
    }

    fun comingUp(rows: List<PersonalActivityRow>, today: LocalDate = LocalDate.now()): Pair<String, String> {
        val upcoming = rows.mapNotNull { row ->
            val type = PersonalActivityFilters.typeOf(row)
            if (type != "Plan" && type != "Important date") return@mapNotNull null
            val day = PersonalActivityFilters.parseDay(row.occurredAt) ?: return@mapNotNull null
            if (day.isBefore(today)) return@mapNotNull null
            Triple(day, row.title.ifBlank { type }, day.toString())
        }.sortedBy { it.first }
        val first = upcoming.firstOrNull() ?: return "Make a little plan" to "Nothing scheduled"
        return first.second to first.third
    }

    fun todayActivity(rows: List<PersonalActivityRow>, today: LocalDate = LocalDate.now()): List<String> =
        rows.filter { PersonalActivityFilters.parseDay(it.occurredAt) == today }
            .map { "${PersonalActivityFilters.typeOf(it)} · ${it.title}" }

    fun durationMinutes(row: PersonalActivityRow): Int? {
        val keys = listOf("durationMinutes", "duration", "minutes", "sleepMinutes", "workoutMinutes")
        for (key in keys) {
            val raw = row.payload[key]?.filter { it.isDigit() || it == '.' } ?: continue
            raw.toDoubleOrNull()?.toInt()?.let { if (it >= 0) return it }
        }
        return null
    }

    fun lifePeriodRows(rows: List<PersonalActivityRow>, period: String, today: LocalDate = LocalDate.now()): List<PersonalActivityRow> {
        val filter = when (period) {
            "Today" -> com.example.momentra.ui.personal.ActivityDateFilter.Today
            "Week" -> com.example.momentra.ui.personal.ActivityDateFilter.Week
            "Year" -> com.example.momentra.ui.personal.ActivityDateFilter.Year
            else -> com.example.momentra.ui.personal.ActivityDateFilter.Month
        }
        return rows.filter { PersonalActivityFilters.matchesDate(it, filter, today) }
    }

    fun pluralCount(n: Int, singular: String, plural: String, empty: String): String = when (n) {
        0 -> empty
        1 -> "1 $singular"
        else -> "$n $plural"
    }

    fun durationLabel(minutes: Int?): String {
        if (minutes == null) return "No record"
        return "${minutes / 60}h ${minutes % 60}m"
    }
}
