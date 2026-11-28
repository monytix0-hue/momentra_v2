package com.example.momentra.ui.shell.business.shared

import com.example.momentra.ui.shell.business.marketing.MarketingClientQuickAddCopy
import com.example.momentra.ui.shell.business.marketing.MarketingOwnQuickAddCopy

/** Short titles / subtitles for marketing Quick Add tiles (V12 hub language). */
object MarketingHubTiles {
    fun title(code: String, fallback: String): String {
        return when (code.trim().uppercase()) {
            "ACTIVITY" -> "Activity"
            "PROGRESS" -> "Progress"
            "SPEND" -> "Spend"
            "PAYMENT" -> "Payment"
            "INVOICE" -> "Invoice"
            "COLLECTION" -> "Collection"
            "BUDGET", "TARGET", "REVISION", "BUDGET_REVISION" -> "Budget"
            "APPROVAL" -> "Approval"
            "UPDATE", "ISSUE" -> "Update"
            "RESULT" -> "Result"
            "HOLD" -> "Hold"
            "TRANSFER" -> "Transfer"
            "REPRINT" -> "Reprint"
            "SALE" -> "Sale"
            "CLIENTS_VENDORS", "VENDORS_CREATORS", "PRINCIPALS" -> "Principals"
            "SERVICES_RATE_CARD", "VENDOR_RATES", "CATALOGUE" -> "Catalogue"
            "CHANNELS_TEAMS" -> "Channels"
            "INVITE", "INVITE_QR" -> "Invite"
            else -> {
                val raw = fallback.trim()
                val stripped = raw.replace(Regex("""^(Add|Record|Request)\s+""", RegexOption.IGNORE_CASE), "")
                stripped.ifBlank { raw.ifBlank { code.ifBlank { "Action" } } }
            }
        }
    }

    fun subtitle(code: String, explicit: String?, own: Boolean): String {
        explicit?.takeIf { it.isNotBlank() }?.let { return it }
        val ownSuffix = MarketingOwnQuickAddCopy.contextSuffix(code)
        val clientSuffix = MarketingClientQuickAddCopy.contextSuffix(code)
        return (if (own) ownSuffix ?: clientSuffix else clientSuffix).orEmpty()
    }

    fun sectionTitle(groupId: String, groupTitle: String, count: Int): String {
        return when (groupId.trim().uppercase()) {
            "CORE" -> "Core actions · $count"
            "SUPPORT", "MANAGEMENT", "SUPPORT_MANAGEMENT" -> "Support & management · $count"
            else -> {
                val base = groupTitle.trim().ifBlank { "Actions" }
                if (base.contains("·")) base else "$base · $count"
            }
        }
    }

    fun sectionTrailing(groupId: String): String =
        if (groupId.trim().equals("CORE", ignoreCase = true)) "Tap to record" else "Role-gated"
}
