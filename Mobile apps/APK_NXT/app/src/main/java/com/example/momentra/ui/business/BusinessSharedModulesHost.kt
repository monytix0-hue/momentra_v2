package com.example.momentra.ui.business

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.BizActionCenterItemDto
import com.example.momentra.data.api.BizConnectedMomentEdgeDto
import com.example.momentra.data.api.BizIntelligenceInsightDto
import com.example.momentra.data.api.BizSearchHitDto
import com.example.momentra.data.repository.BusinessRepository
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.UnifiedObsidian
import kotlinx.coroutines.launch

private enum class SharedModuleTab {
    ACTION,
    SEARCH,
    CONNECTED,
    REPORTS,
    DOCUMENTS,
    INTELLIGENCE,
}

/**
 * Company-scoped shared Business modules (NXT-B08).
 * Entry from company workspace — not a permanent bottom-nav tab.
 */
@Composable
fun BusinessSharedModulesHost(
    companyId: String,
    companyName: String?,
    momentId: String?,
    repo: BusinessRepository = remember { BusinessRepository() },
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    var tab by remember { mutableStateOf(SharedModuleTab.ACTION) }
    val scope = rememberCoroutineScope()
    var banner by remember { mutableStateOf<String?>(null) }

    var actionItems by remember { mutableStateOf<List<BizActionCenterItemDto>>(emptyList()) }
    var actionLoading by remember { mutableStateOf(false) }

    var searchQ by remember { mutableStateOf("") }
    var searchHits by remember { mutableStateOf<List<BizSearchHitDto>>(emptyList()) }
    var searchLoading by remember { mutableStateOf(false) }

    var edges by remember { mutableStateOf<List<BizConnectedMomentEdgeDto>>(emptyList()) }
    var connectedNote by remember { mutableStateOf<String?>(null) }

    var insights by remember { mutableStateOf<List<BizIntelligenceInsightDto>>(emptyList()) }

    fun loadAction() {
        scope.launch {
            actionLoading = true
            banner = null
            repo.getActionCenter(companyId, momentId)
                .onSuccess { actionItems = it.items }
                .onFailure { banner = it.message }
            actionLoading = false
        }
    }

    fun loadConnected() {
        scope.launch {
            banner = null
            repo.getConnectedMoments(companyId, momentId)
                .onSuccess {
                    edges = it.items
                    connectedNote = it.unavailableReason
                }
                .onFailure { banner = it.message }
        }
    }

    fun loadIntel() {
        scope.launch {
            banner = null
            repo.getIntelligenceFacts(companyId, momentId)
                .onSuccess { insights = it.insights }
                .onFailure { banner = it.message }
        }
    }

    LaunchedEffect(companyId, momentId, tab) {
        when (tab) {
            SharedModuleTab.ACTION -> loadAction()
            SharedModuleTab.CONNECTED -> loadConnected()
            SharedModuleTab.INTELLIGENCE -> loadIntel()
            else -> Unit
        }
    }

    Column(
        modifier
            .fillMaxSize()
            .background(UnifiedObsidian.Canvas)
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Text(
            "← Company",
            color = MomentraTokens.Business,
            fontFamily = PlusJakartaSans,
            modifier = Modifier.clickable(onClick = onBack),
        )
        Text(
            companyName ?: "Company",
            color = UnifiedObsidian.TextPrimary,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = 24.sp,
        )
        Text(
            "Shared modules · source-backed only",
            color = UnifiedObsidian.TextSecondary,
            fontFamily = PlusJakartaSans,
            fontSize = 13.sp,
        )

        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            SharedModuleTab.entries.forEach { t ->
                val selected = tab == t
                Text(
                    when (t) {
                        SharedModuleTab.ACTION -> "Action"
                        SharedModuleTab.SEARCH -> "Search"
                        SharedModuleTab.CONNECTED -> "Connected"
                        SharedModuleTab.REPORTS -> "Reports"
                        SharedModuleTab.DOCUMENTS -> "Docs"
                        SharedModuleTab.INTELLIGENCE -> "Intel"
                    },
                    color = if (selected) UnifiedObsidian.Canvas else UnifiedObsidian.TextPrimary,
                    fontFamily = PlusJakartaSans,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    modifier = Modifier
                        .clip(RoundedCornerShape(10.dp))
                        .background(if (selected) MomentraTokens.Business else UnifiedObsidian.Control)
                        .clickable { tab = t }
                        .padding(horizontal = 10.dp, vertical = 8.dp),
                )
            }
        }

        banner?.let {
            Text(it, color = Color(0xFFFFB4A8), fontFamily = PlusJakartaSans, fontSize = 12.sp)
        }

        when (tab) {
            SharedModuleTab.ACTION -> {
                Text("Action Center", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.Bold, fontSize = 18.sp)
                Text(
                    "Approvals and open obligations from authoritative records. No invented attention.",
                    color = UnifiedObsidian.TextSecondary,
                    fontSize = 12.sp,
                )
                if (actionLoading) Text("Loading…", color = UnifiedObsidian.TextSecondary)
                if (!actionLoading && actionItems.isEmpty()) {
                    SharedCard {
                        Text("No active requests", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold)
                        Text("Empty is distinct from unavailable.", color = UnifiedObsidian.TextSecondary, fontSize = 12.sp)
                    }
                }
                actionItems.forEach { item ->
                    SharedCard {
                        Text(item.title ?: item.kind.orEmpty(), color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold)
                        Text(item.subtitle.orEmpty(), color = UnifiedObsidian.TextSecondary, fontSize = 12.sp)
                        Text(
                            "${item.lifecycleStatus.orEmpty()} · ${item.priority.orEmpty()} · ${item.requiredPermission.orEmpty()}",
                            color = UnifiedObsidian.TextSecondary,
                            fontSize = 11.sp,
                        )
                        if (item.eligibleActions.isNotEmpty()) {
                            Text(
                                "Actions: ${item.eligibleActions.joinToString()}",
                                color = MomentraTokens.Business,
                                fontSize = 11.sp,
                            )
                        }
                    }
                }
            }

            SharedModuleTab.SEARCH -> {
                Text("Business Search", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.Bold, fontSize = 18.sp)
                OutlinedTextField(
                    value = searchQ,
                    onValueChange = { searchQ = it },
                    modifier = Modifier.fillMaxWidth(),
                    placeholder = { Text("Search products, parties, locations, Moments") },
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedTextColor = UnifiedObsidian.TextPrimary,
                        unfocusedTextColor = UnifiedObsidian.TextPrimary,
                        focusedBorderColor = MomentraTokens.Business,
                        unfocusedBorderColor = UnifiedObsidian.Border,
                        cursorColor = MomentraTokens.Business,
                        focusedContainerColor = UnifiedObsidian.Control,
                        unfocusedContainerColor = UnifiedObsidian.Control,
                    ),
                    singleLine = true,
                )
                Text(
                    "Search",
                    color = UnifiedObsidian.Canvas,
                    fontWeight = FontWeight.SemiBold,
                    modifier = Modifier
                        .clip(RoundedCornerShape(12.dp))
                        .background(MomentraTokens.Business)
                        .clickable {
                            scope.launch {
                                searchLoading = true
                                banner = null
                                repo.companySearch(companyId, searchQ.trim(), momentId)
                                    .onSuccess { searchHits = it.items }
                                    .onFailure { banner = it.message }
                                searchLoading = false
                            }
                        }
                        .padding(horizontal = 16.dp, vertical = 10.dp),
                )
                if (searchLoading) Text("Searching…", color = UnifiedObsidian.TextSecondary)
                searchHits.forEach { hit ->
                    SharedCard {
                        Text(hit.displayName ?: hit.entityId, color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold)
                        Text(
                            listOfNotNull(hit.entityType, hit.subtitle).joinToString(" · "),
                            color = UnifiedObsidian.TextSecondary,
                            fontSize = 12.sp,
                        )
                    }
                }
                if (!searchLoading && searchQ.isNotBlank() && searchHits.isEmpty()) {
                    Text("No authorized matches.", color = UnifiedObsidian.TextSecondary, fontSize = 12.sp)
                }
            }

            SharedModuleTab.CONNECTED -> {
                Text("Connected Moments", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.Bold, fontSize = 18.sp)
                Text(
                    "Authorized stock-transfer relationships only. Linking Moments without a transfer is approval-gated.",
                    color = UnifiedObsidian.TextSecondary,
                    fontSize = 12.sp,
                )
                edges.forEach { e ->
                    SharedCard {
                        Text(e.relationshipType ?: "STOCK_TRANSFER", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold)
                        Text(
                            "${e.sourceMomentId} → ${e.destinationMomentId}",
                            color = UnifiedObsidian.TextSecondary,
                            fontSize = 12.sp,
                        )
                        Text("Status ${e.status.orEmpty()}", color = UnifiedObsidian.TextSecondary, fontSize = 11.sp)
                    }
                }
                connectedNote?.let {
                    SharedCard {
                        Text(it, color = UnifiedObsidian.TextSecondary, fontSize = 12.sp)
                    }
                }
            }

            SharedModuleTab.REPORTS -> {
                Text("Reports", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.Bold, fontSize = 18.sp)
                SharedCard {
                    Text("Source-backed entry points", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold)
                    Text(
                        "Obligations, account lists, trading pulse, and approval queue remain the authoritative report feeds. Consolidated multi-currency totals are not invented here.",
                        color = UnifiedObsidian.TextSecondary,
                        fontSize = 12.sp,
                    )
                }
                SharedCard {
                    Text("Campaign / production report packs", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold)
                    Text(
                        "Industry-specific report compositions reuse industry projections when available; otherwise Unavailable.",
                        color = UnifiedObsidian.TextSecondary,
                        fontSize = 12.sp,
                    )
                }
            }

            SharedModuleTab.DOCUMENTS -> {
                DocumentCenterPanel(
                    companyId = companyId,
                    momentId = momentId,
                    repo = repo,
                    onBanner = { banner = it },
                )
            }

            SharedModuleTab.INTELLIGENCE -> {
                Text("Intelligence", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.Bold, fontSize = 18.sp)
                Text(
                    "Deterministic facts only — pending approvals and open obligations. No predictions or invented profitability.",
                    color = UnifiedObsidian.TextSecondary,
                    fontSize = 12.sp,
                )
                insights.forEach { insight ->
                    SharedCard {
                        Text(insight.title ?: insight.insightId, color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold)
                        Text(
                            "${insight.value.orEmpty()} ${insight.unit.orEmpty()} · coverage ${insight.coverage.orEmpty()}",
                            color = MomentraTokens.Business,
                            fontSize = 13.sp,
                        )
                        Text(insight.definition.orEmpty(), color = UnifiedObsidian.TextSecondary, fontSize = 11.sp)
                    }
                }
            }
        }
    }
}

@Composable
private fun DocumentCenterPanel(
    companyId: String,
    momentId: String?,
    repo: BusinessRepository,
    onBanner: (String?) -> Unit,
) {
    val scope = rememberCoroutineScope()
    var docsLoading by remember { mutableStateOf(false) }
    var docs by remember { mutableStateOf<List<com.google.gson.JsonObject>>(emptyList()) }
    var categoryFilter by remember { mutableStateOf("") }

    fun loadDocs() {
        scope.launch {
            docsLoading = true
            onBanner(null)
            repo.listBusinessDocuments(
                companyId,
                momentId,
                categoryFilter.takeIf { it.isNotBlank() },
            ).onSuccess { envelope ->
                val arr = envelope.getAsJsonArray("items")
                docs = arr?.mapNotNull { el -> el.takeIf { it.isJsonObject }?.asJsonObject }.orEmpty()
            }.onFailure { onBanner(it.message) }
            docsLoading = false
        }
    }

    LaunchedEffect(companyId, momentId) { loadDocs() }

    Text("Document Center", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.Bold, fontSize = 18.sp)
    Text(
        "Authorized registry via platform.media_upload + biz.document_registry. No public file URLs.",
        color = UnifiedObsidian.TextSecondary,
        fontSize = 12.sp,
    )
    OutlinedTextField(
        value = categoryFilter,
        onValueChange = { categoryFilter = it },
        modifier = Modifier.fillMaxWidth(),
        placeholder = { Text("Category filter (optional)") },
        colors = OutlinedTextFieldDefaults.colors(
            focusedTextColor = UnifiedObsidian.TextPrimary,
            unfocusedTextColor = UnifiedObsidian.TextPrimary,
            focusedBorderColor = MomentraTokens.Business,
            unfocusedBorderColor = UnifiedObsidian.Border,
            cursorColor = MomentraTokens.Business,
            focusedContainerColor = UnifiedObsidian.Control,
            unfocusedContainerColor = UnifiedObsidian.Control,
        ),
        singleLine = true,
    )
    Text(
        "Refresh",
        color = UnifiedObsidian.Canvas,
        fontWeight = FontWeight.SemiBold,
        modifier = Modifier
            .clip(RoundedCornerShape(12.dp))
            .background(MomentraTokens.Business)
            .clickable { loadDocs() }
            .padding(horizontal = 16.dp, vertical = 10.dp),
    )
    if (docsLoading) Text("Loading…", color = UnifiedObsidian.TextSecondary)
    if (!docsLoading && docs.isEmpty()) {
        SharedCard {
            Text("No documents", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold)
            Text(
                "Empty is distinct from unavailable. Register via RegisterBusinessDocument after a COMPLETED media upload.",
                color = UnifiedObsidian.TextSecondary,
                fontSize = 12.sp,
            )
        }
    }
    docs.forEach { d ->
        SharedCard {
            val title = d.get("title")?.takeIf { !it.isJsonNull }?.asString ?: "Document"
            val cat = d.get("categoryCode")?.takeIf { !it.isJsonNull }?.asString.orEmpty()
            val status = d.get("status")?.takeIf { !it.isJsonNull }?.asString.orEmpty()
            val mediaStatus = d.getAsJsonObject("storage")
                ?.get("mediaStatus")
                ?.takeIf { !it.isJsonNull }
                ?.asString
            Text(title, color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold)
            Text(
                listOfNotNull(cat, status, mediaStatus?.let { "media $it" }).joinToString(" · "),
                color = UnifiedObsidian.TextSecondary,
                fontSize = 12.sp,
            )
            Text(
                "Retrieval is mediated — bucket/object keys only; expired or restricted media stays blocked.",
                color = UnifiedObsidian.TextSecondary,
                fontSize = 11.sp,
            )
        }
    }
}

@Composable
private fun SharedCard(content: @Composable () -> Unit) {
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(UnifiedObsidian.Raised)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
        content = { content() },
    )
}
