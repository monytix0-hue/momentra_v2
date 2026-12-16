package com.example.momentra.ui.personal

/**
 * Dual taxonomy:
 * - DEBUG / HTML visual: Personal V4.5 `cats` / `incomeCats` (Food & Dining …).
 * - Production POST /v1/personal/expenses: backend life areas P1–P8 (taxonomy.generated.ts).
 * These trees are not the same. Production pickers use P-codes required by the live schema.
 */
data class PersonalCategory(
    val code: String,
    val label: String,
    val subcategories: List<PersonalSubcategory>,
)

data class PersonalSubcategory(
    val code: String,
    val label: String,
    val areaCode: String,
)

object PersonalTaxonomy {
    val htmlExpense: Map<String, List<String>> = linkedMapOf(
        "Food & Dining" to listOf("Groceries", "Dining out", "Coffee & tea", "Food delivery", "Snacks", "Drinks"),
        "Home & Living" to listOf("Rent", "Electricity", "Water", "Internet", "Furniture", "Maintenance", "Household supplies"),
        "Transport" to listOf("Fuel", "Taxi & rides", "Public transport", "Parking", "Vehicle service", "Tolls"),
        "Shopping" to listOf("Clothing", "Electronics", "Accessories", "Personal care", "Footwear"),
        "Health & Fitness" to listOf("Gym", "Medicines", "Doctor visits", "Dental care", "Sports equipment", "Supplements", "Wellbeing"),
        "Travel" to listOf("Flights", "Hotels", "Train tickets", "Car rental", "Activities", "Travel insurance", "Visa & documents"),
        "Entertainment" to listOf("Movies", "Music", "Gaming", "Events", "Streaming", "Hobbies"),
        "Education" to listOf("Courses", "Books", "Tuition", "Workshops", "Certifications"),
        "Family & People" to listOf("Gifts", "Childcare", "Family support", "Celebrations", "Pet care", "Donations"),
        "Bills & Services" to listOf("Mobile", "Insurance", "Subscriptions", "Professional fees", "Bank fees", "Taxes"),
        "Work & Career" to listOf("Work equipment", "Software", "Networking", "Professional development", "Workspace"),
        "Other" to listOf("Miscellaneous", "Uncategorised"),
    )

    val htmlIncome: Map<String, List<String>> = linkedMapOf(
        "Employment" to listOf("Salary", "Bonus", "Commission", "Overtime"),
        "Freelance" to listOf("Project payment", "Consulting", "Contract work"),
        "Business income" to listOf("Owner compensation", "Profit distribution"),
        "Rental" to listOf("Residential", "Commercial"),
        "Investment income" to listOf("Interest", "Dividends", "Realised gains"),
        "Gifts & support" to listOf("Gifts", "Allowance", "Family support"),
        "Other income" to listOf("Pension", "Scholarship", "Benefits", "Other"),
    )

    val productionLife: List<PersonalCategory> = listOf(
        cat("P1", "Home & Daily Life", listOf("P1.1" to "Home & Housing", "P1.2" to "Groceries & Essentials", "P1.3" to "Bills & Utilities", "P1.4" to "Daily Mobility", "P1.5" to "Home Maintenance", "P1.6" to "Daily Services")),
        cat("P2", "Family & Care", listOf("P2.1" to "Children", "P2.2" to "Parents & Elders", "P2.3" to "Partner & Family", "P2.4" to "Dependents & Support", "P2.5" to "Pets", "P2.6" to "Family Occasions")),
        cat("P3", "Health & Wellbeing", listOf("P3.1" to "Medical & Treatment", "P3.2" to "Fitness", "P3.3" to "Mental Wellbeing", "P3.4" to "Personal Care", "P3.5" to "Nutrition & Wellness", "P3.6" to "Preventive Care")),
        cat("P4", "Lifestyle & Experiences", listOf("P4.1" to "Travel & Holidays", "P4.2" to "Dining & Going Out", "P4.3" to "Entertainment", "P4.4" to "Hobbies & Interests", "P4.5" to "Events & Experiences", "P4.6" to "Recreation & Social Life")),
        cat("P5", "Shopping & Purchases", listOf("P5.1" to "Fashion & Personal Items", "P5.2" to "Electronics & Gadgets", "P5.3" to "Home Purchases", "P5.4" to "Vehicle & Mobility Purchase", "P5.5" to "Gifts", "P5.6" to "Other Planned Purchases")),
        cat("P6", "Education & Growth", listOf("P6.1" to "Education", "P6.2" to "Courses & Certifications", "P6.3" to "Skills & Learning", "P6.4" to "Career Development", "P6.5" to "Books & Knowledge", "P6.6" to "Personal Development")),
        cat("P7", "Money & Commitments", listOf("P7.1" to "Loans & EMIs", "P7.2" to "Insurance & Protection", "P7.3" to "Savings", "P7.4" to "Investments", "P7.5" to "Taxes & Financial Obligations", "P7.6" to "Recurring Commitments")),
        cat("P8", "Future & Milestones", listOf("P8.1" to "Home Ownership", "P8.2" to "Marriage & Partnership", "P8.3" to "Career Change", "P8.4" to "Major Life Goal", "P8.5" to "Retirement & Long-term Future", "P8.6" to "Life Transition")),
    )

    val htmlCatIcons: Map<String, String> = mapOf(
        "Food & Dining" to "🍴",
        "Home & Living" to "🏠",
        "Transport" to "🚗",
        "Shopping" to "🛍",
        "Health & Fitness" to "♥",
        "Travel" to "✈",
        "Entertainment" to "♫",
        "Education" to "📚",
        "Family & People" to "👥",
        "Bills & Services" to "▤",
        "Work & Career" to "💼",
        "Other" to "◆",
    )

    fun htmlCatsAsCategories(): List<PersonalCategory> =
        htmlExpense.map { (label, subs) ->
            PersonalCategory(
                code = label,
                label = label,
                subcategories = subs.map { PersonalSubcategory(it, it, label) },
            )
        }

    private fun cat(code: String, label: String, subs: List<Pair<String, String>>) =
        PersonalCategory(code, label, subs.map { PersonalSubcategory(it.first, it.second, code) })
}
