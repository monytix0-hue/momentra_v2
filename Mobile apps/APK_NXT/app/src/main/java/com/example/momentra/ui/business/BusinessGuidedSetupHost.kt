package com.example.momentra.ui.business

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.BizMomentDto
import com.example.momentra.data.repository.BusinessRepository
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.UnifiedObsidian
import kotlinx.coroutines.launch

/**
 * Industry guided setup bound to /v1/biz setup-draft → update → validate → activate.
 * Stages come from [BusinessMomentCatalog] (Trading V5 / Retail V2.3 / Mfg V8.1 / Marketing V6).
 */
@Composable
fun BusinessGuidedSetupHost(
    companyId: String,
    companyName: String?,
    type: BizMomentTypeId,
    existingDraft: BizMomentDto? = null,
    repo: BusinessRepository = remember { BusinessRepository() },
    onBack: () -> Unit,
    onClose: () -> Unit,
    onDiscarded: () -> Unit,
    onActivated: (BizMomentDto) -> Unit,
    modifier: Modifier = Modifier,
) {
    val spec = remember(type) { BusinessMomentCatalog.byApiCode(type.apiCode)!! }
    val scope = rememberCoroutineScope()
    var stageIndex by remember { mutableIntStateOf(0) }
    var momentName by remember { mutableStateOf(existingDraft?.displayName.orEmpty()) }
    var description by remember { mutableStateOf("") }
    var operatingModel by remember {
        mutableStateOf(existingDraft?.operatingModel ?: spec.defaultOperatingModel.orEmpty())
    }
    var capabilities by remember {
        mutableStateOf(
            (existingDraft?.setupConfig?.get("capabilities") as? List<*>)
                ?.mapNotNull { it as? String }
                ?.toSet()
                ?: emptySet(),
        )
    }
    var fieldNotes by remember {
        mutableStateOf(
            (existingDraft?.setupConfig ?: emptyMap()).mapValues { (_, v) -> v?.toString().orEmpty() }
                .toMutableMap(),
        )
    }
    var draft by remember { mutableStateOf(existingDraft) }
    var saving by remember { mutableStateOf(false) }
    var banner by remember { mutableStateOf<String?>(null) }
    var showDiscard by remember { mutableStateOf(false) }
    var showMore by remember { mutableStateOf(false) }

    val stages = spec.stages
    val stage = stages[stageIndex.coerceIn(0, stages.lastIndex)]
    val isReview = stage.id == "review"

    fun setupConfigSnapshot(): Map<String, Any?> = buildMap {
        putAll(fieldNotes.filterValues { it.isNotBlank() })
        if (capabilities.isNotEmpty()) put("capabilities", capabilities.toList())
        put("stageId", stage.id)
        put("stageIndex", stageIndex)
    }

    fun persistDraft(then: (BizMomentDto) -> Unit = {}) {
        scope.launch {
            saving = true
            banner = null
            val name = momentName.trim().ifBlank { spec.shortName }
            val result = if (draft == null) {
                repo.createSetupDraft(
                    companyId = companyId,
                    momentType = type.apiCode,
                    displayName = name,
                    description = description.takeIf { it.isNotBlank() },
                    operatingModel = operatingModel.takeIf { it.isNotBlank() },
                    setupConfig = setupConfigSnapshot(),
                )
            } else {
                repo.updateSetup(
                    momentId = draft!!.momentId,
                    companyId = companyId,
                    displayName = name,
                    description = description.takeIf { it.isNotBlank() },
                    operatingModel = operatingModel.takeIf { it.isNotBlank() },
                    setupConfig = setupConfigSnapshot(),
                    expectedVersion = draft!!.version,
                )
            }
            saving = false
            result.onSuccess {
                draft = it
                then(it)
            }.onFailure { e ->
                banner = e.message ?: "Could not save setup draft."
            }
        }
    }

    fun activate() {
        scope.launch {
            saving = true
            banner = null
            val name = momentName.trim()
            if (name.isBlank()) {
                saving = false
                banner = "Enter a Moment name before activating."
                stageIndex = 0
                return@launch
            }
            // Ensure latest draft exists and is validated.
            val ensure = if (draft == null) {
                repo.createSetupDraft(
                    companyId = companyId,
                    momentType = type.apiCode,
                    displayName = name,
                    description = description.takeIf { it.isNotBlank() },
                    operatingModel = operatingModel.takeIf { it.isNotBlank() }
                        ?: spec.defaultOperatingModel,
                    setupConfig = setupConfigSnapshot(),
                )
            } else {
                repo.updateSetup(
                    momentId = draft!!.momentId,
                    companyId = companyId,
                    displayName = name,
                    description = description.takeIf { it.isNotBlank() },
                    operatingModel = operatingModel.takeIf { it.isNotBlank() }
                        ?: spec.defaultOperatingModel,
                    setupConfig = setupConfigSnapshot(),
                    expectedVersion = draft!!.version,
                )
            }
            ensure.onFailure { e ->
                saving = false
                banner = e.message ?: "Draft update failed."
                return@launch
            }
            val ensured = ensure.getOrThrow()
            draft = ensured
            val validation = repo.validateSetup(ensured.momentId, companyId)
            validation.onFailure { e ->
                saving = false
                banner = e.message ?: "Validation failed."
                return@launch
            }
            val v = validation.getOrThrow()
            if (v.valid != true) {
                saving = false
                banner = v.errors?.joinToString(" · ")?.ifBlank { "Setup incomplete." }
                    ?: "Setup incomplete."
                return@launch
            }
            val activated = repo.activateMoment(
                momentId = ensured.momentId,
                companyId = companyId,
                expectedVersion = ensured.version,
            )
            saving = false
            activated.onSuccess { onActivated(it) }
                .onFailure { e -> banner = e.message ?: "Activation failed." }
        }
    }

    Column(
        modifier
            .fillMaxSize()
            .background(UnifiedObsidian.Canvas)
            .imePadding(),
    ) {
        BizSetupTopBar(
            title = "Moment setup",
            onBack = {
                if (stageIndex > 0) stageIndex -= 1
                else onBack()
            },
            onClose = {
                persistDraft { onClose() }
            },
        )

        Column(
            Modifier
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Text(
                companyName?.takeIf { it.isNotBlank() } ?: "Company workspace",
                color = UnifiedObsidian.TextSecondary,
                fontSize = 12.sp,
            )
            BizSetupProgress(current = stageIndex, total = stages.size, accent = spec.accent)
            Text(stage.title, color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.Bold, fontSize = 22.sp)
            Text(
                "${spec.category} · Step ${stageIndex + 1} of ${stages.size}",
                color = UnifiedObsidian.TextSecondary,
                fontSize = 13.sp,
            )
            Text(stage.subtitle, color = UnifiedObsidian.TextSecondary, fontSize = 14.sp)

            when (stage.id) {
                "identity", "brand" -> {
                    BizSetupField(
                        label = "Moment name",
                        value = momentName,
                        onValueChange = { momentName = it },
                        placeholder = "e.g. ${spec.shortName} workspace",
                    )
                    BizSetupField(
                        label = "Description (optional)",
                        value = description,
                        onValueChange = { description = it },
                        placeholder = "What is this Moment for?",
                        singleLine = false,
                    )
                }
                "capabilities", "model" -> {
                    if (spec.capabilityChoices.isNotEmpty()) {
                        Text("Capabilities", color = UnifiedObsidian.TextSecondary, fontSize = 12.sp)
                        BizChipRow(
                            options = spec.capabilityChoices,
                            selected = capabilities,
                            onToggle = { code ->
                                capabilities = if (capabilities.contains(code)) capabilities - code
                                else capabilities + code
                            },
                            multi = true,
                            accent = spec.accent,
                        )
                    }
                    if (spec.defaultOperatingModel != null) {
                        Spacer(Modifier.height(4.dp))
                        Text("Operating model", color = UnifiedObsidian.TextSecondary, fontSize = 12.sp)
                        BizChipRow(
                            options = listOf(spec.defaultOperatingModel to spec.defaultOperatingModel) +
                                spec.capabilityChoices.map { it.first to it.second },
                            selected = setOfNotNull(operatingModel.takeIf { it.isNotBlank() }),
                            onToggle = { code -> operatingModel = code },
                            multi = false,
                            accent = spec.accent,
                        )
                    }
                }
                "client" -> {
                    BizSetupField(
                        label = "Client name",
                        value = fieldNotes["clientName"].orEmpty(),
                        onValueChange = { fieldNotes = fieldNotes.toMutableMap().also { m -> m["clientName"] = it } },
                        placeholder = "External client",
                    )
                }
                "review" -> {
                    BizReviewSummary(
                        rows = listOf(
                            "Moment" to momentName,
                            "Type" to spec.category,
                            "Operating model" to operatingModel,
                            "Capabilities" to capabilities.joinToString(", ").ifBlank { "—" },
                            "Notes captured" to fieldNotes.filterValues { it.isNotBlank() }.keys
                                .joinToString(", ").ifBlank { "Identity only" },
                        ),
                    )
                    Text(
                        "Activation is confirmed only after the server returns an authoritative Moment ID.",
                        color = UnifiedObsidian.TextSecondary,
                        fontSize = 12.sp,
                    )
                }
                else -> {
                    // Coverage stages: free-form notes mapped to approved fieldKeys (not invented required fields).
                    stage.fieldKeys.forEach { key ->
                        if (key == "momentName" || key == "description" || key == "operatingModel" ||
                            key == "capabilities" || key == "reviewAck"
                        ) {
                            return@forEach
                        }
                        BizSetupField(
                            label = key.replace(Regex("([A-Z])"), " $1").replaceFirstChar { it.uppercase() }
                                .replace("Note", " (optional)"),
                            value = fieldNotes[key].orEmpty(),
                            onValueChange = { v -> fieldNotes = fieldNotes.toMutableMap().also { m -> m[key] = v } },
                            placeholder = "Add details for ${stage.title.lowercase()}",
                            singleLine = false,
                        )
                    }
                    if (showMore) {
                        BizSetupField(
                            label = "More details",
                            value = fieldNotes["moreDetails"].orEmpty(),
                            onValueChange = { v -> fieldNotes = fieldNotes.toMutableMap().also { m -> m["moreDetails"] = v } },
                            placeholder = "Anything else for this stage",
                            singleLine = false,
                        )
                    } else {
                        MomentraSecondaryButton(label = "More details", onClick = { showMore = true })
                    }
                }
            }

            banner?.let {
                Text(it, color = MomentraTokens.Signal.Error, fontSize = 13.sp)
            }

            if (showDiscard) {
                Text("Discard this setup draft?", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold)
                Text("Saved progress on this device flow will be cleared. Server draft remains until an admin archives it.", color = UnifiedObsidian.TextSecondary, fontSize = 13.sp)
                MomentraPrimaryButton(
                    label = "Discard draft",
                    onClick = {
                        showDiscard = false
                        onDiscarded()
                    },
                )
                MomentraSecondaryButton(label = "Keep editing", onClick = { showDiscard = false })
            }
        }

        Column(
            Modifier
                .fillMaxWidth()
                .background(UnifiedObsidian.TopBar)
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            MomentraSecondaryButton(
                label = "Save & exit",
                enabled = !saving,
                onClick = { persistDraft { onClose() } },
            )
            MomentraSecondaryButton(
                label = "Discard draft",
                enabled = !saving,
                onClick = { showDiscard = true },
            )
            MomentraPrimaryButton(
                label = if (isReview) "Activate Moment" else "Continue →",
                enabled = !saving,
                loading = saving,
                onClick = {
                    if (stage.id == "identity" && momentName.isBlank()) {
                        banner = "Enter a Moment name"
                        return@MomentraPrimaryButton
                    }
                    if (isReview) activate()
                    else {
                        persistDraft {
                            if (stageIndex < stages.lastIndex) stageIndex += 1
                        }
                    }
                },
            )
        }
    }
}
