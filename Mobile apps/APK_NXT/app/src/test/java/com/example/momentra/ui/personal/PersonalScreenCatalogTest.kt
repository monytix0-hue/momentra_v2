package com.example.momentra.ui.personal

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate

class PersonalScreenCatalogTest {
    @Test
    fun catalogCoversHtmlPagesAndQuickAdds() {
        assertEquals(5, PersonalScreenCatalog.entries.count { it.kind == "page" && it.id.startsWith("PG-0") })
        assertEquals(29, PersonalScreenCatalog.qaActions.size)
        assertEquals(4, PersonalScreenCatalog.qaFamilies.size)
        assertEquals(18, PersonalScreenCatalog.entries.count { it.kind == "registry-191" })
        assertTrue(PersonalScreenCatalog.byId("PG-01") != null)
        assertTrue(PersonalScreenCatalog.byId("QA-Expense") != null)
        assertTrue(PersonalScreenCatalog.byId("SH-picker34") != null)
        assertTrue(PersonalScreenCatalog.entries.all { it.prototypeSource.isNotBlank() })
    }
}

class PersonalActivityFiltersTest {
    private val today = LocalDate.of(2026, 12, 16)

    private fun row(
        id: String,
        code: String,
        title: String,
        day: String,
        type: String,
    ) = PersonalActivityRow(id, code, title, "${day}T10:00:00Z", type)

    @Test
    fun domainDateAndKindCombineWithSearchAndType() {
        val rows = listOf(
            row("1", "PERSONAL_LIFE_EXPENSE", "Coffee", "2026-12-16", "Expense"),
            row("2", "MOOD", "Calm", "2026-12-15", "Mood"),
            row("3", "WORKOUT", "Run", "2026-12-10", "Workout"),
            row("4", "MILESTONE", "First run", "2026-11-01", "Milestone"),
        )
        val moneyToday = PersonalActivityFilters.apply(
            rows, "", "All", ActivityDomainFilter.Money, ActivityDateFilter.Today, ActivityKindFilter.Expenses, today,
        )
        assertEquals(listOf("Coffee"), moneyToday.map { it.title })

        val moodYesterday = PersonalActivityFilters.apply(
            rows, "calm", "Mood", ActivityDomainFilter.Lifestyle, ActivityDateFilter.Yesterday, ActivityKindFilter.Mood, today,
        )
        assertEquals(listOf("Calm"), moodYesterday.map { it.title })

        val week = PersonalActivityFilters.apply(
            rows, "", "All", ActivityDomainFilter.All, ActivityDateFilter.Week, ActivityKindFilter.Any, today,
        )
        assertEquals(setOf("Coffee", "Calm", "Run"), week.map { it.title }.toSet())
    }

    @Test
    fun groupingLabelsTodayAndYesterday() {
        assertEquals("Today", PersonalActivityFilters.groupingLabel("2026-12-16T08:00:00Z", today))
        assertEquals("Yesterday", PersonalActivityFilters.groupingLabel("2026-12-15T08:00:00Z", today))
    }
}

class PersonalWriteGuardsTest {
    @Test
    fun amountRulesRejectEmptyAndZeroExpense() {
        assertTrue(!amountOk("", false))
        assertTrue(!amountOk("0", false))
        assertTrue(amountOk("0", true))
        assertTrue(amountOk("12.50", false))
        assertTrue(!amountOk("12.50000", false))
        assertTrue(!accountUuidOk(null))
        assertTrue(!accountUuidOk(""))
        assertTrue(!accountUuidOk("fx-bank"))
        assertTrue(accountUuidOk("008e7b98-49cf-4c3d-a582-78a16028a9d5"))
    }
}
