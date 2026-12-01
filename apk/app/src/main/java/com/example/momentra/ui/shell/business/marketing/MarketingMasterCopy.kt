package com.example.momentra.ui.shell.business.marketing

import com.example.momentra.data.api.OperatingMasterDto
import com.example.momentra.data.api.OperatingPriceListDto

/**
 * MKT Client masters copy (Figma `rknfN9EikSCdqmqXogR29o`): Clients & vendors `5:31960` / form
 * `5:32207`, Services & rate card `5:32029` / Create service `5:32390` / Create rate card `5:32521`,
 * Channels & teams `5:32134` / `5:32307`, Invite & QR `5:31876`. Payload keys mirror the server's
 * `MARKETING_MASTER_PAYLOAD_KEYS` (no migration). CLIENT_CAMPAIGN only.
 */
object MarketingMasterCopy {
    const val TAB_CLIENTS_VENDORS = "Clients & vendors"
    const val TAB_SERVICES = "Services & rate card"
    const val TAB_CHANNELS_TEAMS = "Channels & teams"
    const val TAB_INVITE = "Invite & QR"

    enum class Tab(
        val title: String,
        val figmaList: String,
        val figmaForm: String,
        val subtitle: String,
        val note: String,
        val kinds: Set<String>,
    ) {
        ClientsVendors(
            TAB_CLIENTS_VENDORS, "5:31960", "5:32207",
            "Brands · agencies · media vendors",
            "A client is billed; a vendor is paid. Spend picks vendors and invoices pick clients from this list only.",
            setOf("CUSTOMER", "BUYER", "PARTY", "VENDOR", "SUPPLIER"),
        ),
        Services(
            TAB_SERVICES, "5:32029", "5:32390",
            "Retainers · deliverables · rates",
            "A service carries SAC and GST. A rate card prices a service for one client; a posted invoice never rewrites it.",
            setOf("SERVICE"),
        ),
        ChannelsTeams(
            TAB_CHANNELS_TEAMS, "5:32134", "5:32307",
            "Media · pods · people",
            "Channels group spend and results; teams own activities. Neither carries money.",
            setOf("CHANNEL", "STAFF"),
        ),
        Invite(
            TAB_INVITE, "5:31876", "5:31876",
            "Join · people · roles",
            "Invite grants a role and its access. Joining ≠ approval ≠ payment.",
            emptySet(),
        ),
    }

    const val RATE_CARD_FIGMA = "5:32521"

    // region Own Business masters (Figma `5:40128` / `5:40188` / `5:40270` / `5:40327`, forms `5:42093` / `5:42184` / `5:42304`)

    /** Own tab labels — no clients exist on Own (v5.1); rate cards price a vendor. */
    const val OWN_TAB_VENDORS = "Vendors & creators"
    const val OWN_TAB_RATES = "Vendor rates"

    /** Server `MARKETING_PARTY_TYPES` (label → `payload.partyType`). Own parties are always `VENDOR` kind. */
    val OWN_PARTY_TYPES: List<Pair<String, String>> = listOf(
        "Creator" to "CREATOR",
        "Retainer" to "RETAINER",
        "Media" to "MEDIA",
        "Events" to "EVENTS",
        "Content" to "CONTENT",
        "Vendor" to "VENDOR",
    )

    /** Kinds Own lists — client kinds (CUSTOMER / BUYER / PARTY) are hidden (and rejected 403 server-side). */
    val OWN_PARTY_KINDS: Set<String> = setOf("VENDOR", "SUPPLIER")

    fun ownTitle(tab: Tab): String = when (tab) {
        Tab.ClientsVendors -> OWN_TAB_VENDORS
        Tab.Services -> OWN_TAB_RATES
        else -> tab.title
    }

    fun ownFigma(tab: Tab): String = when (tab) {
        Tab.ClientsVendors -> "5:40128"
        Tab.Services -> "5:40188"
        Tab.ChannelsTeams -> "5:40270"
        Tab.Invite -> "5:40327"
    }

    fun ownSubtitle(tab: Tab): String = when (tab) {
        Tab.ClientsVendors -> "Creators · agencies · media vendors"
        Tab.Services -> "What each vendor or creator charges"
        Tab.ChannelsTeams -> tab.subtitle
        Tab.Invite -> tab.subtitle
    }

    fun ownNote(tab: Tab): String = when (tab) {
        Tab.ClientsVendors ->
            "A vendor or creator is paid. Spend picks vendors from this list only. Own campaigns have no clients."
        Tab.Services ->
            "A vendor rate card records what a vendor or creator charges. Spend can reuse it; nothing posts on save."
        Tab.ChannelsTeams -> "Channels carry spend; teams own activities. Neither carries money."
        Tab.Invite -> MarketingOwnQuickAddCopy.INVITE_WHY
    }

    /** Own tab kinds — Services shows no SERVICE masters ("Create service" is hidden on Own). */
    fun ownKinds(tab: Tab): Set<String> = when (tab) {
        Tab.ClientsVendors -> OWN_PARTY_KINDS
        Tab.Services -> emptySet()
        else -> tab.kinds
    }

    fun partyTypeCode(label: String?): String? =
        OWN_PARTY_TYPES.firstOrNull { it.first.equals(label?.trim(), true) || it.second.equals(label?.trim(), true) }?.second

    fun partyTypeLabel(code: String?): String? =
        OWN_PARTY_TYPES.firstOrNull { it.second.equals(code?.trim(), true) }?.first

    /** Own party payload: `partyType` replaces the Client-only clientCode / poNumber / retainerActive keys. */
    fun ownPartyPayload(
        partyType: String?, contactName: String?, phone: String?, email: String?, paymentTerms: String?,
        billingAddress: String?, gstRegistration: String?,
    ): Map<String, Any?> = clean(
        mapOf(
            "partyType" to partyTypeCode(partyType),
            "contactName" to contactName?.trim(),
            "phone" to phone?.trim(),
            "email" to email?.trim(),
            "paymentTerms" to paymentTerms?.trim()?.uppercase()?.replace(' ', '_'),
            "billingAddress" to billingAddress?.trim(),
            "gstRegistration" to gstRegistration,
        ),
    )

    /** Own vendor rate card — `vendorMasterId`, never `clientMasterId` (server 400 `fieldErrors.clientMasterId`). */
    fun ownRateCardPayload(
        vendorMasterId: String?, serviceMasterId: String?, rateUnit: String?, rate: String?,
        minimumFee: String?, retainerMonthly: String?, billingCycle: String?, currency: String = "INR",
    ): Map<String, Any?> = rateCardPayload(null, serviceMasterId, rateUnit, rate, minimumFee, retainerMonthly, billingCycle, currency) +
        clean(mapOf("vendorMasterId" to vendorMasterId))

    /** Client kinds never shown on Own (also strips seeded "… (client)" rows such as "Zest Foods (client)"). */
    fun isClientParty(m: OperatingMasterDto): Boolean =
        m.kind.uppercase() in setOf("CUSTOMER", "BUYER", "PARTY") || m.name.trim().endsWith("(client)", ignoreCase = true)

    fun vendorNameFor(rc: OperatingPriceListDto, masters: List<OperatingMasterDto>): String? {
        val id = rc.payload?.get("vendorMasterId")?.toString() ?: return null
        return masters.firstOrNull { it.id == id }?.name
    }

    /** Own vendor-rate validation (local; server mirrors with `fieldErrors`). */
    fun validateOwnRate(name: String, vendorMasterId: String?, rate: String, validFrom: String): Map<String, String> = buildMap {
        if (name.isBlank()) put("name", "Name is required.")
        if (vendorMasterId.isNullOrBlank()) put("vendorMasterId", "Choose the vendor or creator this rate prices.")
        if (MarketingClientDrafts.cleanAmount(rate) == null) put("rate", "Rate is required.")
        if (!Regex("""\d{4}-\d{2}-\d{2}""").matches(validFrom)) put("validFrom", "Use YYYY-MM-DD.")
    }

    // endregion

    val PARTY_TYPES = listOf("Client", "Vendor")
    val PAYMENT_TERMS = listOf("Due on receipt", "NET 15", "NET 30", "NET 45")
    val GST_REGISTRATIONS = listOf("Registered" to "REGISTERED", "Unregistered" to "UNREGISTERED", "Composition" to "COMPOSITION", "Not sure" to "NOT_SURE")
    val SERVICE_CATEGORIES = listOf("Retainer", "Project", "Content", "Media", "Strategy")
    /** Server `MARKETING_RATE_UNITS`. */
    val RATE_UNITS = listOf("HOUR", "DAY", "DELIVERABLE", "MONTH", "RETAINER", "FIXED")
    val BILLING_CYCLES = listOf("Monthly", "Quarterly", "One-time")
    /** v6: twelve channel families (roll-up only — persist detailed channel IDs). */
    val CHANNEL_GROUPS = MarketingTaxonomy.CHANNEL_FAMILIES
    val TEAM_TYPES = listOf("Channel", "Team member")

    fun tabForLabel(label: String?): Tab {
        val k = label.orEmpty().trim().lowercase()
        return when {
            k.contains("invite") || k.contains("qr") || k == "people" -> Tab.Invite
            k.contains("service") || k.contains("rate") || k.contains("catalogue") -> Tab.Services
            k.contains("channel") || k.contains("team") -> Tab.ChannelsTeams
            else -> Tab.ClientsVendors
        }
    }

    /** Client hub support tile → masters tab label (null = not a masters tile). */
    fun tabForTile(code: String?): String? = when (code?.trim()?.uppercase()) {
        "CLIENTS_VENDORS" -> TAB_CLIENTS_VENDORS
        "SERVICES_RATE_CARD" -> TAB_SERVICES
        "CHANNELS_TEAMS" -> TAB_CHANNELS_TEAMS
        "INVITE_QR" -> TAB_INVITE
        else -> null
    }

    fun partyKind(type: String): String = if (type.equals("Vendor", true)) "VENDOR" else "CUSTOMER"
    fun channelTeamKind(type: String): String = if (type.equals("Channel", true)) "CHANNEL" else "STAFF"

    fun partyLabel(master: OperatingMasterDto): String = when (master.kind.uppercase()) {
        "VENDOR", "SUPPLIER" -> "Vendor"
        else -> "Client"
    }

    fun isRateCard(list: OperatingPriceListDto): Boolean {
        val flag = list.payload?.get("rateCard")
        return flag == true || flag?.toString().equals("true", true)
    }

    private fun clean(map: Map<String, Any?>): Map<String, Any?> =
        map.filterValues { it != null && !(it is String && it.isBlank()) }

    fun partyPayload(
        contactName: String?, phone: String?, email: String?, paymentTerms: String?,
        billingAddress: String?, gstRegistration: String?, clientCode: String?, poNumber: String?,
        retainerActive: Boolean?,
    ): Map<String, Any?> = clean(
        mapOf(
            "contactName" to contactName?.trim(),
            "phone" to phone?.trim(),
            "email" to email?.trim(),
            "paymentTerms" to paymentTerms?.trim()?.uppercase()?.replace(' ', '_'),
            "billingAddress" to billingAddress?.trim(),
            "gstRegistration" to gstRegistration,
            "clientCode" to clientCode?.trim(),
            "poNumber" to poNumber?.trim(),
            "retainerActive" to retainerActive,
        ),
    )

    fun servicePayload(category: String?, rateUnit: String?, deliverableType: String?, sacCode: String?): Map<String, Any?> = clean(
        mapOf(
            "serviceCategory" to category?.trim()?.uppercase(),
            "defaultRateUnit" to rateUnit,
            "deliverableType" to deliverableType?.trim(),
            "sacCode" to sacCode?.trim(),
        ),
    )

    fun channelPayload(group: String?, platform: String?, primaryMetric: String?): Map<String, Any?> {
        val family = group?.let { MarketingTaxonomy.familyCode(it) }
        return clean(
            mapOf(
                "channelGroup" to family,
                "channelFamily" to family,
                "platform" to platform?.trim(),
                "primaryMetric" to primaryMetric?.trim()?.uppercase(),
                "defaultUnit" to primaryMetric?.let { MarketingClientQuickAddCopy.metricUnit(it) },
            ),
        )
    }

    fun rateCardPayload(
        clientMasterId: String?, serviceMasterId: String?, rateUnit: String?, rate: String?,
        minimumFee: String?, retainerMonthly: String?, billingCycle: String?, currency: String = "INR",
    ): Map<String, Any?> = clean(
        mapOf(
            "rateCard" to true,
            "clientMasterId" to clientMasterId,
            "serviceMasterId" to serviceMasterId,
            "rateUnit" to rateUnit,
            "rate" to MarketingClientDrafts.cleanAmount(rate),
            "minimumFee" to MarketingClientDrafts.cleanAmount(minimumFee),
            "retainerMonthly" to MarketingClientDrafts.cleanAmount(retainerMonthly),
            "currency" to currency,
            "billingCycle" to billingCycle?.trim()?.uppercase()?.replace('-', '_')?.replace(' ', '_'),
        ),
    )

    private val uuid = Regex("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")
    /** Only table-backed masters (uuid ids) can be referenced from a price-list line. */
    fun isTableId(id: String?): Boolean = id != null && uuid.matches(id)
}
