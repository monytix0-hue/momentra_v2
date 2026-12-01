package com.example.momentra.ui.shell.business.marketing

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.OperatingMasterBody
import com.example.momentra.data.api.OperatingMasterDto
import com.example.momentra.data.api.OperatingPriceListBody
import com.example.momentra.data.api.OperatingPriceListDto
import com.example.momentra.data.api.OperatingPriceListLineBody
import com.example.momentra.data.api.OperatingProjectionDto
import com.example.momentra.data.repository.BusinessSliceRepository
import com.example.momentra.ui.shell.business.shared.BusinessInviteQr
import com.example.momentra.ui.shell.business.shared.BusinessInviteRoles
import com.example.momentra.ui.shell.business.shared.InvitePalette
import com.example.momentra.ui.shell.business.shared.OperatingLovOption
import com.example.momentra.ui.shell.business.shared.OperatingMasterContext
import com.example.momentra.ui.shell.business.shared.OperatingSheetTheme
import com.example.momentra.ui.theme.PlusJakartaSans
import kotlinx.coroutines.launch
import java.time.LocalDate

private enum class MkMasterForm { Party, Service, RateCard, ChannelTeam }

/**
 * MKT masters sheet — dispatched from `OperatingMastersSheet` for CLIENT_CAMPAIGN and (with
 * [variant] OWN) OWN_BUSINESS_CAMPAIGN. Own: "Vendors & creators" (partyType, no clients),
 * "Vendor rates" (vendorMasterId, no client / Create service / Output GST), Channels & teams, Invite & QR.
 */
@Composable
internal fun MarketingClientMastersSheet(
    tabLabel: String?,
    model: OperatingProjectionDto,
    context: OperatingMasterContext,
    theme: OperatingSheetTheme,
    onClose: () -> Unit,
    variant: MarketingVariant = MarketingVariant.CLIENT,
) {
    val own = variant.isOwn
    val repo = remember { BusinessSliceRepository() }
    val scope = rememberCoroutineScope()
    var tab by remember(tabLabel) { mutableStateOf(MarketingMasterCopy.tabForLabel(tabLabel)) }
    var refresh by remember { mutableIntStateOf(0) }
    var masters by remember { mutableStateOf<List<OperatingMasterDto>>(emptyList()) }
    var rateCards by remember { mutableStateOf<List<OperatingPriceListDto>>(emptyList()) }
    var loadError by remember { mutableStateOf<String?>(null) }
    var saveError by remember { mutableStateOf<String?>(null) }
    var form by remember(tab) { mutableStateOf<MkMasterForm?>(null) }
    var saving by remember { mutableStateOf(false) }

    // Prefer projection company so invitees don't list/write under their home firm.
    val resolvedCompanyId = model.companyId?.takeIf { it.isNotBlank() } ?: context.companyId

    LaunchedEffect(resolvedCompanyId, refresh) {
        val companyId = resolvedCompanyId ?: return@LaunchedEffect
        repo.listMasters(companyId, momentId = context.momentId).fold(
            onSuccess = { masters = it; loadError = null },
            onFailure = { loadError = it.message ?: "Try again." },
        )
        repo.listPriceLists(companyId, context.momentId).fold(
            onSuccess = { lists -> rateCards = lists.filter { MarketingMasterCopy.isRateCard(it) } },
            onFailure = { if (loadError == null) loadError = it.message },
        )
    }

    val all = remember(masters, model.masters) {
        val seen = masters.map { "${it.kind.uppercase()}|${it.name.lowercase()}" }.toSet()
        masters + model.masters.orEmpty().filterNot { "${it.kind.uppercase()}|${it.name.lowercase()}" in seen }
    }
    val tabKinds = if (own) MarketingMasterCopy.ownKinds(tab) else tab.kinds
    val rows = all.filter { it.kind.uppercase() in tabKinds }
        .filterNot { own && MarketingMasterCopy.isClientParty(it) }
        .sortedBy { it.name.lowercase() }
    val tabTitle: (MarketingMasterCopy.Tab) -> String = { t -> if (own) MarketingMasterCopy.ownTitle(t) else t.title }
    val listEmpty = when (tab) {
        MarketingMasterCopy.Tab.Services -> rows.isEmpty() && rateCards.isEmpty()
        else -> rows.isEmpty()
    }
    val primaryCreate: MkMasterForm? = when (tab) {
        MarketingMasterCopy.Tab.ClientsVendors -> MkMasterForm.Party
        MarketingMasterCopy.Tab.Services -> if (own) MkMasterForm.RateCard else MkMasterForm.Service
        MarketingMasterCopy.Tab.ChannelsTeams -> MkMasterForm.ChannelTeam
        MarketingMasterCopy.Tab.Invite -> null
    }

    fun submit(block: suspend (String) -> Result<*>) {
        val companyId = resolvedCompanyId
        if (companyId == null) {
            saveError = "Masters need a company. This campaign is not attached to one yet."
            return
        }
        saving = true
        scope.launch {
            block(companyId).fold(
                onSuccess = {
                    form = null
                    saveError = null
                    refresh += 1
                    context.onChanged()
                },
                onFailure = { saveError = it.message ?: "Couldn't save." },
            )
            saving = false
        }
    }

    Column(
        Modifier
            .fillMaxWidth()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 18.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        MkSheetHeader(tabTitle(tab), if (own) MarketingMasterCopy.ownSubtitle(tab) else tab.subtitle, theme, onClose)
        MkChips(MarketingMasterCopy.Tab.entries.map(tabTitle), tabTitle(tab), theme) { t ->
            tab = MarketingMasterCopy.Tab.entries.first { tabTitle(it) == t }
        }
        loadError?.let { MkInfoCard("Couldn't load", it, theme, MkUi.Danger) }
        saveError?.let { MkInfoCard("Couldn't save", it, theme, MkUi.Danger) }

        when {
            tab == MarketingMasterCopy.Tab.Invite -> BusinessInviteQr(
                momentId = context.momentId,
                title = model.title.orEmpty(),
                role = model.role,
                palette = InvitePalette(
                    accent = theme.accent,
                    accentMuted = theme.accentSoft,
                    card = theme.surface,
                    field = theme.inset,
                    chip = theme.inset,
                    chipStroke = theme.border,
                    divider = theme.border,
                    qrPlate = theme.inset,
                    textPrimary = theme.ink,
                    textBody = theme.body,
                    textMuted = theme.body,
                    textFaint = theme.body,
                    warning = theme.warning,
                    negative = theme.negative,
                ),
                noun = "campaign",
                roles = BusinessInviteRoles,
                onError = { saveError = it },
            )
            own && form == MkMasterForm.Party -> OwnPartyForm(theme, saving, onCancel = { form = null }) { name, gst, gstin, payload ->
                submit { companyId ->
                    repo.createMaster(
                        companyId,
                        OperatingMasterBody(
                            kind = "VENDOR", name = name, momentId = context.momentId,
                            gstRegistration = gst, gstin = gstin, payload = payload,
                        ),
                    )
                }
            }
            own && form == MkMasterForm.RateCard -> OwnRateCardForm(
                theme = theme,
                saving = saving,
                vendors = all.filter { it.kind.uppercase() in MarketingMasterCopy.OWN_PARTY_KINDS },
                onCancel = { form = null },
                onAddVendor = { tab = MarketingMasterCopy.Tab.ClientsVendors; form = MkMasterForm.Party },
            ) { name, validFrom, unit, payload ->
                submit { companyId ->
                    repo.createPriceList(
                        companyId,
                        OperatingPriceListBody(name = name, validFrom = validFrom, momentId = context.momentId, priceUnit = unit, payload = payload),
                    )
                }
            }
            form == MkMasterForm.Party -> PartyForm(theme, saving, onCancel = { form = null }) { kind, name, code, gst, gstin, payload ->
                submit { companyId ->
                    repo.createMaster(
                        companyId,
                        OperatingMasterBody(
                            kind = kind, name = name, code = code, momentId = context.momentId,
                            gstRegistration = gst, gstin = gstin, payload = payload,
                        ),
                    )
                }
            }
            form == MkMasterForm.Service -> ServiceForm(theme, saving, onCancel = { form = null }) { name, sac, gst, rate, unit, payload ->
                submit { companyId ->
                    repo.createMaster(
                        companyId,
                        OperatingMasterBody(
                            kind = "SERVICE", name = name, momentId = context.momentId, hsn = sac,
                            gstApplicable = if (gst.isNullOrBlank()) null else "YES",
                            gstClassification = if (gst.isNullOrBlank()) null else "TAXABLE",
                            gstRate = gst, sellPrice = rate, unit = unit?.lowercase(), payload = payload,
                        ),
                    )
                }
            }
            form == MkMasterForm.RateCard -> RateCardForm(
                theme = theme,
                saving = saving,
                clients = all.filter { it.kind.uppercase() in setOf("CUSTOMER", "BUYER", "PARTY") },
                services = all.filter { it.kind.uppercase() == "SERVICE" },
                onCancel = { form = null },
            ) { name, validFrom, service, rate, unit, payload ->
                submit { companyId ->
                    repo.createPriceList(
                        companyId,
                        OperatingPriceListBody(
                            name = name,
                            validFrom = validFrom,
                            momentId = context.momentId,
                            priceUnit = unit,
                            lines = service?.takeIf { MarketingMasterCopy.isTableId(it.id) && rate != null }
                                ?.let { listOf(OperatingPriceListLineBody(masterId = it.id, price = rate!!)) },
                            payload = payload,
                        ),
                    )
                }
            }
            form == MkMasterForm.ChannelTeam -> ChannelTeamForm(theme, saving, onCancel = { form = null }) { kind, name, payload ->
                submit { companyId ->
                    repo.createMaster(companyId, OperatingMasterBody(kind = kind, name = name, momentId = context.momentId, payload = payload))
                }
            }
            else -> {
                MkInfoCard(null, if (own) MarketingMasterCopy.ownNote(tab) else tab.note, theme)
                when (tab) {
                    MarketingMasterCopy.Tab.ClientsVendors ->
                        if (own) MkCta("+ Add vendor or creator", theme) { form = MkMasterForm.Party }
                        else MkCta("+ Add client or vendor", theme) { form = MkMasterForm.Party }
                    // Own: vendor rate cards only — Create service hidden, no Output GST.
                    MarketingMasterCopy.Tab.Services -> if (own) {
                        MkCta("+ Create vendor rate", theme) { form = MkMasterForm.RateCard }
                    } else {
                        MkCta("+ Create service", theme) { form = MkMasterForm.Service }
                        MkLink("+ Create rate card", theme) { form = MkMasterForm.RateCard }
                    }
                    MarketingMasterCopy.Tab.ChannelsTeams -> MkCta("+ Add channel or team member", theme) { form = MkMasterForm.ChannelTeam }
                    else -> Unit
                }
                if (listEmpty && primaryCreate != null) {
                    MkLink("Nothing yet — add now.", theme) { form = primaryCreate }
                }
                rows.forEach { m -> MasterLine(m, theme, own) }
                if (tab == MarketingMasterCopy.Tab.Services && rateCards.isNotEmpty()) {
                    MkSection("Rate cards", theme)
                    rateCards.forEach { rc ->
                        val p = rc.payload.orEmpty()
                        MkInfoCard(
                            rc.name,
                            listOfNotNull(
                                if (own) MarketingMasterCopy.vendorNameFor(rc, all) else null,
                                p["rate"]?.toString()?.let { MarketingClientDrafts.formatInr(it) },
                                p["rateUnit"]?.toString()?.lowercase(),
                                p["billingCycle"]?.toString()?.lowercase(),
                                "from ${rc.validFrom}",
                            ).joinToString(" · "),
                            theme,
                        )
                    }
                }
            }
        }
        Spacer(Modifier.height(12.dp))
    }
}

@Composable
private fun MasterLine(m: OperatingMasterDto, theme: OperatingSheetTheme, own: Boolean = false) {
    Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(m.name, color = theme.ink, fontFamily = PlusJakartaSans, fontSize = 14.sp)
            val sub = if (own) {
                listOfNotNull(
                    MarketingMasterCopy.partyTypeLabel(m.payload?.get("partyType")?.toString())
                        ?: if (m.kind.uppercase() == "STAFF") "Team" else if (m.kind.uppercase() == "CHANNEL") "Channel" else "Vendor",
                    m.payload?.get("paymentTerms")?.toString()?.replace('_', ' '),
                ).joinToString(" · ")
            } else listOfNotNull(
                when (m.kind.uppercase()) {
                    "VENDOR", "SUPPLIER" -> "Vendor"
                    "CUSTOMER", "BUYER", "PARTY" -> "Client"
                    "STAFF" -> "Team"
                    else -> m.kind.lowercase().replaceFirstChar { it.uppercase() }
                },
                m.code, m.hsn?.let { "SAC $it" }, m.gstRate?.let { "GST $it%" },
                m.sellPrice?.let { MarketingClientDrafts.formatInr(it) },
            ).joinToString(" · ")
            Text(sub, color = theme.body, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        }
        m.status?.takeIf { it.isNotBlank() }?.let {
            Text(it.lowercase().replaceFirstChar { c -> c.uppercase() }, color = theme.accentSoft, fontFamily = PlusJakartaSans, fontSize = 11.sp)
        }
    }
}

@Composable
private fun PartyForm(
    theme: OperatingSheetTheme,
    saving: Boolean,
    onCancel: () -> Unit,
    onSave: (kind: String, name: String, code: String?, gst: String?, gstin: String?, payload: Map<String, Any?>) -> Unit,
) {
    var type by remember { mutableStateOf("Client") }
    var name by remember { mutableStateOf("") }
    var contact by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var terms by remember { mutableStateOf("NET 30") }
    var gst by remember { mutableStateOf("Registered") }
    var gstin by remember { mutableStateOf("") }
    var address by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }
    var po by remember { mutableStateOf("") }
    var retainer by remember { mutableStateOf("No") }
    var nameError by remember { mutableStateOf<String?>(null) }
    MkSection("New ${type.lowercase()}", theme)
    MkChips(MarketingMasterCopy.PARTY_TYPES, type, theme) { type = it }
    MkField("Name (M)", name, if (type == "Vendor") "Meta Ads" else "Northstar Residences", theme, nameError) { name = it; nameError = null }
    MkRow {
        MkField("Contact", contact, "Riya", theme, modifier = Modifier.weight(1f)) { contact = it }
        MkField("Phone", phone, "+91", theme, modifier = Modifier.weight(1f)) { phone = it }
    }
    MkField("Email", email, "accounts@brand.in", theme) { email = it }
    MkLabel("Payment terms", theme)
    MkChips(MarketingMasterCopy.PAYMENT_TERMS, terms, theme) { terms = it }
    MkLabel("GST registration", theme)
    MkChips(MarketingMasterCopy.GST_REGISTRATIONS.map { it.first }, gst, theme) { gst = it }
    if (gst == "Registered" || gst == "Composition") MkField("GSTIN", gstin, "27ABCDE1234F1Z5", theme) { gstin = it }
    MkField("Billing address", address, "Street, city, state", theme) { address = it }
    if (type == "Client") {
        MkRow {
            MkField("Client code", code, "NSR", theme, modifier = Modifier.weight(1f)) { code = it }
            MkField("PO number", po, "PO-77", theme, modifier = Modifier.weight(1f)) { po = it }
        }
        MkLabel("Retainer active", theme)
        MkChips(listOf("Yes", "No"), retainer, theme) { retainer = it }
    }
    MkCta(if (saving) "Saving…" else "Save ${type.lowercase()}", theme, enabled = !saving) {
        if (name.isBlank()) {
            nameError = "Name is required."
            return@MkCta
        }
        val gstCode = MarketingMasterCopy.GST_REGISTRATIONS.first { it.first == gst }.second
        onSave(
            MarketingMasterCopy.partyKind(type),
            name.trim(),
            code.trim().ifBlank { null },
            gstCode,
            gstin.trim().ifBlank { null },
            MarketingMasterCopy.partyPayload(
                contact, phone, email, terms, address, gstCode,
                code.takeIf { type == "Client" }, po.takeIf { type == "Client" },
                if (type == "Client") retainer == "Yes" else null,
            ),
        )
    }
    MkLink("Cancel", theme, onCancel)
}

@Composable
private fun ServiceForm(
    theme: OperatingSheetTheme,
    saving: Boolean,
    onCancel: () -> Unit,
    onSave: (name: String, sac: String?, gst: String?, rate: String?, unit: String?, payload: Map<String, Any?>) -> Unit,
) {
    var name by remember { mutableStateOf("") }
    var category by remember { mutableStateOf("Retainer") }
    var unit by remember { mutableStateOf("MONTH") }
    var deliverable by remember { mutableStateOf("") }
    var sac by remember { mutableStateOf("") }
    var gst by remember { mutableStateOf("18") }
    var rate by remember { mutableStateOf("") }
    var nameError by remember { mutableStateOf<String?>(null) }
    MkSection("Create service", theme)
    MkField("Service name (M)", name, "Social retainer", theme, nameError) { name = it; nameError = null }
    MkLabel("Category", theme)
    MkChips(MarketingMasterCopy.SERVICE_CATEGORIES, category, theme) { category = it }
    MkLabel("Default rate unit", theme)
    MkChips(MarketingMasterCopy.RATE_UNITS, unit, theme) { unit = it }
    MkField("Deliverable type", deliverable, "Reel · post · report", theme) { deliverable = it }
    MkRow {
        MkField("SAC", sac, "998361", theme, modifier = Modifier.weight(1f)) { sac = it }
        MkField("GST %", gst, "18", theme, numeric = true, modifier = Modifier.weight(1f)) { gst = it }
    }
    MkField("Standard rate", rate, "1,80,000", theme, numeric = true, prefix = "INR") { rate = it }
    MkCta(if (saving) "Saving…" else "Save service", theme, enabled = !saving) {
        if (name.isBlank()) {
            nameError = "Name is required."
            return@MkCta
        }
        onSave(
            name.trim(), sac.trim().ifBlank { null }, MarketingClientDrafts.cleanAmount(gst),
            MarketingClientDrafts.cleanAmount(rate), unit,
            MarketingMasterCopy.servicePayload(category, unit, deliverable, sac),
        )
    }
    MkLink("Cancel", theme, onCancel)
}

@Composable
private fun RateCardForm(
    theme: OperatingSheetTheme,
    saving: Boolean,
    clients: List<OperatingMasterDto>,
    services: List<OperatingMasterDto>,
    onCancel: () -> Unit,
    onSave: (name: String, validFrom: String, service: OperatingMasterDto?, rate: String?, unit: String, payload: Map<String, Any?>) -> Unit,
) {
    var name by remember { mutableStateOf("") }
    var client by remember { mutableStateOf<OperatingMasterDto?>(null) }
    var service by remember { mutableStateOf<OperatingMasterDto?>(null) }
    var unit by remember { mutableStateOf("MONTH") }
    var rate by remember { mutableStateOf("") }
    var minimum by remember { mutableStateOf("") }
    var retainer by remember { mutableStateOf("") }
    var cycle by remember { mutableStateOf("Monthly") }
    var validFrom by remember { mutableStateOf(LocalDate.now().toString()) }
    var errors by remember { mutableStateOf<Map<String, String>>(emptyMap()) }
    MkSection("Create rate card", theme)
    MkField("Rate card name (M)", name, "Northstar · social retainer", theme, errors["name"]) { name = it }
    MkSelect("Client", client?.name, "All clients", clients.map { OperatingLovOption(it.id, it.name, "CLIENT") }, theme) { o ->
        client = clients.firstOrNull { it.id == o.id }
    }
    MkSelect("Service (M)", service?.name, "Pick a service", services.map { OperatingLovOption(it.id, it.name, "SERVICE", detailAmount = it.sellPrice) }, theme, errors["service"]) { o ->
        service = services.firstOrNull { it.id == o.id }
        if (rate.isBlank()) rate = service?.sellPrice.orEmpty()
    }
    MkLabel("Rate unit", theme)
    MkChips(MarketingMasterCopy.RATE_UNITS, unit, theme) { unit = it }
    MkField("Rate (M)", rate, "1,80,000", theme, errors["rate"], numeric = true, prefix = "INR") { rate = it }
    MkRow {
        MkField("Minimum fee", minimum, "0", theme, numeric = true, modifier = Modifier.weight(1f)) { minimum = it }
        MkField("Retainer / month", retainer, "0", theme, numeric = true, modifier = Modifier.weight(1f)) { retainer = it }
    }
    MkLabel("Billing cycle", theme)
    MkChips(MarketingMasterCopy.BILLING_CYCLES, cycle, theme) { cycle = it }
    MkField("Valid from (M)", validFrom, "YYYY-MM-DD", theme, errors["validFrom"]) { validFrom = it.trim() }
    MkCta(if (saving) "Saving…" else "Save rate card", theme, enabled = !saving) {
        val e = buildMap {
            if (name.isBlank()) put("name", "Name is required.")
            if (service == null) put("service", "Choose the service this card prices.")
            if (MarketingClientDrafts.cleanAmount(rate) == null) put("rate", "Rate is required.")
            if (!Regex("""\d{4}-\d{2}-\d{2}""").matches(validFrom)) put("validFrom", "Use YYYY-MM-DD.")
        }
        errors = e
        if (e.isNotEmpty()) return@MkCta
        onSave(
            name.trim(), validFrom, service, MarketingClientDrafts.cleanAmount(rate), unit,
            MarketingMasterCopy.rateCardPayload(client?.id, service?.id, unit, rate, minimum, retainer, cycle),
        )
    }
    MkLink("Cancel", theme, onCancel)
}

@Composable
private fun ChannelTeamForm(
    theme: OperatingSheetTheme,
    saving: Boolean,
    onCancel: () -> Unit,
    onSave: (kind: String, name: String, payload: Map<String, Any?>?) -> Unit,
) {
    var type by remember { mutableStateOf("Channel") }
    var name by remember { mutableStateOf("") }
    var group by remember { mutableStateOf(MarketingTaxonomy.CHANNEL_FAMILIES.first()) }
    var platform by remember { mutableStateOf("") }
    var metric by remember { mutableStateOf("LEADS") }
    var nameError by remember { mutableStateOf<String?>(null) }
    MkSection(if (type == "Channel") "New channel" else "New team member", theme)
    MkChips(MarketingMasterCopy.TEAM_TYPES, type, theme) { type = it }
    MkField("Name (M)", name, if (type == "Channel") "Instagram Reels · Brand" else "Priya Shah", theme, nameError) { name = it; nameError = null }
    if (type == "Channel") {
        MkLabel("Channel family", theme)
        MkChips(MarketingMasterCopy.CHANNEL_GROUPS, group, theme) { group = it }
        MkField("Platform", platform, "Meta · Google · LinkedIn", theme) { platform = it }
        MkLabel("Primary metric", theme)
        MkChips(MarketingClientQuickAddCopy.RESULT_METRICS.take(6).map { it.first }, MarketingClientQuickAddCopy.RESULT_METRICS.firstOrNull { it.second == metric }?.first, theme) { l ->
            metric = MarketingClientQuickAddCopy.RESULT_METRICS.first { it.first == l }.second
        }
    }
    MkCta(if (saving) "Saving…" else "Save ${if (type == "Channel") "channel" else "team member"}", theme, enabled = !saving) {
        if (name.isBlank()) {
            nameError = "Name is required."
            return@MkCta
        }
        onSave(
            MarketingMasterCopy.channelTeamKind(type),
            name.trim(),
            if (type == "Channel") MarketingMasterCopy.channelPayload(group, platform, metric) else null,
        )
    }
    MkLink("Cancel", theme, onCancel)
}

/** Own vendor / creator form (`5:42093`): partyType chips, no client code / PO / retainer. */
@Composable
private fun OwnPartyForm(
    theme: OperatingSheetTheme,
    saving: Boolean,
    onCancel: () -> Unit,
    onSave: (name: String, gst: String?, gstin: String?, payload: Map<String, Any?>) -> Unit,
) {
    var type by remember { mutableStateOf(MarketingMasterCopy.OWN_PARTY_TYPES.first().first) }
    var name by remember { mutableStateOf("") }
    var contact by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var terms by remember { mutableStateOf("NET 30") }
    var gst by remember { mutableStateOf("Registered") }
    var gstin by remember { mutableStateOf("") }
    var address by remember { mutableStateOf("") }
    var nameError by remember { mutableStateOf<String?>(null) }
    MkSection("New vendor or creator", theme)
    MkLabel("Type", theme)
    MkChips(MarketingMasterCopy.OWN_PARTY_TYPES.map { it.first }, type, theme) { type = it }
    MkField("Name (M)", name, "Meta Ads", theme, nameError) { name = it; nameError = null }
    MkRow {
        MkField("Contact", contact, "Riya", theme, modifier = Modifier.weight(1f)) { contact = it }
        MkField("Phone", phone, "+91", theme, modifier = Modifier.weight(1f)) { phone = it }
    }
    MkField("Email", email, "accounts@vendor.in", theme) { email = it }
    MkLabel("Payment terms", theme)
    MkChips(MarketingMasterCopy.PAYMENT_TERMS, terms, theme) { terms = it }
    MkLabel("GST registration", theme)
    MkChips(MarketingMasterCopy.GST_REGISTRATIONS.map { it.first }, gst, theme) { gst = it }
    if (gst == "Registered" || gst == "Composition") MkField("GSTIN", gstin, "27ABCDE1234F1Z5", theme) { gstin = it }
    MkField("Billing address", address, "Street, city, state", theme) { address = it }
    MkCta(if (saving) "Saving…" else "Save ${type.lowercase()}", theme, enabled = !saving) {
        if (name.isBlank()) {
            nameError = "Name is required."
            return@MkCta
        }
        val gstCode = MarketingMasterCopy.GST_REGISTRATIONS.first { it.first == gst }.second
        onSave(
            name.trim(),
            gstCode,
            gstin.trim().ifBlank { null },
            MarketingMasterCopy.ownPartyPayload(type, contact, phone, email, terms, address, gstCode),
        )
    }
    MkLink("Cancel", theme, onCancel)
}

/** Own vendor rate (`5:42184`): vendor (M), no client, no service requirement, no Output GST. */
@Composable
private fun OwnRateCardForm(
    theme: OperatingSheetTheme,
    saving: Boolean,
    vendors: List<OperatingMasterDto>,
    onCancel: () -> Unit,
    onAddVendor: () -> Unit,
    onSave: (name: String, validFrom: String, unit: String, payload: Map<String, Any?>) -> Unit,
) {
    var name by remember { mutableStateOf("") }
    var vendor by remember { mutableStateOf<OperatingMasterDto?>(null) }
    var unit by remember { mutableStateOf("DELIVERABLE") }
    var rate by remember { mutableStateOf("") }
    var minimum by remember { mutableStateOf("") }
    var retainer by remember { mutableStateOf("") }
    var cycle by remember { mutableStateOf("One-time") }
    var validFrom by remember { mutableStateOf(LocalDate.now().toString()) }
    var errors by remember { mutableStateOf<Map<String, String>>(emptyMap()) }
    MkSection("Create vendor rate", theme)
    MkField("Rate name (M)", name, "Creator · reel package", theme, errors["name"]) { name = it }
    MkSelect(
        "Vendor / creator (M)", vendor?.name, "Pick a vendor or creator",
        vendors.map { OperatingLovOption(it.id, it.name, "VENDOR") }, theme, errors["vendorMasterId"],
        emptyText = "No vendors yet",
        footerAction = "Vendor not listed? Add vendor or creator" to onAddVendor,
    ) { o -> vendor = vendors.firstOrNull { it.id == o.id } }
    MkLabel("Rate unit", theme)
    MkChips(MarketingMasterCopy.RATE_UNITS, unit, theme) { unit = it }
    MkField("Rate (M)", rate, "45,000", theme, errors["rate"], numeric = true, prefix = "INR") { rate = it }
    MkRow {
        MkField("Minimum fee", minimum, "0", theme, numeric = true, modifier = Modifier.weight(1f)) { minimum = it }
        MkField("Retainer / month", retainer, "0", theme, numeric = true, modifier = Modifier.weight(1f)) { retainer = it }
    }
    MkLabel("Billing cycle", theme)
    MkChips(MarketingMasterCopy.BILLING_CYCLES, cycle, theme) { cycle = it }
    MkField("Valid from (M)", validFrom, "YYYY-MM-DD", theme, errors["validFrom"]) { validFrom = it.trim() }
    MkCta(if (saving) "Saving…" else "Save vendor rate", theme, enabled = !saving) {
        val e = MarketingMasterCopy.validateOwnRate(name, vendor?.id, rate, validFrom)
        errors = e
        if (e.isNotEmpty()) return@MkCta
        onSave(
            name.trim(), validFrom, unit,
            MarketingMasterCopy.ownRateCardPayload(vendor?.id, null, unit, rate, minimum, retainer, cycle),
        )
    }
    MkLink("Cancel", theme, onCancel)
}
