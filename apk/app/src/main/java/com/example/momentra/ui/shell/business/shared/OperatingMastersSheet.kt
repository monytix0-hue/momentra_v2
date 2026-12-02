package com.example.momentra.ui.shell.business.shared

import com.example.momentra.ui.shell.business.manufacturing.ManufacturingP1
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.OperatingMasterBody
import com.example.momentra.data.api.OperatingMasterDto
import com.example.momentra.data.api.OperatingMasterUpdateBody
import com.example.momentra.data.api.OperatingPriceListBody
import com.example.momentra.data.api.OperatingPriceListDto
import com.example.momentra.data.api.OperatingPriceListLineBody
import com.example.momentra.data.api.OperatingPriceListUpdateBody
import com.example.momentra.data.api.OperatingProjectionDto
import com.example.momentra.data.repository.BusinessSliceRepository
import com.example.momentra.ui.theme.PlusJakartaSans
import kotlinx.coroutines.launch
import java.time.LocalDate

/**
 * Everything the masters sheets need that the projection does not carry: the company
 * the masters belong to, the moment they are scoped to, and a way to republish the
 * projection after a write.
 */
data class OperatingMasterContext(
    val companyId: String?,
    val momentId: String?,
    val onChanged: () -> Unit,
)

/** The six Figma masters tabs (`2566:31888`-`2566:32380`, `2558:29420`-`2558:29912`). */enum class OperatingMasterTab(
    val title: String,
    val singular: String,
    val note: String,
) {
    Principals(
        "Business contacts",
        "supplier or customer",
        "Identity is stable here: a contact row is referenced by id. One record can be Supplier, Customer, or both.",
    ),
    Catalogue(
        "Catalogue & SKU",
        "SKU",
        "A SKU carries unit precision and standing prices. A posted bill never rewrites it.",
    ),
    Locations(
        "Warehouses & routes",
        "warehouse or route",
        "A route belongs to a warehouse. Moving stock between them is a transfer, not a sale.",
    ),
    PriceLists(
        "Price lists",
        "price list",
        "A price list is effective-dated. Two lists may overlap in name but never in a day.",
    ),
    Invite(
        "Invite & QR",
        "invite",
        "Invite grants a role and its access. Joining ≠ approval ≠ payment.",
    ),
}

/** Master kinds each tab lists. */
internal fun OperatingMasterTab.kinds(): Set<String> = when (this) {
    OperatingMasterTab.Principals -> setOf("PRINCIPAL", "DEALER", "SUPPLIER", "BUYER", "CUSTOMER", "CHANNEL")
    // MATERIAL / CONSUMABLE: Manufacturing raw materials and consumables (BOM inputs).
    OperatingMasterTab.Catalogue -> setOf("SKU", "PRODUCT", "BATCH", "MENU_DISH", "SERVICE", "MATERIAL", "CONSUMABLE")
    OperatingMasterTab.Locations -> setOf("WAREHOUSE", "LOCATION", "ROUTE", "STATION", "STAFF")
    OperatingMasterTab.PriceLists -> emptySet()
    OperatingMasterTab.Invite -> emptySet()
}

/**
 * Masters sheet for both verticals. Rows come from `business.operating_master` through
 * the company endpoint; the projection's `masters` list is only the offline fallback.
 */
@Composable
internal fun OperatingMastersSheet(
    tab: OperatingMasterTab,
    model: OperatingProjectionDto,
    context: OperatingMasterContext,
    theme: OperatingSheetTheme,
    onClose: () -> Unit,
    /** Setup §04 `+ Create SKU` opens the add form immediately instead of the list. */
    initialForm: OperatingMasterTab? = null,
    /** Deep-link from Activity → open this master in the edit form. */
    initialEditingId: String? = null,
    /**
     * MKT Client (CLIENT_CAMPAIGN) masters tab label — "Clients & vendors", "Services & rate card",
     * "Channels & teams", "Invite & QR". Null keeps the DST/TRD/retail tabs untouched.
     */
    marketingTabLabel: String? = null,
) {
    val marketingVariant = com.example.momentra.ui.shell.business.marketing.MarketingVariant.forSubtype(model.subtype)
    if (marketingTabLabel != null && marketingVariant != null) {
        com.example.momentra.ui.shell.business.marketing.MarketingClientMastersSheet(
            tabLabel = marketingTabLabel,
            model = model,
            context = context,
            theme = theme,
            onClose = onClose,
            variant = marketingVariant,
        )
        return
    }
    val repo = remember { BusinessSliceRepository() }
    val scope = rememberCoroutineScope()
    // Prefer projection company so invitees list/create/update/archive under the moment firm.
    val resolvedCompanyId = model.companyId?.takeIf { it.isNotBlank() } ?: context.companyId
    var refresh by remember(tab) { mutableIntStateOf(0) }
    var remote by remember(tab) { mutableStateOf<List<OperatingMasterDto>>(emptyList()) }
    var prices by remember(tab) { mutableStateOf<List<OperatingPriceListDto>>(emptyList()) }
    var error by remember { mutableStateOf<String?>(null) }
    var form by remember(tab) { mutableStateOf(initialForm) }
    var editing by remember { mutableStateOf<OperatingMasterDto?>(null) }
    var priceFormOpen by remember { mutableStateOf(false) }

    LaunchedEffect(initialEditingId, remote, model.masters) {
        val id = initialEditingId?.takeIf { it.isNotBlank() } ?: return@LaunchedEffect
        val hit = remote.firstOrNull { it.id == id }
            ?: model.masters.orEmpty().firstOrNull { it.id == id }
            ?: return@LaunchedEffect
        editing = hit
        form = tab
    }

    LaunchedEffect(resolvedCompanyId, tab, refresh) {
        val companyId = resolvedCompanyId ?: return@LaunchedEffect
        if (tab == OperatingMasterTab.Invite) return@LaunchedEffect
        if (tab == OperatingMasterTab.PriceLists) {
            repo.listPriceLists(companyId, context.momentId).fold(
                onSuccess = { prices = it; error = null },
                onFailure = { error = it.message },
            )
            return@LaunchedEffect
        }
        repo.listMasters(companyId, momentId = context.momentId).fold(
            onSuccess = { listed ->
                var next = listed
                // Backfill setup DC location → WAREHOUSE when Locations is empty.
                if (tab == OperatingMasterTab.Locations) {
                    val locKinds = setOf("WAREHOUSE", "LOCATION", "ROUTE")
                    val hasLoc = next.any { it.kind.uppercase() in locKinds } ||
                        model.masters.orEmpty().any { it.kind.uppercase() in locKinds }
                    val setupLoc = model.location?.trim().orEmpty()
                    if (!hasLoc && setupLoc.isNotEmpty()) {
                        // Idempotent: ignore duplicate / network — list again either way.
                        repo.createMaster(
                            companyId = companyId,
                            body = OperatingMasterBody(
                                kind = "WAREHOUSE",
                                name = setupLoc,
                                momentId = context.momentId,
                            ),
                        )
                        next = repo.listMasters(companyId, momentId = context.momentId)
                            .getOrElse { next }
                    }
                }
                remote = next
                error = null
            },
            onFailure = { error = it.message },
        )
    }

    val dist = model.subtype.equals("DISTRIBUTION_DEALERSHIP", ignoreCase = true) ||
        OperatingChromeState.distributionChrome
    // TRD-MASTER (`5:17796` / `5:17856` / `5:17938`) — Trading · Northstar titles.
    val trd = !dist && TradingMasterCopy.isTrading(model.subtype)
    val partySectionsEnabled = (trd || dist) && tab == OperatingMasterTab.Principals
    var partySection by remember(tab) { mutableStateOf(PartyMasterSection.SUPPLIERS) }

    // Table rows are authority; event-derived rows fill kinds the table has not got yet.
    val rows = remember(remote, model.masters, tab, partySection, partySectionsEnabled) {
        val kinds = if (partySectionsEnabled) partySection.kinds() else tab.kinds()
        val fromTable = remote.filter { kinds.contains(it.kind.uppercase()) }
        val seen = fromTable.map { "${it.kind.uppercase()}|${it.name.trim().lowercase()}" }.toSet()
        val fromEvents = model.masters.orEmpty()
            .filter { kinds.contains(it.kind.uppercase()) }
            .filterNot { "${it.kind.uppercase()}|${it.name.trim().lowercase()}" in seen }
        (fromTable + fromEvents).sortedBy { it.name.lowercase() }
    }
    val sheetTitle = when {
        dist -> DistributionMasterCopy.tabTitle(tab)
        trd -> TradingMasterCopy.tabTitle(tab)
        OperatingChromeState.consumerChrome -> when (tab) {
            OperatingMasterTab.Principals -> "Clients"
            OperatingMasterTab.Catalogue -> "Services catalogue"
            OperatingMasterTab.Locations -> "Rooms & Staff"
            OperatingMasterTab.Invite -> "Invite & QR"
            else -> tab.title
        }
        else -> tab.title
    }
    val sheetSubtitle = if (dist) {
        DistributionMasterCopy.tabSubtitle(tab)
    } else if (trd) {
        TradingMasterCopy.tabSubtitle(tab)
    } else if (tab != OperatingMasterTab.Invite) {
        "${rows.size} record${if (rows.size == 1) "" else "s"} · " +
            (model.title?.takeIf { it.isNotBlank() } ?: "this moment")
    } else {
        null
    }
    val whyNote = when {
        dist -> DistributionMasterCopy.tabNote(tab)
        trd -> TradingMasterCopy.tabNote(tab)
        else -> tab.note
    }
    val newLabel = when {
        partySectionsEnabled -> partySection.newCta(dist)
        dist -> DistributionMasterCopy.newCta(tab)
        trd -> TradingMasterCopy.newCta(tab)
        else -> "New ${tab.singular}"
    }

    Column(
        Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 17.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Row(Modifier.fillMaxWidth().height(22.dp), horizontalArrangement = Arrangement.Center) {
            Box(
                Modifier
                    .width(40.dp)
                    .height(5.dp)
                    .clip(RoundedCornerShape(100.dp))
                    .background(Color.White.copy(alpha = 0.2f)),
            )
        }
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Text(
                sheetTitle,
                color = theme.ink,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.SemiBold,
                fontSize = 24.sp,
                modifier = Modifier.weight(1f),
            )
            Text(
                "Close",
                color = theme.body,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
                modifier = Modifier
                    .clip(RoundedCornerShape(999.dp))
                    .clickable(onClick = onClose)
                    .padding(horizontal = 10.dp, vertical = 6.dp),
            )
        }
        if (sheetSubtitle != null) {
            Text(
                sheetSubtitle,
                color = theme.body,
                fontFamily = PlusJakartaSans,
                fontSize = 12.sp,
            )
        }

        when (tab) {
            OperatingMasterTab.Invite -> BusinessInviteQr(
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
                noun = "moment",
                roles = if (dist) {
                    OperatingMomentCatalog.distributionInviteRoles.map { it.code to it.label }
                } else {
                    BusinessInviteRoles
                },
                onError = { error = it },
            )
            OperatingMasterTab.PriceLists -> {
                if (resolvedCompanyId == null) {
                    MasterHint("Masters need a company. This moment is not attached to one yet.", theme)
                } else {
                    MasterCta(newLabel, theme) { priceFormOpen = true }
                    if (prices.isEmpty()) {
                        BusinessEmptyState(
                            title = "No price list yet",
                            body = "Create one and its dated lines become the standing price for those SKUs.",
                            accent = theme.accent,
                            glyph = "≡",
                            compact = true,
                        )
                    }
                    prices.forEach { list -> PriceListRow(list, theme) }
                }
            }
            else -> {
                if (resolvedCompanyId == null) {
                    MasterHint("Masters need a company. This moment is not attached to one yet.", theme)
                } else {
                    if (partySectionsEnabled) {
                        PartySectionBar(
                            selected = partySection,
                            distribution = dist,
                            theme = theme,
                            onSelect = { partySection = it },
                        )
                    }
                    MasterCta(newLabel, theme) { form = tab }
                    if (rows.isEmpty()) {
                        BusinessEmptyState(
                            title = "Nothing here yet",
                            body = "Add the first row and it becomes pickable on every capture sheet.",
                            accent = theme.accent,
                            glyph = "◇",
                            compact = true,
                        )
                    }
                    rows.forEach { master ->
                        MasterRow(master, theme) {
                            // EVENT rows promote into a table master on save (create);
                            // MASTER rows PATCH in place.
                            editing = master
                            if (partySectionsEnabled) {
                                partySection = PartyMasterSection.fromKind(master.kind)
                            }
                            form = tab
                        }
                    }
                }
            }
        }
        OperatingWhyFootnote(whyNote, theme)
        if (error != null) {
            Text(error ?: "", color = theme.negative, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        }
        Spacer(Modifier.height(24.dp))
    }

    val openForm = form
    if (openForm != null && resolvedCompanyId != null) {
        OperatingSheetScrim(
            onDismiss = { form = null; editing = null },
            accent = theme.accent,
            surface = theme.canvas,
            border = theme.border,
        ) {
            OperatingMasterForm(
                tab = openForm,
                existing = editing,
                model = model,
                context = context.copy(companyId = resolvedCompanyId),
                theme = theme,
                knownMasters = remote,
                initialSection = partySection,
                onDismiss = { form = null; editing = null },
                onSaved = {
                    form = null
                    editing = null
                    refresh += 1
                    context.onChanged()
                },
                onError = { error = it },
            )
        }
    }
    if (priceFormOpen && resolvedCompanyId != null) {
        OperatingSheetScrim(
            onDismiss = { priceFormOpen = false },
            accent = theme.accent,
            surface = theme.canvas,
            border = theme.border,
        ) {
            OperatingPriceListForm(
                masters = rows.filter { it.kind.uppercase() == "SKU" || it.kind.uppercase() == "PRODUCT" },
                context = context.copy(companyId = resolvedCompanyId),
                theme = theme,
                trading = trd,
                onDismiss = { priceFormOpen = false },
                onSaved = {
                    priceFormOpen = false
                    refresh += 1
                    context.onChanged()
                },
                onError = { error = it },
            )
        }
    }
}

@Composable
private fun MasterRow(master: OperatingMasterDto, theme: OperatingSheetTheme, onEdit: () -> Unit) {
    val meta = listOfNotNull(
        master.unit?.takeIf { it.isNotBlank() }?.let { "per $it" },
        master.sellPrice?.takeIf { it.isNotBlank() }?.let { "sell $it" },
        master.purchasePrice?.takeIf { it.isNotBlank() }?.let { "buy $it" },
        master.gstRate?.takeIf { it.isNotBlank() }?.let { "GST $it%" },
        master.hsn?.takeIf { it.isNotBlank() }?.let { "HSN $it" },
        master.gstin?.takeIf { it.isNotBlank() }?.let { "GSTIN $it" },
    ).joinToString(" · ")
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(theme.surface)
            .border(1.dp, theme.border, RoundedCornerShape(14.dp))
            .clickable(onClick = onEdit)
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Box(
            Modifier
                .size(30.dp)
                .clip(RoundedCornerShape(9.dp))
                .background(theme.accent.copy(alpha = 0.16f)),
            contentAlignment = Alignment.Center,
        ) {
            Text(master.kind.take(2), color = theme.accent, fontFamily = PlusJakartaSans, fontSize = 11.sp)
        }
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(
                master.name.ifBlank { "Unnamed ${master.kind.lowercase()}" },
                color = theme.ink,
                fontFamily = PlusJakartaSans,
                fontSize = 14.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                meta.ifBlank {
                    if (master.source == "EVENT") "From a posted record · tap to save as SKU"
                    else "No price or GST set"
                },
                color = theme.body,
                fontFamily = PlusJakartaSans,
                fontSize = 11.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        if (master.source == "EVENT") {
            OperatingBadgeChip("From record", theme)
        } else if (master.status != null && master.status != "ACTIVE") {
            OperatingBadgeChip(master.status, theme)
        }
    }
}

@Composable
private fun PriceListRow(list: OperatingPriceListDto, theme: OperatingSheetTheme) {
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(theme.surface)
            .border(1.dp, theme.border, RoundedCornerShape(14.dp))
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(3.dp),
    ) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Text(
                list.name.ifBlank { "Untitled price list" },
                color = theme.ink,
                fontFamily = PlusJakartaSans,
                fontSize = 14.sp,
                modifier = Modifier.weight(1f),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            if (list.status != null && list.status != "ACTIVE") OperatingBadgeChip(list.status, theme)
        }
        Text(
            listOfNotNull(
                list.channel?.takeIf { it.isNotBlank() },
                "${list.validFrom.take(10)}${list.validTo?.take(10)?.let { " → $it" } ?: " → open"}",
                "${list.lines.size} line${if (list.lines.size == 1) "" else "s"}",
                list.gstRate?.takeIf { it.isNotBlank() }?.let { "GST $it%" },
            ).joinToString(" · "),
            color = theme.body,
            fontFamily = PlusJakartaSans,
            fontSize = 11.sp,
        )
    }
}

@Composable
private fun MasterHint(text: String, theme: OperatingSheetTheme) {
    Text(text, color = theme.warning, fontFamily = PlusJakartaSans, fontSize = 12.sp)
}

@Composable
private fun MasterCta(label: String, theme: OperatingSheetTheme, onClick: () -> Unit) {
    Text(
        label,
        color = theme.canvas,
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.SemiBold,
        fontSize = 14.sp,
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(theme.accent)
            .clickable(onClick = onClick)
            .padding(vertical = 13.dp),
        textAlign = androidx.compose.ui.text.style.TextAlign.Center,
    )
}

/**
 * One form for principals/dealers, warehouses/routes, and SKUs. Which fields are shown
 * depends on the tab; the body sent is always a full `OperatingMasterBody`.
 */
@Composable
private fun OperatingMasterForm(
    tab: OperatingMasterTab,
    existing: OperatingMasterDto?,
    model: OperatingProjectionDto,
    context: OperatingMasterContext,
    theme: OperatingSheetTheme,
    knownMasters: List<OperatingMasterDto> = emptyList(),
    initialSection: PartyMasterSection = PartyMasterSection.SUPPLIERS,
    onDismiss: () -> Unit,
    onSaved: () -> Unit,
    onError: (String) -> Unit,
) {
    val repo = remember { BusinessSliceRepository() }
    val scope = rememberCoroutineScope()
    val formDist = model.subtype.equals("DISTRIBUTION_DEALERSHIP", ignoreCase = true) ||
        OperatingChromeState.distributionChrome
    val formTrd = !formDist && TradingMasterCopy.isTrading(model.subtype)
    val partySectionsEnabled = (formTrd || formDist) && tab == OperatingMasterTab.Principals
    var partySection by remember {
        mutableStateOf(
            existing?.kind?.let { PartyMasterSection.fromKind(it) } ?: initialSection,
        )
    }
    var consumerLocationKind by remember {
        mutableStateOf(
            (existing?.kind?.uppercase()?.takeIf { it in setOf("LOCATION", "STAFF") }
                ?: if (OperatingChromeState.consumerChrome) "LOCATION" else defaultKindFor(tab)),
        )
    }
    // Manufacturing Catalogue: SKU · Product · Material · Consumable (+ reorder / BOM in payload).
    val mfgCatalogue = tab == OperatingMasterTab.Catalogue &&
        com.example.momentra.ui.shell.business.manufacturing.ManufacturingCapture.isManufacturing(model.subtype) &&
        (existing == null || existing.kind.uppercase() in ManufacturingP1.MASTER_KINDS)
    var mfgKind by remember {
        mutableStateOf(
            existing?.kind?.uppercase()?.takeIf { it in ManufacturingP1.MASTER_KINDS } ?: "SKU",
        )
    }
    // Consumer Services P1 Catalogue: Service · Retail product · Consumable (recipe / retail stock).
    val svcCatalogue = !mfgCatalogue && OperatingChromeState.consumerChrome && tab == OperatingMasterTab.Catalogue &&
        (existing == null || existing.kind.uppercase() in setOf("SERVICE", "SKU", "CONSUMABLE"))
    var svcKind by remember {
        mutableStateOf(existing?.kind?.uppercase()?.takeIf { it in setOf("SERVICE", "SKU", "CONSUMABLE") } ?: "SERVICE")
    }
    val kind = when {
        mfgCatalogue -> mfgKind
        svcCatalogue -> svcKind
        OperatingChromeState.consumerChrome && tab == OperatingMasterTab.Locations -> consumerLocationKind
        tab != OperatingMasterTab.Principals -> existing?.kind?.uppercase() ?: defaultKindFor(tab)
        partySectionsEnabled -> partySection.createKind(formDist)
        else -> "CUSTOMER"
    }
    val isSku = kind == "SKU" || kind == "PRODUCT"
    val isRoute = kind == "ROUTE"

    var name by remember { mutableStateOf(existing?.name.orEmpty()) }
    var code by remember { mutableStateOf(existing?.code.orEmpty()) }
    var unit by remember { mutableStateOf(existing?.unit.orEmpty()) }
    var unitCategory by remember {
        mutableStateOf(
            OperatingMomentCatalog.unitMaster
                .firstOrNull { it.label.equals(existing?.unit.orEmpty(), true) || it.code.equals(existing?.unit.orEmpty(), true) }
                ?.category
                ?: OperatingMomentCatalog.unitCategories.first(),
        )
    }
    var conversionToBase by remember {
        mutableStateOf(
            existing?.conversionToBase.orEmpty().ifBlank {
                CreateSkuRules.defaultConversion(existing?.unit.orEmpty()).orEmpty()
            },
        )
    }
    var sellPrice by remember { mutableStateOf(existing?.sellPrice.orEmpty()) }
    var purchasePrice by remember { mutableStateOf(existing?.purchasePrice.orEmpty()) }
    var mrp by remember { mutableStateOf(existing?.mrp.orEmpty()) }
    var hsn by remember { mutableStateOf(existing?.hsn.orEmpty()) }
    var gstRate by remember { mutableStateOf(existing?.gstRate.orEmpty()) }
    var saleIncludes by remember {
        mutableStateOf(
            existing?.salePriceIncludesGst?.takeIf { it.isNotBlank() }
                ?: existing?.purchasePriceIncludesGst.orEmpty(),
        )
    }
    var purchaseIncludes by remember { mutableStateOf(saleIncludes) }
    var hsnHits by remember { mutableStateOf<List<com.example.momentra.data.api.HsnLookupResultDto>>(emptyList()) }
    var hsnNote by remember { mutableStateOf<String?>(null) }
    var gstin by remember { mutableStateOf(existing?.gstin.orEmpty()) }
    var state by remember { mutableStateOf(existing?.billingState.orEmpty()) }
    var picker by remember { mutableStateOf(false) }
    var parentId by remember { mutableStateOf(existing?.parentMasterId.orEmpty()) }
    var saving by remember { mutableStateOf(false) }
    var localError by remember { mutableStateOf<String?>(null) }
    // DST-FORM extras — persisted in operating_master.payload (no migration).
    val existingPayload = existing?.payload
    var mfgReorderPoint by remember { mutableStateOf(ManufacturingP1.readPayloadDecimal(existingPayload, "reorderPoint")) }
    var mfgMinStock by remember { mutableStateOf(ManufacturingP1.readPayloadDecimal(existingPayload, "minStock")) }
    var mfgBom by remember { mutableStateOf(ManufacturingP1.bomFromPayload(existingPayload)) }
    var mfgErrors by remember { mutableStateOf<Map<String, String>>(emptyMap()) }
    val mfgMaterials = remember(knownMasters, model.masters, existing?.id) {
        ManufacturingP1.materialMasters(knownMasters.ifEmpty { model.masters.orEmpty() })
            .filter { it.id != existing?.id }
    }
    // Consumer Services P1 extras — SERVICE duration / SAC / package / recipe, STAFF commission, reorder level.
    val svcMasters = OperatingChromeState.consumerChrome &&
        (kind == "SERVICE" || kind == "STAFF" || kind in com.example.momentra.ui.shell.business.service.ConsumerP1.REORDER_KINDS)
    var svcExtras by remember { mutableStateOf(com.example.momentra.ui.shell.business.service.ConsumerP1.extrasFromPayload(existingPayload)) }
    var svcErrors by remember { mutableStateOf<Map<String, String>>(emptyMap()) }
    val svcStock = remember(knownMasters, model.masters, existing?.id) {
        com.example.momentra.ui.shell.business.service.ConsumerP1.stockMasters(knownMasters.ifEmpty { model.masters.orEmpty() })
            .filter { it.id != existing?.id }
    }
    fun svcDraft(draft: OperatingMasterDraft): OperatingMasterDraft? {
        if (!svcMasters) return draft
        val errors = com.example.momentra.ui.shell.business.service.ConsumerP1.validateMasterExtras(kind, svcExtras)
        svcErrors = errors
        if (errors.isNotEmpty()) {
            localError = errors.values.first()
            return null
        }
        return draft.copy(
            payload = DistributionMasterCopy.mergePayload(
                draft.payload ?: existingPayload,
                com.example.momentra.ui.shell.business.service.ConsumerP1.masterPayloadExtras(kind, svcExtras),
            ),
        )
    }
    /** Validates Manufacturing extras; null when the master can't be saved. */
    fun mfgDraft(draft: OperatingMasterDraft): OperatingMasterDraft? {
        if (!mfgCatalogue) return svcDraft(draft)
        val errors = ManufacturingP1.validateMasterExtras(kind, mfgReorderPoint, mfgMinStock, mfgBom)
        mfgErrors = errors
        if (errors.isNotEmpty()) {
            localError = errors.values.first()
            return null
        }
        return draft.copy(
            payload = DistributionMasterCopy.mergePayload(
                draft.payload ?: existingPayload,
                ManufacturingP1.masterPayloadExtras(kind, mfgReorderPoint, mfgMinStock, mfgBom),
            ),
        )
    }
    val mfgExtrasContent: @Composable () -> Unit = {
        if (mfgCatalogue) {
            ManufacturingMasterExtras(
                theme = theme,
                kind = kind,
                kindEditable = existing == null || existing.source == "EVENT",
                onKind = { mfgKind = it },
                reorderPoint = mfgReorderPoint,
                onReorderPoint = { mfgReorderPoint = it },
                minStock = mfgMinStock,
                onMinStock = { mfgMinStock = it },
                bom = mfgBom,
                onBom = { mfgBom = it },
                materials = mfgMaterials,
                errors = mfgErrors,
            )
        }
        if (svcCatalogue && (existing == null || existing.source == "EVENT")) {
            ChoiceBlock("Catalogue kind", listOf("Service", "Retail product", "Consumable"), when (svcKind) {
                "SKU" -> "Retail product"
                "CONSUMABLE" -> "Consumable"
                else -> "Service"
            }) {
                svcKind = when (it) {
                    "Retail product" -> "SKU"
                    "Consumable" -> "CONSUMABLE"
                    else -> "SERVICE"
                }
            }
        }
        if (svcMasters) {
            ConsumerMasterExtras(
                theme = theme,
                kind = kind,
                extras = svcExtras,
                onExtras = { svcExtras = it },
                stock = svcStock,
                errors = svcErrors,
            )
        }
    }
    var phone by remember { mutableStateOf(DistributionMasterCopy.payloadString(existingPayload, "phone")) }
    var email by remember { mutableStateOf(DistributionMasterCopy.payloadString(existingPayload, "email")) }
    var paymentTerms by remember { mutableStateOf(DistributionMasterCopy.payloadString(existingPayload, "paymentTerms")) }
    var address by remember { mutableStateOf(DistributionMasterCopy.payloadString(existingPayload, "address")) }
    var preferred by remember { mutableStateOf(DistributionMasterCopy.payloadBool(existingPayload, "preferred")) }
    var gstRegistration by remember {
        mutableStateOf(
            existing?.gstRegistration?.takeIf { it.isNotBlank() }
                ?: DistributionMasterCopy.payloadString(existingPayload, "gstRegistration").ifBlank { "REGISTERED" },
        )
    }
    var leadName by remember { mutableStateOf(DistributionMasterCopy.payloadString(existingPayload, "leadName")) }
    var printer by remember { mutableStateOf(DistributionMasterCopy.payloadString(existingPayload, "printer")) }
    var skuCategory by remember { mutableStateOf(existing?.category ?: DistributionMasterCopy.payloadString(existingPayload, "category")) }
    var pack by remember { mutableStateOf(DistributionMasterCopy.payloadString(existingPayload, "pack")) }
    var isPackage by remember { mutableStateOf(DistributionMasterCopy.payloadBool(existingPayload, "isPackage") || DistributionMasterCopy.payloadBool(existingPayload, "package")) }
    var masterStatus by remember { mutableStateOf(existing?.status?.uppercase()?.takeIf { it == "INACTIVE" } ?: "ACTIVE") }
    // TRD-FORM extras (`5:17995` party, `5:18086` godown, `5:18165` SKU) — same payload, no migration.
    var partyCategory by remember { mutableStateOf(DistributionMasterCopy.payloadString(existingPayload, "partyCategory")) }
    var displayOrder by remember { mutableStateOf(existingPayload?.get("displayOrder")?.toString()?.removeSuffix(".0").orEmpty()) }
    var holdsCategories by remember { mutableStateOf(TradingMasterCopy.payloadList(existingPayload, "holdsCategories")) }
    var defaultWarehouseId by remember { mutableStateOf(DistributionMasterCopy.payloadString(existingPayload, "defaultWarehouseMasterId")) }
    var barcode by remember {
        mutableStateOf(
            existing?.barcode.orEmpty().ifBlank {
                DistributionMasterCopy.payloadString(existingPayload, "barcode")
            },
        )
    }
    var trackBatch by remember {
        mutableStateOf(
            existing?.tracked == true || DistributionMasterCopy.payloadBool(existingPayload, "trackBatch"),
        )
    }
    val parents = remember(model.masters, tab, isRoute) {
        model.masters.orEmpty().filter {
            val k = it.kind.uppercase()
            if (isRoute) k == "WAREHOUSE" || k == "LOCATION" else k == "PRINCIPAL"
        }
    }

    val dist = model.subtype.equals("DISTRIBUTION_DEALERSHIP", ignoreCase = true) ||
        OperatingChromeState.distributionChrome
    val trd = !dist && TradingMasterCopy.isTrading(model.subtype)
    val extras = dist || trd || OperatingChromeState.consumerChrome
    val promoteFromEvent = existing?.source == "EVENT"
    val formHeading = when {
        partySectionsEnabled -> partySection.formTitle(formDist, existing?.name?.takeIf { !promoteFromEvent })
        dist -> DistributionMasterCopy.formTitle(tab, existing?.name)
        trd -> TradingMasterCopy.formTitle(tab, existing?.name?.takeIf { !promoteFromEvent })
        tab == OperatingMasterTab.Principals && existing == null -> "Add Business Contact"
        promoteFromEvent -> "Save as ${tab.singular}"
        existing != null -> "Edit ${existing.name}"
        else -> "New ${tab.singular}"
    }
    val saveLabel = when {
        saving -> "Saving…"
        partySectionsEnabled -> partySection.saveCta(formDist)
        dist -> DistributionMasterCopy.saveCta(tab, existing != null && !promoteFromEvent)
        trd -> TradingMasterCopy.saveCta(tab)
        existing == null || promoteFromEvent -> "Create"
        else -> "Save changes"
    }
    val tableBackedMaster = existing != null && existing.source != "EVENT"
    val skuSaveLabel = when {
        saving -> "Saving…"
        existing != null && !promoteFromEvent -> "Update SKU"
        else -> "Save SKU"
    }

    fun submitMaster() {
        // Prefer projection company so invitees don't write masters under their home company.
        val companyId = model.companyId?.takeIf { it.isNotBlank() } ?: context.companyId ?: return
        if (isSku && !CreateSkuRules.canSave(name, unit, conversionToBase)) {
            localError = "Enter a name and a positive conversion factor for pack, box, carton or dozen."
            return
        }
        val baseDraft = OperatingMasterDraft(
            kind = kind,
            name = name,
            code = code,
            unit = unit,
            conversionToBase = if (isSku) {
                CreateSkuRules.resolvedConversion(unit, conversionToBase).orEmpty()
            } else {
                conversionToBase
            },
            dimension = if (isSku) CreateSkuRules.dimensionForCategory(unitCategory) else "",
            barcode = barcode,
            tracked = if (isSku) trackBatch else null,
            sellPrice = sellPrice,
            purchasePrice = purchasePrice,
            mrp = mrp,
            hsn = hsn,
            gstRate = gstRate,
            salePriceIncludesGst = saleIncludes,
            purchasePriceIncludesGst = purchaseIncludes,
            gstin = gstin,
            billingState = state,
            parentMasterId = parentId,
            momentId = context.momentId,
            gstRegistration = if (extras && tab == OperatingMasterTab.Principals) gstRegistration else "",
            status = if (extras) masterStatus else "",
            payload = if (!extras) null else DistributionMasterCopy.mergePayload(
                existingPayload,
                if (trd) when (tab) {
                    OperatingMasterTab.Principals -> mapOf(
                        "phone" to phone,
                        "email" to email,
                        "partyCategory" to partyCategory,
                        "paymentTerms" to paymentTerms,
                        "address" to address,
                        "preferred" to preferred,
                        "gstRegistration" to gstRegistration,
                    )
                    OperatingMasterTab.Locations -> mapOf(
                        "printer" to printer,
                        "displayOrder" to displayOrder.toIntOrNull(),
                        "holdsCategories" to holdsCategories.takeIf { it.isNotEmpty() },
                        "leadName" to leadName,
                    )
                    OperatingMasterTab.Catalogue -> mapOf(
                        "category" to skuCategory,
                        "pack" to pack,
                        "defaultWarehouseMasterId" to defaultWarehouseId,
                        "barcode" to barcode,
                        "trackBatch" to trackBatch,
                    )
                    else -> emptyMap()
                } else when (tab) {
                    OperatingMasterTab.Principals -> mapOf(
                        "phone" to phone,
                        "email" to email,
                        "paymentTerms" to paymentTerms,
                        "address" to address,
                        "preferred" to preferred,
                        "gstRegistration" to gstRegistration,
                    )
                    OperatingMasterTab.Locations -> mapOf("leadName" to leadName, "printer" to printer)
                    OperatingMasterTab.Catalogue -> mapOf(
                        "category" to skuCategory,
                        "pack" to pack,
                        "isPackage" to isPackage,
                        "package" to isPackage,
                        "defaultWarehouseMasterId" to defaultWarehouseId,
                        "barcode" to barcode,
                        "trackBatch" to trackBatch,
                    )
                    else -> emptyMap()
                },
            ),
        )
        val draft = mfgDraft(baseDraft) ?: return
        scope.launch {
            saving = true
            localError = null
            val result = if (existing == null || existing.source == "EVENT") {
                repo.createMaster(companyId, draft.toCreateBody())
            } else {
                repo.updateMaster(companyId, existing.id, draft.toUpdateBody(existing.version))
            }
            result.fold(
                onSuccess = {
                    if (model.subtype.equals("MADE_TO_ORDER", ignoreCase = true)) {
                        com.example.momentra.ui.shell.business.mto.MtoToastHost.show(
                            com.example.momentra.ui.shell.business.mto.MtoToastCatalog.forMasterCreated(
                                kind = kind,
                                entity = name.ifBlank { "this record" },
                            ),
                        )
                    }
                    onSaved()
                },
                onFailure = { localError = it.message; onError(it.message ?: "Could not save"); saving = false },
            )
        }
    }

    if (isSku) {
        CreateSkuForm(
            theme = theme,
            badgeLabel = CreateSkuPalette.badgeLabel(model.subtype, model.subtypeLabel),
            title = formHeading,
            saveLabel = skuSaveLabel,
            canSave = CreateSkuRules.canSave(name, unit, conversionToBase),
            saving = saving,
            localError = localError,
            name = name,
            onName = { name = it },
            code = code,
            onCode = { code = it },
            showTradeExtras = dist || trd,
            skuCategories = (if (trd) TradingMasterCopy.skuCategories else DistributionMasterCopy.skuCategories).map { it to it },
            skuCategory = skuCategory,
            onSkuCategory = { skuCategory = it },
            pack = pack,
            onPack = { pack = it },
            unitCategory = unitCategory,
            onUnitCategory = { cat ->
                unitCategory = cat
                val units = CreateSkuRules.unitsForCategory(cat)
                if (units.none { unit == it.label || unit.equals(it.code, ignoreCase = true) }) {
                    units.firstOrNull()?.let { picked ->
                        unit = picked.label
                        conversionToBase = CreateSkuRules.conversionAfterSelecting(picked.label, conversionToBase)
                    }
                }
            },
            unit = unit,
            onUnit = { entry ->
                unit = entry.label
                conversionToBase = CreateSkuRules.conversionAfterSelecting(entry.label, conversionToBase)
            },
            conversionToBase = conversionToBase,
            onConversionToBase = { conversionToBase = it },
            sellPrice = sellPrice,
            onSellPrice = { sellPrice = it },
            purchasePrice = purchasePrice,
            onPurchasePrice = { purchasePrice = it },
            mrp = mrp,
            onMrp = { mrp = it },
            saleIncludes = saleIncludes,
            onSaleIncludes = {
                saleIncludes = it
                purchaseIncludes = it
            },
            hsn = hsn,
            onHsn = { typed ->
                hsn = typed.filter { it.isDigit() }.take(8)
                scope.launch {
                    repo.searchHsn(hsn.ifBlank { typed }, 8).onSuccess { payload ->
                        hsnHits = payload.results
                        hsnNote = payload.note
                    }
                }
            },
            hsnHits = hsnHits,
            hsnNote = hsnNote,
            onPickHsn = { row ->
                hsn = row.code.filter { it.isDigit() }.take(8)
                row.gstRate?.takeIf { it.isNotBlank() }?.let { gstRate = it }
                hsnHits = emptyList()
            },
            gstRate = gstRate,
            onGstRate = { gstRate = it },
            barcode = barcode,
            onBarcode = { barcode = it },
            warehouses = model.masters.orEmpty().filter { it.kind.uppercase() in setOf("WAREHOUSE", "LOCATION") },
            defaultWarehouseId = defaultWarehouseId,
            onDefaultWarehouse = { defaultWarehouseId = it },
            trackBatch = trackBatch,
            onTrackBatch = { trackBatch = it },
            showStatus = dist || trd,
            masterStatus = masterStatus,
            onMasterStatus = { masterStatus = it },
            statusOptions = if (trd) TradingMasterCopy.statuses else TradingMasterCopy.statuses,
            parents = parents,
            parentId = parentId,
            onParent = { parentId = it },
            showArchive = tableBackedMaster,
            onArchive = {
                existing?.let { current ->
                    scope.launch {
                        saving = true
                        val archiveCompanyId = model.companyId?.takeIf { it.isNotBlank() } ?: context.companyId.orEmpty()
                        repo.archiveMaster(archiveCompanyId, current.id, current.version).fold(
                            onSuccess = {
                                if (model.subtype.equals("MADE_TO_ORDER", ignoreCase = true)) {
                                    com.example.momentra.ui.shell.business.mto.MtoToastHost.show(
                                        com.example.momentra.ui.shell.business.mto.MtoToastKind.Deleted,
                                        entity = current.name.ifBlank { "this record" },
                                    )
                                }
                                onSaved()
                            },
                            onFailure = { localError = it.message; saving = false },
                        )
                    }
                }
            },
            footnote = if (extras && (dist || trd)) {
                if (trd) TradingMasterCopy.saveFootnote(tab) else DistributionMasterCopy.saveFootnote(tab)
            } else {
                null
            },
            onClose = onDismiss,
            onSave = { submitMaster() },
            extraContent = { mfgExtrasContent() },
        )
    } else {
    Column(
        Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 17.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(
            formHeading,
            color = theme.ink,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.SemiBold,
            fontSize = 22.sp,
        )
        if (partySectionsEnabled) {
            Text("Party role", color = theme.body, fontFamily = PlusJakartaSans, fontSize = 12.sp)
            PartySectionBar(
                selected = partySection,
                distribution = formDist,
                theme = theme,
                onSelect = { partySection = it },
            )
        } else if (tab == OperatingMasterTab.Principals) {
            // Other verticals keep a single contacts list; default kind stays CUSTOMER.
        }
        MasterField(if (tab == OperatingMasterTab.Principals) "Business / Contact Name" else "Name", name, theme) { name = it }
        MasterField("Code (optional)", code, theme) { code = it }
        if (isSku) {
            Text("Unit category", color = theme.body, fontFamily = PlusJakartaSans, fontSize = 12.sp)
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                OperatingMomentCatalog.unitCategories.forEach { category ->
                    val on = unitCategory == category
                    Text(
                        category,
                        color = if (on) theme.canvas else theme.ink,
                        fontFamily = PlusJakartaSans,
                        fontSize = 12.sp,
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .background(if (on) theme.accent else theme.inset)
                            .clickable { unitCategory = category }
                            .padding(horizontal = 10.dp, vertical = 7.dp),
                    )
                }
            }
            Text("Unit", color = theme.body, fontFamily = PlusJakartaSans, fontSize = 12.sp)
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                OperatingMomentCatalog.unitsForCategory(unitCategory).forEach { entry ->
                    val on = unit == entry.label || unit.equals(entry.code, ignoreCase = true)
                    Text(
                        entry.label,
                        color = if (on) theme.canvas else theme.ink,
                        fontFamily = PlusJakartaSans,
                        fontSize = 13.sp,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(if (on) theme.accent else theme.inset)
                            .border(1.dp, if (on) theme.accent else theme.border, RoundedCornerShape(10.dp))
                            .clickable { unit = entry.label }
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                    )
                }
            }
            MasterField("Packaging conversion to base", conversionToBase, theme, KeyboardType.Decimal) { conversionToBase = it }
            Text(
                "How many base units this packaging holds (e.g. 12 for a dozen). Leave blank when the unit is already base.",
                color = theme.body,
                fontFamily = PlusJakartaSans,
                fontSize = 11.sp,
            )
            MasterField("Sell price (optional)", sellPrice, theme, KeyboardType.Decimal) { sellPrice = it }
            MasterField("Purchase price (optional)", purchasePrice, theme, KeyboardType.Decimal) { purchasePrice = it }
            MasterField("MRP (optional)", mrp, theme, KeyboardType.Decimal) { mrp = it }
            Text("GST", color = theme.body, fontFamily = PlusJakartaSans, fontSize = 12.sp)
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf("Default", "Included", "Added").forEach { label ->
                    val wire = when (label) {
                        "Included" -> "YES"
                        "Added" -> "NO"
                        else -> ""
                    }
                    // Sale and purchase GST inclusion are the same on a SKU.
                    val on = saleIncludes == wire || (saleIncludes.isBlank() && purchaseIncludes == wire)
                    Text(
                        label,
                        color = if (on) theme.canvas else theme.ink,
                        fontFamily = PlusJakartaSans,
                        fontSize = 12.sp,
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .background(if (on) theme.accent else theme.inset)
                            .clickable {
                                saleIncludes = wire
                                purchaseIncludes = wire
                            }
                            .padding(horizontal = 10.dp, vertical = 7.dp),
                    )
                }
            }
            MasterField("HSN (2/4/6/8)", hsn, theme) { typed ->
                hsn = typed.filter { it.isDigit() }.take(8)
                scope.launch {
                    repo.searchHsn(hsn.ifBlank { typed }, 8).onSuccess { payload ->
                        hsnHits = payload.results
                        hsnNote = payload.note
                    }
                }
            }
            hsnHits.take(6).forEach { row ->
                Text(
                    listOfNotNull(row.code, row.description.takeIf { it.isNotBlank() }, row.gstRate?.let { "$it%" }).joinToString(" · "),
                    color = theme.ink,
                    fontFamily = PlusJakartaSans,
                    fontSize = 12.sp,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(10.dp))
                        .border(1.dp, theme.border, RoundedCornerShape(10.dp))
                        .clickable {
                            hsn = row.code.filter { it.isDigit() }.take(8)
                            row.gstRate?.takeIf { it.isNotBlank() }?.let { gstRate = it }
                            hsnHits = emptyList()
                        }
                        .padding(horizontal = 10.dp, vertical = 8.dp),
                )
            }
            hsnNote?.takeIf { it.isNotBlank() }?.let {
                Text(it, color = theme.body, fontFamily = PlusJakartaSans, fontSize = 11.sp)
            }
            MasterField("GST rate % (optional)", gstRate, theme, KeyboardType.Decimal) { gstRate = it }
        }
        if (tab == OperatingMasterTab.Principals || tab == OperatingMasterTab.Locations) {
            MasterField("GSTIN (optional)", gstin, theme) { gstin = it.uppercase() }
            if (tab == OperatingMasterTab.Principals) {
                OperatingPickerRow(
                    label = "Billing state",
                    value = state,
                    theme = theme,
                    hint = IndiaStateCatalog.gstinStateHint(gstin, state),
                    placeholder = "Pick a state",
                    onClick = { picker = true },
                )
            } else if (gstin.isNotBlank()) {
                Text(
                    IndiaStateCatalog.gstinStateHint(gstin, state)
                        ?: "GSTIN drives place of supply on this branch",
                    color = theme.body,
                    fontFamily = PlusJakartaSans,
                    fontSize = 11.sp,
                )
            }
        }
        if (parents.isNotEmpty()) {
            Text("Attach to", color = theme.body, fontFamily = PlusJakartaSans, fontSize = 12.sp)
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                parents.forEach { parent ->
                    val on = parentId == parent.id
                    Text(
                        parent.name,
                        color = if (on) theme.canvas else theme.ink,
                        fontFamily = PlusJakartaSans,
                        fontSize = 13.sp,
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .background(if (on) theme.accent else theme.inset)
                            .border(1.dp, if (on) theme.accent else theme.border, RoundedCornerShape(10.dp))
                            .clickable { parentId = if (on) "" else parent.id }
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                    )
                }
            }
        }
        if (dist) {
            when (tab) {
                OperatingMasterTab.Principals -> {
                    DistChipRow("GST registration", DistributionMasterCopy.gstRegistrations, gstRegistration, theme) { gstRegistration = it }
                    Text(DistributionMasterCopy.gstRegistrationNote(gstRegistration), color = theme.body, fontFamily = PlusJakartaSans, fontSize = 11.sp)
                    MasterField("Phone (optional)", phone, theme, KeyboardType.Phone) { phone = it }
                    MasterField("Email (optional)", email, theme, KeyboardType.Email) { email = it }
                    DistChipRow("Payment terms", DistributionMasterCopy.paymentTerms.map { it to it }, paymentTerms, theme) {
                        paymentTerms = if (paymentTerms == it) "" else it
                    }
                    MasterField("Address (optional)", address, theme) { address = it }
                    DistChipRow("Preferred", listOf("Yes" to "YES", "No" to "NO"), if (preferred) "YES" else "NO", theme) { preferred = it == "YES" }
                }
                OperatingMasterTab.Locations -> {
                    MasterField(if (isRoute) "Route lead / salesman (optional)" else "Warehouse in-charge (optional)", leadName, theme) { leadName = it }
                    if (!isRoute) MasterField("Invoice printer (optional)", printer, theme) { printer = it }
                }
                OperatingMasterTab.Catalogue -> {
                    DistChipRow("Category", DistributionMasterCopy.skuCategories.map { it to it }, skuCategory, theme) {
                        skuCategory = if (skuCategory == it) "" else it
                    }
                    MasterField("Pack / case size (optional)", pack, theme) { pack = it }
                }
                else -> Unit
            }
            DistChipRow("Status", DistributionMasterCopy.statuses, masterStatus, theme) { masterStatus = it }
        } else if (trd) {
            when (tab) {
                OperatingMasterTab.Principals -> {
                    DistChipRow("GST registration", TradingMasterCopy.gstRegistrations, gstRegistration, theme) { gstRegistration = it }
                    Text(DistributionMasterCopy.gstRegistrationNote(gstRegistration), color = theme.body, fontFamily = PlusJakartaSans, fontSize = 11.sp)
                    MasterField("Phone", phone, theme, KeyboardType.Phone) { phone = it }
                    MasterField("Email (optional)", email, theme, KeyboardType.Email) { email = it }
                    DistChipRow("Type", TradingMasterCopy.partyCategories.map { it to it }, partyCategory, theme) {
                        partyCategory = if (partyCategory == it) "" else it
                    }
                    DistChipRow("Payment terms", TradingMasterCopy.paymentTerms.map { it to it }, paymentTerms, theme) {
                        paymentTerms = if (paymentTerms == it) "" else it
                    }
                    MasterField("Address", address, theme) { address = it }
                    DistChipRow("Status", TradingMasterCopy.partyStatuses, TradingMasterCopy.partyStatusChip(masterStatus, preferred), theme) { chip ->
                        val (status, pref) = TradingMasterCopy.partyStatusWire(chip)
                        masterStatus = status
                        preferred = pref
                    }
                }
                OperatingMasterTab.Locations -> {
                    DistChipRow("Challan printer", TradingMasterCopy.challanPrinters.map { it to it }, printer, theme) {
                        printer = if (printer == it) "" else it
                    }
                    MasterField("Display order", displayOrder, theme, KeyboardType.Number) { input -> displayOrder = input.filter { it.isDigit() } }
                    TrdMultiChipRow("Holds stock", TradingMasterCopy.holdsStock, holdsCategories, theme) {
                        holdsCategories = TradingMasterCopy.toggle(holdsCategories, it)
                    }
                    MasterField("Sales exec (optional)", leadName, theme) { leadName = it }
                    DistChipRow("Status", TradingMasterCopy.locationStatuses, masterStatus, theme) { masterStatus = it }
                }
                OperatingMasterTab.Catalogue -> {
                    DistChipRow("Category", TradingMasterCopy.skuCategories.map { it to it }, skuCategory, theme) {
                        skuCategory = if (skuCategory == it) "" else it
                    }
                    MasterField("Pack / case size (optional)", pack, theme) { pack = it }
                    val warehouses = model.masters.orEmpty().filter { it.kind.uppercase() in setOf("WAREHOUSE", "LOCATION") }
                    if (warehouses.isNotEmpty()) {
                        DistChipRow("Default warehouse", warehouses.map { it.name to it.id }, defaultWarehouseId, theme) {
                            defaultWarehouseId = if (defaultWarehouseId == it) "" else it
                        }
                    }
                    MasterField("Barcode / EAN (optional)", barcode, theme, KeyboardType.Number) { barcode = it }
                    DistChipRow("Track batch / expiry", TradingMasterCopy.trackBatchOptions, if (trackBatch) "ON" else "OFF", theme) {
                        trackBatch = it == "ON"
                    }
                    DistChipRow("Status", TradingMasterCopy.statuses, masterStatus, theme) { masterStatus = it }
                }
                else -> Unit
            }
        }
        if (OperatingChromeState.consumerChrome) {
            when (tab) {
                OperatingMasterTab.Catalogue -> {
                    DistChipRow(
                        "Offering",
                        listOf("Service" to "NO", "Package" to "YES"),
                        if (isPackage) "YES" else "NO",
                        theme,
                    ) { isPackage = it == "YES" }
                    Text(
                        "A package is a SERVICE master with a payload flag. It is not a new kind.",
                        color = theme.body,
                        fontFamily = PlusJakartaSans,
                        fontSize = 11.sp,
                    )
                }
                OperatingMasterTab.Locations -> {
                    DistChipRow(
                        "Kind",
                        listOf("Room" to "LOCATION", "Staff" to "STAFF"),
                        consumerLocationKind,
                        theme,
                    ) { consumerLocationKind = it }
                }
                else -> Unit
            }
        }
        // Archive only for table-backed masters — EVENT rows promote via Create, no version.
        val tableBacked = existing != null && existing.source != "EVENT"
        if (tableBacked) {
            Text(
                "Archive",
                color = theme.negative,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
                modifier = Modifier
                    .clip(RoundedCornerShape(10.dp))
                    .border(1.dp, theme.negative.copy(alpha = 0.5f), RoundedCornerShape(10.dp))
                    .clickable(enabled = !saving) {
                        scope.launch {
                            saving = true
                            val archiveCompanyId = model.companyId?.takeIf { it.isNotBlank() } ?: context.companyId.orEmpty()
                            repo.archiveMaster(archiveCompanyId, existing!!.id, existing.version).fold(
                                onSuccess = {
                                    if (model.subtype.equals("MADE_TO_ORDER", ignoreCase = true)) {
                                        com.example.momentra.ui.shell.business.mto.MtoToastHost.show(
                                            com.example.momentra.ui.shell.business.mto.MtoToastKind.Deleted,
                                            entity = existing.name.ifBlank { "this record" },
                                        )
                                    }
                                    onSaved()
                                },
                                onFailure = { localError = it.message; saving = false },
                            )
                        }
                    }
                    .padding(horizontal = 12.dp, vertical = 9.dp),
            )
        }
        mfgExtrasContent()
        if (localError != null) {
            Text(localError ?: "", color = theme.negative, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        }
        Text(
            saveLabel,
            color = theme.canvas,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.SemiBold,
            fontSize = 14.sp,
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(theme.accent)
                .clickable(enabled = !saving && name.isNotBlank()) {
                    val companyId = model.companyId?.takeIf { it.isNotBlank() } ?: context.companyId ?: return@clickable
                    val baseDraft = OperatingMasterDraft(
                        kind = kind,
                        name = name,
                        code = code,
                        unit = unit,
                        conversionToBase = if (isSku) {
                            CreateSkuRules.resolvedConversion(unit, conversionToBase).orEmpty()
                        } else {
                            conversionToBase
                        },
                        dimension = if (isSku) CreateSkuRules.dimensionForCategory(unitCategory) else "",
                        barcode = barcode,
                        tracked = if (isSku) trackBatch else null,
                        sellPrice = sellPrice,
                        purchasePrice = purchasePrice,
                        mrp = mrp,
                        hsn = hsn,
                        gstRate = gstRate,
                        salePriceIncludesGst = saleIncludes,
                        purchasePriceIncludesGst = purchaseIncludes,
                        gstin = gstin,
                        billingState = state,
                        parentMasterId = parentId,
                        momentId = context.momentId,
                        gstRegistration = if (extras && tab == OperatingMasterTab.Principals) gstRegistration else "",
                        status = if (extras) masterStatus else "",
                        payload = if (!extras) null else DistributionMasterCopy.mergePayload(
                            existingPayload,
                            if (trd) when (tab) {
                                OperatingMasterTab.Principals -> mapOf(
                                    "phone" to phone,
                                    "email" to email,
                                    "partyCategory" to partyCategory,
                                    "paymentTerms" to paymentTerms,
                                    "address" to address,
                                    "preferred" to preferred,
                                    "gstRegistration" to gstRegistration,
                                )
                                OperatingMasterTab.Locations -> mapOf(
                                    "printer" to printer,
                                    "displayOrder" to displayOrder.toIntOrNull(),
                                    "holdsCategories" to holdsCategories.takeIf { it.isNotEmpty() },
                                    "leadName" to leadName,
                                )
                                OperatingMasterTab.Catalogue -> mapOf(
                                    "category" to skuCategory,
                                    "pack" to pack,
                                    "defaultWarehouseMasterId" to defaultWarehouseId,
                                    "barcode" to barcode,
                                    "trackBatch" to trackBatch,
                                )
                                else -> emptyMap()
                            } else when (tab) {
                                OperatingMasterTab.Principals -> mapOf(
                                    "phone" to phone,
                                    "email" to email,
                                    "paymentTerms" to paymentTerms,
                                    "address" to address,
                                    "preferred" to preferred,
                                    "gstRegistration" to gstRegistration,
                                )
                                OperatingMasterTab.Locations -> mapOf("leadName" to leadName, "printer" to printer)
                                OperatingMasterTab.Catalogue -> mapOf(
                                    "category" to skuCategory,
                                    "pack" to pack,
                                    "isPackage" to isPackage,
                                    "package" to isPackage,
                                    "defaultWarehouseMasterId" to defaultWarehouseId,
                                    "barcode" to barcode,
                                    "trackBatch" to trackBatch,
                                )
                                else -> emptyMap()
                            },
                        ),
                    )
                    val draft = mfgDraft(baseDraft) ?: return@clickable
                    scope.launch {
                        saving = true
                        localError = null
                        // EVENT-derived rows have no table version — promote with CREATE.
                        val result = if (existing == null || existing.source == "EVENT") {
                            repo.createMaster(companyId, draft.toCreateBody())
                        } else {
                            repo.updateMaster(companyId, existing.id, draft.toUpdateBody(existing.version))
                        }
                        result.fold(
                            onSuccess = {
                                if (model.subtype.equals("MADE_TO_ORDER", ignoreCase = true)) {
                                    com.example.momentra.ui.shell.business.mto.MtoToastHost.show(
                                        com.example.momentra.ui.shell.business.mto.MtoToastCatalog.forMasterCreated(
                                            kind = kind,
                                            entity = name.ifBlank { "this record" },
                                        ),
                                    )
                                }
                                onSaved()
                            },
                            onFailure = { localError = it.message; onError(it.message ?: "Could not save"); saving = false },
                        )
                    }
                }
                .padding(vertical = 13.dp),
            textAlign = androidx.compose.ui.text.style.TextAlign.Center,
        )
        if (extras) {
            Text(
                if (trd) TradingMasterCopy.saveFootnote(tab) else DistributionMasterCopy.saveFootnote(tab),
                color = theme.body,
                fontFamily = PlusJakartaSans,
                fontSize = 10.sp,
                modifier = Modifier.fillMaxWidth(),
                textAlign = androidx.compose.ui.text.style.TextAlign.Center,
            )
        }
        Text(
            "Close",
            color = theme.body,
            fontFamily = PlusJakartaSans,
            fontSize = 13.sp,
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .clickable(onClick = onDismiss)
                .padding(vertical = 10.dp),
            textAlign = androidx.compose.ui.text.style.TextAlign.Center,
        )
    }
    }

    if (picker) {
        IndiaStateSheet(
            selected = state,
            theme = theme,
            onDismiss = { picker = false },
            onPick = { picked ->
                state = picked.name
                picker = false
            },
        )
    }
}

private val JakartSansBold = PlusJakartaSans

/** `2566:32380` / `2558:29912` — a dated list with per-SKU prices. */
@Composable
private fun OperatingPriceListForm(
    masters: List<OperatingMasterDto>,
    context: OperatingMasterContext,
    theme: OperatingSheetTheme,
    trading: Boolean = false,
    onDismiss: () -> Unit,
    onSaved: () -> Unit,
    onError: (String) -> Unit,
) {
    val repo = remember { BusinessSliceRepository() }
    // TRD-FORM price list `5:18290` — margin, scheme %, min order (Trading only).
    var marginPct by remember { mutableStateOf("") }
    var schemePct by remember { mutableStateOf("") }
    var minOrder by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    var name by remember { mutableStateOf("") }
    var channel by remember { mutableStateOf("") }
    var validTo by remember { mutableStateOf("") }
    var gstRate by remember { mutableStateOf("") }
    var prices by remember { mutableStateOf<Map<String, String>>(emptyMap()) }
    var saving by remember { mutableStateOf(false) }
    var localError by remember { mutableStateOf<String?>(null) }

    Column(
        Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 17.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(if (trading) "Create price list" else "New price list", color = theme.ink, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 22.sp)
        if (trading) {
            Text(TradingMasterCopy.tabSubtitle(OperatingMasterTab.PriceLists), color = theme.body, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        }
        MasterField("Name", name, theme) { name = it }
        if (trading) {
            DistChipRow("Channel", TradingMasterCopy.priceListChannels.map { it to it }, channel, theme) {
                channel = if (channel == it) "" else it
            }
            MasterField("Default margin % (optional)", marginPct, theme, KeyboardType.Decimal) { marginPct = it }
            MasterField("Scheme % (optional · blank = Off)", schemePct, theme, KeyboardType.Decimal) { schemePct = it }
            MasterField("Min order (optional)", minOrder, theme, KeyboardType.Decimal) { minOrder = it }
        } else {
            MasterField("Channel (optional)", channel, theme) { channel = it }
        }
        MasterField("Valid to (YYYY-MM-DD)", validTo, theme) { validTo = it }
        MasterField("GST rate %", gstRate, theme, KeyboardType.Decimal) { gstRate = it }
        if (masters.isEmpty()) {
            Text(
                "Create a SKU first — a price list prices SKUs, it does not invent them.",
                color = theme.body,
                fontFamily = PlusJakartaSans,
                fontSize = 12.sp,
            )
        }
        masters.forEach { master ->
            val value = prices[master.id].orEmpty()
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    master.name,
                    color = theme.ink,
                    fontFamily = PlusJakartaSans,
                    fontSize = 13.sp,
                    modifier = Modifier.weight(1f),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Box(Modifier.width(110.dp)) {
                    MasterField("Price", value, theme, KeyboardType.Decimal) { input ->
                        prices = prices + (master.id to input)
                    }
                }
            }
        }
        if (localError != null) {
            Text(localError ?: "", color = theme.negative, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        }
        Text(
            if (saving) "Saving…" else if (trading) TradingMasterCopy.saveCta(OperatingMasterTab.PriceLists) else "Create price list",
            color = theme.canvas,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.SemiBold,
            fontSize = 14.sp,
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(theme.accent)
                .clickable(enabled = !saving && name.isNotBlank()) {
                    val companyId = context.companyId ?: return@clickable
                    val lines = prices.entries
                        .filter { it.value.isNotBlank() }
                        .map { OperatingPriceListLineBody(masterId = it.key, price = it.value.trim()) }
                    scope.launch {
                        saving = true
                        repo.createPriceList(
                            companyId,
                            OperatingPriceListBody(
                                name = name.trim(),
                                validFrom = LocalDate.now().toString(),
                                momentId = context.momentId,
                                channel = channel.trim().ifBlank { null },
                                gstRate = gstRate.trim().ifBlank { null },
                                validTo = validTo.trim().ifBlank { null },
                                marginPct = marginPct.trim().ifBlank { null }?.takeIf { trading },
                                schemePct = schemePct.trim().ifBlank { null }?.takeIf { trading },
                                minOrder = minOrder.trim().ifBlank { null }?.takeIf { trading },
                                lines = lines.ifEmpty { null },
                            ),
                        ).fold(
                            onSuccess = { onSaved() },
                            onFailure = { localError = it.message; onError(it.message ?: "Could not save"); saving = false },
                        )
                    }
                }
                .padding(vertical = 13.dp),
            textAlign = androidx.compose.ui.text.style.TextAlign.Center,
        )
        Text(
            "Close",
            color = theme.body,
            fontFamily = PlusJakartaSans,
            fontSize = 13.sp,
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .clickable(onClick = onDismiss)
                .padding(vertical = 10.dp),
            textAlign = androidx.compose.ui.text.style.TextAlign.Center,
        )
    }
}

@Composable
private fun MasterField(
    label: String,
    value: String,
    theme: OperatingSheetTheme,
    keyboard: KeyboardType = KeyboardType.Text,
    onValueChange: (String) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(label, color = theme.body, fontFamily = PlusJakartaSans, fontSize = 11.sp)
        BasicTextField(
            value = value,
            onValueChange = onValueChange,
            singleLine = true,
            textStyle = TextStyle(color = theme.ink, fontFamily = PlusJakartaSans, fontSize = 14.sp),
            cursorBrush = SolidColor(theme.accent),
            keyboardOptions = KeyboardOptions(keyboardType = keyboard),
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(theme.inset)
                .border(1.dp, theme.border, RoundedCornerShape(12.dp))
                .padding(horizontal = 12.dp, vertical = 11.dp),
        )
    }
}

internal fun defaultKindFor(tab: OperatingMasterTab): String = when {
    OperatingChromeState.restaurantChrome && tab == OperatingMasterTab.Catalogue -> "MENU_DISH"
    OperatingChromeState.restaurantChrome && tab == OperatingMasterTab.Locations -> "STATION"
    OperatingChromeState.consumerChrome && tab == OperatingMasterTab.Catalogue -> "SERVICE"
    OperatingChromeState.consumerChrome && tab == OperatingMasterTab.Locations -> "LOCATION"
    OperatingChromeState.consumerChrome && tab == OperatingMasterTab.Principals -> "CUSTOMER"
    else -> when (tab) {
        OperatingMasterTab.Principals -> "CUSTOMER"
        OperatingMasterTab.Catalogue -> "SKU"
        OperatingMasterTab.Locations -> "WAREHOUSE"
        OperatingMasterTab.PriceLists -> "PRICE_LIST"
        OperatingMasterTab.Invite -> "CHANNEL"
    }
}

/** TRD-FORM multi-select chip row (Holds stock `5:18086`). */
@Composable
private fun TrdMultiChipRow(
    label: String,
    options: List<String>,
    selected: List<String>,
    theme: OperatingSheetTheme,
    onToggle: (String) -> Unit,
) {
    Text(label, color = theme.body, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    Row(
        Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        options.forEach { option ->
            val on = selected.any { it.equals(option, ignoreCase = true) }
            Text(
                option,
                color = if (on) theme.canvas else theme.ink,
                fontFamily = PlusJakartaSans,
                fontSize = 12.sp,
                modifier = Modifier
                    .clip(RoundedCornerShape(10.dp))
                    .background(if (on) theme.accent else theme.inset)
                    .border(1.dp, if (on) theme.accent else theme.border, RoundedCornerShape(10.dp))
                    .clickable { onToggle(option) }
                    .padding(horizontal = 10.dp, vertical = 7.dp),
            )
        }
    }
}

/** DST-FORM chip row (label → wire code). */
@Composable
private fun DistChipRow(
    label: String,
    options: List<Pair<String, String>>,
    selected: String,
    theme: OperatingSheetTheme,
    onPick: (String) -> Unit,
) {
    Text(label, color = theme.body, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    Row(
        Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        options.forEach { (text, code) ->
            val on = selected.equals(code, ignoreCase = true)
            Text(
                text,
                color = if (on) theme.canvas else theme.ink,
                fontFamily = PlusJakartaSans,
                fontSize = 12.sp,
                modifier = Modifier
                    .clip(RoundedCornerShape(10.dp))
                    .background(if (on) theme.accent else theme.inset)
                    .border(1.dp, if (on) theme.accent else theme.border, RoundedCornerShape(10.dp))
                    .clickable { onPick(code) }
                    .padding(horizontal = 10.dp, vertical = 7.dp),
            )
        }
    }
}


@Composable
private fun PartySectionBar(
    selected: PartyMasterSection,
    distribution: Boolean,
    theme: OperatingSheetTheme,
    onSelect: (PartyMasterSection) -> Unit,
) {
    Row(
        Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        PartyMasterSection.entries.forEach { section ->
            val on = selected == section
            Text(
                section.title(distribution),
                color = if (on) theme.canvas else theme.ink,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.SemiBold,
                fontSize = 13.sp,
                modifier = Modifier
                    .clip(RoundedCornerShape(999.dp))
                    .background(if (on) theme.accent else theme.inset)
                    .border(1.dp, if (on) theme.accent else theme.border, RoundedCornerShape(999.dp))
                    .clickable { onSelect(section) }
                    .padding(horizontal = 14.dp, vertical = 8.dp),
            )
        }
    }
}
