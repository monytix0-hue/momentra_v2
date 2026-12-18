package com.example.momentra.ui.business

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.repository.BusinessRepository
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.UnifiedObsidian
import kotlinx.coroutines.launch

private enum class MasterPhase { Gallery, List, Detail, Form }

/**
 * Shared master-data gallery / list / detail / add — pack momentra_shared_master_data_v1.
 */
@Composable
fun BusinessMasterDataHost(
    companyId: String,
    companyName: String?,
    momentId: String,
    repo: BusinessRepository = remember { BusinessRepository() },
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val scope = rememberCoroutineScope()
    var phase by remember { mutableStateOf(MasterPhase.Gallery) }
    var entity by remember { mutableStateOf(BizMasterEntity.PRODUCTS) }
    var filter by remember { mutableStateOf("Active") }
    var query by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var rows by remember { mutableStateOf<List<BizPickerItem>>(emptyList()) }
    var selected by remember { mutableStateOf<BizPickerItem?>(null) }
    var formName by remember { mutableStateOf("") }
    var formExtra by remember { mutableStateOf("") }
    var saving by remember { mutableStateOf(false) }
    var banner by remember { mutableStateOf<String?>(null) }

    fun loadList() {
        scope.launch {
            loading = true
            error = null
            val status = when (filter) {
                "Archived" -> "ARCHIVED"
                "All" -> null
                else -> "ACTIVE"
            }
            val result = when (entity) {
                BizMasterEntity.PRODUCTS, BizMasterEntity.MATERIALS ->
                    repo.searchProducts(companyId, momentId, q = query.ifBlank { null }, status = status)
                        .map { list ->
                            list.filter {
                                entity != BizMasterEntity.MATERIALS ||
                                    it.productKind.equals("MATERIAL", true)
                            }.map {
                                BizPickerItem(
                                    it.productId,
                                    it.displayName ?: "Product",
                                    listOfNotNull(it.skuCode, it.productKind, it.status).joinToString(" · "),
                                    it.companyId ?: companyId,
                                )
                            }
                        }
                BizMasterEntity.CATEGORIES ->
                    repo.searchCategories(companyId, momentId, q = query.ifBlank { null }, status = status)
                        .map { list ->
                            list.map {
                                BizPickerItem(
                                    it.categoryId,
                                    it.displayName ?: "Category",
                                    it.parentCategoryId?.let { "Subcategory" } ?: "Category",
                                    it.companyId ?: companyId,
                                )
                            }
                        }
                BizMasterEntity.CUSTOMERS ->
                    repo.searchParties(companyId, momentId, q = query.ifBlank { null }, role = "CUSTOMER", status = status)
                        .map { list ->
                            list.map {
                                BizPickerItem(
                                    it.partyId,
                                    it.displayName ?: "Customer",
                                    (it.roles ?: emptyList()).joinToString(", ").ifBlank { "Customer" },
                                    it.companyId ?: companyId,
                                )
                            }
                        }
                BizMasterEntity.SUPPLIERS ->
                    repo.searchParties(companyId, momentId, q = query.ifBlank { null }, role = "SUPPLIER", status = status)
                        .map { list ->
                            list.map {
                                BizPickerItem(
                                    it.partyId,
                                    it.displayName ?: "Supplier",
                                    (it.roles ?: emptyList()).joinToString(", ").ifBlank { "Supplier" },
                                    it.companyId ?: companyId,
                                )
                            }
                        }
                BizMasterEntity.LOCATIONS ->
                    repo.searchLocations(companyId, momentId, q = query.ifBlank { null }, status = status)
                        .map { list ->
                            list.map {
                                BizPickerItem(
                                    it.locationId,
                                    it.displayName ?: "Location",
                                    listOfNotNull(it.locationKind, it.status).joinToString(" · "),
                                    it.companyId ?: companyId,
                                )
                            }
                        }
                BizMasterEntity.UNITS ->
                    repo.listUoms(companyId).map { list ->
                        list.map {
                            BizPickerItem(
                                it.uomId,
                                it.displayName ?: it.code ?: "Unit",
                                it.code.orEmpty(),
                                it.companyId ?: companyId,
                            )
                        }
                    }
                BizMasterEntity.ACCOUNTS ->
                    repo.listAccounts(companyId).map { list ->
                        list.filter { filter != "Archived" || it.enabled == false }
                            .filter { filter != "Active" || it.enabled != false }
                            .filter {
                                query.isBlank() ||
                                    it.displayName.orEmpty().contains(query, true) ||
                                    it.accountCode.orEmpty().contains(query, true)
                            }
                            .map {
                                BizPickerItem(
                                    it.companyAccountId,
                                    it.displayName ?: it.accountCode ?: "Account",
                                    listOfNotNull(it.accountClass, it.accountCode).joinToString(" · "),
                                    companyId,
                                )
                            }
                    }
            }
            loading = false
            result.onSuccess { rows = it }.onFailure { error = it.message }
        }
    }

    LaunchedEffect(phase, entity, filter) {
        if (phase == MasterPhase.List) loadList()
    }

    Column(
        modifier
            .fillMaxSize()
            .background(UnifiedObsidian.Canvas)
            .imePadding(),
    ) {
        BizSetupTopBar(
            title = when (phase) {
                MasterPhase.Gallery -> "Business essentials"
                MasterPhase.List -> entity.title
                MasterPhase.Detail -> selected?.title ?: entity.title
                MasterPhase.Form -> if (selected == null) "Add new record" else "Edit record"
            },
            onBack = {
                when (phase) {
                    MasterPhase.Gallery -> onBack()
                    MasterPhase.List -> phase = MasterPhase.Gallery
                    MasterPhase.Detail -> phase = MasterPhase.List
                    MasterPhase.Form -> phase = if (selected != null) MasterPhase.Detail else MasterPhase.List
                }
            },
            onClose = onBack,
        )

        Column(
            Modifier
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Text(
                companyName ?: "Company workspace",
                color = UnifiedObsidian.TextSecondary,
                fontSize = 12.sp,
            )
            when (phase) {
                MasterPhase.Gallery -> {
                    Text("Manage shared company records.", color = UnifiedObsidian.TextSecondary)
                    BusinessMasterCatalog.entities.forEach { e ->
                        Row(
                            Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(16.dp))
                                .background(UnifiedObsidian.Raised)
                                .border(1.dp, UnifiedObsidian.Border, RoundedCornerShape(16.dp))
                                .clickable {
                                    entity = e
                                    phase = MasterPhase.List
                                    query = ""
                                    filter = "Active"
                                }
                                .padding(14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Column(Modifier.weight(1f)) {
                                Text(e.title, color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold)
                                Text(e.subtitle, color = UnifiedObsidian.TextSecondary, fontSize = 12.sp)
                            }
                            Text("›", color = e.accent)
                        }
                    }
                }
                MasterPhase.List -> {
                    BizSetupField(
                        label = "Search",
                        value = query,
                        onValueChange = { query = it },
                        placeholder = "Search ${entity.title.lowercase()}",
                    )
                    MomentraSecondaryButton(label = "Apply search", onClick = { loadList() })
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("Active", "Archived", "All").forEach { f ->
                            val on = filter == f
                            Text(
                                f,
                                color = if (on) UnifiedObsidian.Canvas else UnifiedObsidian.TextPrimary,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(99.dp))
                                    .background(if (on) entity.accent else UnifiedObsidian.Control)
                                    .clickable { filter = f }
                                    .padding(horizontal = 12.dp, vertical = 8.dp),
                                fontSize = 12.sp,
                            )
                        }
                    }
                    when {
                        loading -> CircularProgressIndicator(color = MomentraTokens.Business)
                        error != null -> Text(error!!, color = MomentraTokens.Signal.Error)
                        rows.isEmpty() -> Text("No matching records", color = UnifiedObsidian.TextSecondary)
                        else -> rows.forEach { row ->
                            Row(
                                Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(14.dp))
                                    .background(UnifiedObsidian.Raised)
                                    .clickable {
                                        selected = row
                                        phase = MasterPhase.Detail
                                    }
                                    .padding(14.dp),
                            ) {
                                Column {
                                    Text(row.title, color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.Medium)
                                    Text(row.subtitle, color = UnifiedObsidian.TextSecondary, fontSize = 12.sp)
                                }
                            }
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    if (entity.createCommand != null) {
                        MomentraPrimaryButton(
                            label = "+ Add new",
                            onClick = {
                                selected = null
                                formName = ""
                                formExtra = ""
                                banner = null
                                phase = MasterPhase.Form
                            },
                        )
                    } else {
                        Text(
                            "Accounts are enabled via opening cash/bank commands — list is read-only here.",
                            color = UnifiedObsidian.TextSecondary,
                            fontSize = 12.sp,
                        )
                    }
                }
                MasterPhase.Detail -> {
                    val row = selected
                    if (row == null) {
                        phase = MasterPhase.List
                    } else {
                        Text(row.title, color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.Bold, fontSize = 22.sp)
                        Text(row.subtitle, color = UnifiedObsidian.TextSecondary)
                        Text(
                            "Connected Moments & history appear when transactions use this record.",
                            color = UnifiedObsidian.TextSecondary,
                            fontSize = 13.sp,
                        )
                        if (entity.createCommand == "CreateProduct" || entity == BizMasterEntity.PRODUCTS) {
                            MomentraSecondaryButton(
                                label = "Archive / restore via UpdateProduct",
                                onClick = {
                                    scope.launch {
                                        saving = true
                                        banner = null
                                        val archiving = !row.subtitle.contains("ARCHIVED", true)
                                        val result = repo.postCommand(
                                            commandType = "UpdateProduct",
                                            companyId = companyId,
                                            momentId = momentId,
                                            payload = mapOf(
                                                "productId" to row.id,
                                                "status" to if (archiving) "ARCHIVED" else "ACTIVE",
                                            ),
                                        )
                                        saving = false
                                        result.onSuccess {
                                            banner = if (archiving) "Archived" else "Restored"
                                            loadList()
                                            phase = MasterPhase.List
                                        }.onFailure { banner = it.message }
                                    }
                                },
                            )
                        }
                        banner?.let { Text(it, color = MomentraTokens.Business) }
                    }
                }
                MasterPhase.Form -> {
                    Text(entity.title, color = UnifiedObsidian.TextSecondary, fontSize = 12.sp)
                    BizSetupField(
                        label = entity.formFields.firstOrNull() ?: "Name",
                        value = formName,
                        onValueChange = { formName = it },
                        placeholder = "Required",
                    )
                    if (entity.formFields.size > 1) {
                        BizSetupField(
                            label = "Notes / extra (${entity.formFields.drop(1).joinToString()})",
                            value = formExtra,
                            onValueChange = { formExtra = it },
                            placeholder = "Optional details from approved fields",
                            singleLine = false,
                        )
                    }
                    banner?.let { Text(it, color = MomentraTokens.Signal.Error) }
                    MomentraPrimaryButton(
                        label = if (saving) "Saving…" else "Save record",
                        enabled = !saving && formName.isNotBlank(),
                        loading = saving,
                        onClick = {
                            val cmd = entity.createCommand ?: return@MomentraPrimaryButton
                            scope.launch {
                                saving = true
                                banner = null
                                val payload = when (entity) {
                                    BizMasterEntity.PRODUCTS, BizMasterEntity.MATERIALS -> {
                                        val uoms = repo.listUoms(companyId).getOrNull().orEmpty()
                                        val uomId = uoms.firstOrNull()?.uomId
                                        if (uomId == null) {
                                            banner = "Create or load a unit of measure first."
                                            saving = false
                                            return@launch
                                        }
                                        buildMap<String, Any?> {
                                            put("displayName", formName.trim())
                                            put("baseUomId", uomId)
                                            if (entity == BizMasterEntity.MATERIALS) put("productKind", "MATERIAL")
                                            if (formExtra.isNotBlank()) put("attributesJson", mapOf("notes" to formExtra))
                                        }
                                    }
                                    BizMasterEntity.CATEGORIES -> mapOf("displayName" to formName.trim())
                                    BizMasterEntity.CUSTOMERS, BizMasterEntity.SUPPLIERS -> mapOf(
                                        "displayName" to formName.trim(),
                                        "contact" to mapOf("addressLine" to formExtra.takeIf { it.isNotBlank() }),
                                    )
                                    BizMasterEntity.LOCATIONS -> mapOf(
                                        "displayName" to formName.trim(),
                                        "locationKind" to "WAREHOUSE",
                                        "address" to mapOf("line1" to formExtra.takeIf { it.isNotBlank() }),
                                    )
                                    BizMasterEntity.UNITS -> {
                                        banner = "Unit conversion requires from/to UOM ids — use CreateUnitConversion with selected units."
                                        saving = false
                                        return@launch
                                    }
                                    else -> emptyMap()
                                }
                                val result = repo.postCommand(
                                    commandType = cmd,
                                    companyId = companyId,
                                    momentId = momentId,
                                    payload = payload,
                                )
                                saving = false
                                result.onSuccess {
                                    phase = MasterPhase.List
                                    loadList()
                                }.onFailure { banner = it.message }
                            }
                        },
                    )
                    MomentraSecondaryButton(label = "Cancel", onClick = { phase = MasterPhase.List })
                }
            }
        }
    }
}
