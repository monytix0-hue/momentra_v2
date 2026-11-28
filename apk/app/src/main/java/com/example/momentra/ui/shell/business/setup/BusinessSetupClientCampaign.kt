package com.example.momentra.ui.shell.business.setup

import com.example.momentra.data.api.CompanyMemberDto

/** One company member on the Client Campaign setup People card (Figma 5:33148). Real API data only. */
data class BusinessSetupTeamMember(
    val id: String,
    val name: String,
    val membershipType: String,
    val status: String,
    val isSelf: Boolean,
) {
    val isOwner: Boolean get() = membershipType.equals("OWNER", ignoreCase = true)
    val isPending: Boolean get() = status.equals("INVITED", ignoreCase = true)
    val roleLabel: String get() = BusinessSetupClientCampaign.roleLabel(membershipType)
    val initials: String get() = BusinessSetupClientCampaign.initials(name)
}

/**
 * Pure rules for the Client Campaign setup extras — lockstep with iOS
 * `BusinessSetupClientCampaign`. Every string derives from setup values or company
 * members; when data is missing the caller hides the element.
 */
object BusinessSetupClientCampaign {
    const val TYPE_CODE = "CLIENT_CAMPAIGN"
    const val TYPE_LABEL = "Client Campaign"

    fun applies(code: String): Boolean = code.equals(TYPE_CODE, ignoreCase = true)

    val PAYMENT_TERMS_OPTIONS = listOf("Due on receipt", "Net 7", "Net 15", "Net 30", "Net 45", "Net 60")
    val TAX_RATE_OPTIONS = listOf("GST 18%", "GST 12%", "GST 5%", "GST 0%", "Exempt")

    /** Keys rendered as a dropdown (picker) rather than chips. */
    val DROPDOWN_KEYS = setOf("currency", "paymentTerms", "taxRate")

    /** Trailing badge for a filled field. `v2` (budget revision) has no setup-time source and is never shown. */
    fun badge(key: String, value: String): String? {
        if (value.isBlank()) return null
        return when (key) {
            "clientName" -> "Client only"
            "clientFee" -> "Invoiced"
            "monthlyTarget" -> "Primary"
            else -> null
        }
    }

    fun selectedCountText(pipe: String): String? {
        val count = splitPipe(pipe).size
        return if (count > 0) "$count selected." else null
    }

    fun modeTilesTitle(selectedLabel: String): String = "Business Moment · $selectedLabel (fixed at creation)"

    fun modeSubtitle(values: Map<String, String>): String? {
        val company = values["companyName"].orEmpty().trim()
        val client = values["clientName"].orEmpty().trim()
        return when {
            company.isNotEmpty() && client.isNotEmpty() -> "$company for $client"
            company.isNotEmpty() -> company
            client.isNotEmpty() -> "For $client"
            else -> null
        }
    }

    fun modeInitials(values: Map<String, String>, fallbackTitle: String): String {
        val source = listOf(values["companyName"], values["campaignName"], fallbackTitle)
            .map { it.orEmpty().trim() }
            .firstOrNull { it.isNotEmpty() }
            .orEmpty()
        return initials(source)
    }

    fun members(payload: List<CompanyMemberDto>): List<BusinessSetupTeamMember> =
        payload
            .filter { it.status.uppercase() in setOf("ACTIVE", "INVITED") }
            .map {
                BusinessSetupTeamMember(
                    id = it.membershipId,
                    name = it.displayName.orEmpty().trim(),
                    membershipType = it.membershipType,
                    status = it.status,
                    isSelf = it.isSelf == true,
                )
            }

    fun me(members: List<BusinessSetupTeamMember>): BusinessSetupTeamMember? = members.firstOrNull { it.isSelf }

    fun others(members: List<BusinessSetupTeamMember>): List<BusinessSetupTeamMember> = members.filterNot { it.isSelf }

    fun pendingCount(members: List<BusinessSetupTeamMember>): Int = others(members).count { it.isPending }

    fun teamTitle(companyName: String): String =
        companyName.trim().let { if (it.isEmpty()) "Team" else "Team on $it" }

    fun memberSubtitle(member: BusinessSetupTeamMember): String =
        if (member.isPending) "Invite sent · ${member.roleLabel}" else "Added · ${member.roleLabel}"

    fun noApprovalText(me: BusinessSetupTeamMember?, companyName: String): String? {
        if (me == null || !me.isOwner) return null
        val company = companyName.trim()
        if (company.isEmpty()) return null
        val first = me.name.split(" ").firstOrNull().orEmpty()
        val subject = first.ifEmpty { "You" }
        return "$subject can open $company without a manager. Invite is not approval and not payment."
    }

    fun roleLabel(membershipType: String): String = when (membershipType.uppercase()) {
        "OWNER" -> "Owner"
        "ADMIN" -> "Admin"
        "CONTRACTOR" -> "Contractor"
        "OBSERVER" -> "Observer"
        else -> "Team Member"
    }

    fun momentLine(values: Map<String, String>): String {
        val currency = values["currency"].orEmpty().trim().substringBefore(" · ")
        val start = values["startDate"].orEmpty().trim()
        val end = values["endDate"].orEmpty().trim()
        val parts = mutableListOf(TYPE_LABEL)
        if (currency.isNotEmpty()) parts += currency
        if (start.isNotEmpty()) {
            parts += start
            parts += end.ifEmpty { "Still open" }
        }
        return parts.joinToString(" · ")
    }

    fun channelsLine(values: Map<String, String>): String? {
        val channels = splitPipe(values["channels"].orEmpty())
        return if (channels.isEmpty()) null else "Channels · ${channels.joinToString(", ")}"
    }

    const val PRIVACY_LINE =
        "This stays private to your business. Only the owner can change who has access. Nothing is counted until you start."

    fun readinessLines(values: Map<String, String>): List<String> {
        val lines = mutableListOf<String>()
        val basics = values["campaignName"].orEmpty().isNotBlank() &&
            values["currency"].orEmpty().isNotBlank() &&
            splitPipe(values["channels"].orEmpty()).isNotEmpty()
        if (basics) lines += "Name, currency and channels are set."
        if (hasAmount(values["monthlyBudget"]) && hasAmount(values["monthlyTarget"])) {
            lines += "Budget and target are filled in."
        }
        return lines
    }

    fun isReadyToStart(values: Map<String, String>): Boolean =
        readinessLines(values).size == 2 && values["clientName"].orEmpty().isNotBlank()

    fun initials(raw: String): String =
        raw.split(' ', '·', '&')
            .filter { it.isNotBlank() }
            .take(2)
            .joinToString("") { it.first().uppercase() }

    private fun splitPipe(pipe: String): List<String> = pipe.split("|").map { it.trim() }.filter { it.isNotEmpty() }

    private fun hasAmount(raw: String?): Boolean =
        (BusinessSetupAmountFormatting.plainAmount(raw.orEmpty()).toDoubleOrNull() ?: 0.0) > 0.0
}
