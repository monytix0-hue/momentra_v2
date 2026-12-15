package com.example.momentra.ui.global

import androidx.compose.ui.graphics.Color
import com.example.momentra.ui.theme.MomentraTokens

data class TourFeature(val iconId: String, val title: String, val description: String)

data class TourPage(
    val label: String,
    val title: String,
    val description: String,
    val illustrationId: String,
    val accent: Color,
    val features: List<TourFeature>,
    val educationalNote: String = "Illustrative example — not your actual records.",
)

/** Approved Discover Momentra tour (Global App States V1.4 tourCopy). */
object TourCopy {
    val pages: List<TourPage> = listOf(
        TourPage(
            label = "WHAT IS MOMENTRA?",
            title = "Life happens in moments.",
            description = "Momentra brings the money, plans, people and memories behind each moment into one place.",
            illustrationId = "travel",
            accent = MomentraTokens.Context.Global,
            features = listOf(
                TourFeature("semantic-calendar", "Plan what matters", "Keep dates, tasks and commitments together."),
                TourFeature("semantic-wallet", "Understand the money", "Track spending, contributions and budgets."),
                TourFeature("semantic-heart", "Remember the journey", "See progress and preserve meaningful memories."),
            ),
        ),
        TourPage(
            label = "PERSONAL",
            title = "Make your everyday life easier.",
            description = "Stay on top of your money and the things you want to achieve — without losing sight of daily life.",
            illustrationId = "money",
            accent = MomentraTokens.Context.Personal,
            features = listOf(
                TourFeature("semantic-wallet", "Know where your money goes", "Record expenses, bills and income."),
                TourFeature("semantic-target", "Build toward your goals", "Track savings, habits and milestones."),
                TourFeature("navigation-life", "Make time for yourself", "Keep plans, wellbeing and reminders together."),
            ),
        ),
        TourPage(
            label = "GROUP",
            title = "Good things happen together.",
            description = "Plan a trip, celebrate, share a home or work toward a goal. Everyone sees the parts they’re allowed to access.",
            illustrationId = "travel",
            accent = MomentraTokens.Context.Group,
            features = listOf(
                TourFeature("semantic-calendar", "Organize together", "Dates, bookings, tasks, polls and invitations."),
                TourFeature("semantic-cash", "Share costs fairly", "Split expenses, collect contributions and settle up."),
                TourFeature("semantic-people", "Keep everyone connected", "Experiences, shared living, pursuits and community."),
            ),
        ),
        TourPage(
            label = "BUSINESS",
            title = "Bring your business into focus.",
            description = "Manage your company’s day-to-day work through dedicated Business Moments, with relevant records and progress. Business runtime may be unavailable until activated for your account.",
            illustrationId = "book",
            accent = MomentraTokens.Context.Business,
            features = listOf(
                TourFeature("navigation-moments", "Choose your way of working", "Trading, manufacturing, retail or campaigns."),
                TourFeature("semantic-receipt", "Capture what happens", "Sales, purchases, stock, payments and expenses."),
                TourFeature("navigation-pulse", "See the bigger picture", "Understand operational activity and results."),
            ),
        ),
        TourPage(
            label = "HOW IT WORKS",
            title = "Record once. See the whole picture.",
            description = "Use Quick Adds to record a real activity. Momentra connects that record to the relevant views of your Moment.",
            illustrationId = "sun",
            accent = MomentraTokens.Context.Global,
            features = listOf(
                TourFeature("navigation-add", "One record, not four copies.", "Revisit the same activity from different perspectives without duplicating entry."),
            ),
        ),
        TourPage(
            label = "YOUR JOURNEY",
            title = "Remember how far you’ve come.",
            description = "Look back at progress, milestones and stories from the moments you’ve lived, shared and built.",
            illustrationId = "heart",
            accent = MomentraTokens.Context.Global,
            features = listOf(
                TourFeature("navigation-memory", "Keep a meaningful record", "Notes, achievements and shared memories."),
                TourFeature("semantic-shield", "Your information stays scoped", "Personal stays personal; group and company access follow permissions."),
                TourFeature("navigation-add", "Start simply", "Manual entry first. No bank account connection is needed to start."),
            ),
        ),
    )
}
