package com.example.momentra.ui.business

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.theme.UnifiedObsidian

/**
 * Create New Moment — four industry categories; Marketing expands to an explicit
 * Client Campaign vs Own Business Campaign choice (create_moment_v1 + NXT-B02 §5).
 */
private data class IndustryCategory(
    val id: String,
    val title: String,
    val body: String,
    val tags: String,
    val accent: Color,
    val tint: Color,
    /** Null = single Moment type; marketing uses a second picker. */
    val singleType: BizMomentTypeId?,
)

private val categories = listOf(
    IndustryCategory(
        id = "trading",
        title = "Trading & Distribution",
        body = "Buy, sell, distribute and manage goods.",
        tags = "Sales · Orders · Stock",
        accent = Color(0xFF79E9BC),
        tint = Color(0xFF153C3C),
        singleType = BizMomentTypeId.TRADING_DISTRIBUTION,
    ),
    IndustryCategory(
        id = "retail",
        title = "Retail Store",
        body = "Run your shop and serve customers faster.",
        tags = "Checkout · Products · Stock",
        accent = Color(0xFF76D9FA),
        tint = Color(0xFF15354B),
        singleType = BizMomentTypeId.RETAIL_STORE,
    ),
    IndustryCategory(
        id = "manufacturing",
        title = "Manufacturing & Job Work",
        body = "Turn materials into finished products.",
        tags = "Production · Materials · Jobs",
        accent = Color(0xFFFFCF71),
        tint = Color(0xFF3A3023),
        singleType = BizMomentTypeId.MANUFACTURING,
    ),
    IndustryCategory(
        id = "marketing",
        title = "Marketing & Campaigns",
        body = "Plan campaigns, manage creatives and grow.",
        tags = "Campaigns · Creatives · Results",
        accent = Color(0xFFBCA8FA),
        tint = Color(0xFF30264B),
        singleType = null,
    ),
)

@Composable
fun BusinessCreateMomentHost(
    companyName: String?,
    canCreate: Boolean,
    resumeDraftType: BizMomentTypeId? = null,
    resumeDraftName: String? = null,
    onBack: () -> Unit,
    onClose: () -> Unit,
    onSelectType: (BizMomentTypeId) -> Unit,
    onResumeDraft: (() -> Unit)? = null,
    modifier: Modifier = Modifier,
) {
    var selectedCategory by remember { mutableStateOf<String?>(null) }
    var marketingPick by remember { mutableStateOf<BizMomentTypeId?>(null) }
    var phase by remember {
        mutableStateOf(if (resumeDraftType != null) "resume" else "select")
    }

    if (!canCreate) {
        Column(
            modifier
                .fillMaxSize()
                .background(UnifiedObsidian.Canvas),
        ) {
            BizSetupTopBar(title = "New Moment", onBack = onBack, onClose = onClose)
            Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("Creation restricted", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.Bold, fontSize = 22.sp)
                Text(
                    "Ask your company administrator for permission to create a Moment.",
                    color = UnifiedObsidian.TextSecondary,
                )
                MomentraPrimaryButton(label = "Back to workspace", onClick = onBack)
            }
        }
        return
    }

    Column(
        modifier
            .fillMaxSize()
            .background(UnifiedObsidian.Canvas),
    ) {
        BizSetupTopBar(
            title = when (phase) {
                "marketing" -> "Marketing"
                "resume" -> "Saved setup"
                else -> "New Moment"
            },
            onBack = {
                when (phase) {
                    "marketing" -> {
                        phase = "select"
                        marketingPick = null
                    }
                    else -> onBack()
                }
            },
            onClose = onClose,
        )

        when (phase) {
            "resume" -> {
                Column(
                    Modifier
                        .weight(1f)
                        .padding(20.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Text("Pick up where you left off", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.Bold, fontSize = 22.sp)
                    Box(
                        Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(UnifiedObsidian.Raised)
                            .padding(16.dp),
                    ) {
                        Column {
                            Text(
                                resumeDraftName ?: BusinessMomentCatalog.byApiCode(resumeDraftType!!.apiCode)?.category
                                    ?: "Draft",
                                color = UnifiedObsidian.TextPrimary,
                                fontWeight = FontWeight.SemiBold,
                            )
                            Text(
                                BusinessMomentCatalog.byApiCode(resumeDraftType!!.apiCode)?.category.orEmpty(),
                                color = UnifiedObsidian.TextSecondary,
                                fontSize = 13.sp,
                            )
                        }
                    }
                    Spacer(Modifier.weight(1f))
                    MomentraSecondaryButton(label = "Start fresh instead", onClick = { phase = "select" })
                    MomentraPrimaryButton(
                        label = "Resume setup",
                        onClick = { onResumeDraft?.invoke() ?: onSelectType(resumeDraftType!!) },
                    )
                }
            }
            "marketing" -> {
                Column(
                    Modifier
                        .weight(1f)
                        .verticalScroll(rememberScrollState())
                        .padding(20.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    companyLine(companyName)
                    Text("Which campaign Moment?", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.Bold, fontSize = 22.sp)
                    Text(
                        "Client Campaign and Own Business Campaign are distinct Moment types — pick one.",
                        color = UnifiedObsidian.TextSecondary,
                    )
                    BizSelectionCard(
                        title = "Client Campaign",
                        body = "External client relationship, deliverables, and commercial arrangements.",
                        tags = "Client · Deliverables · Billing",
                        accent = Color(0xFFBCA8FA),
                        tint = Color(0xFF30264B),
                        selected = marketingPick == BizMomentTypeId.CLIENT_CAMPAIGN,
                        onClick = { marketingPick = BizMomentTypeId.CLIENT_CAMPAIGN },
                    )
                    BizSelectionCard(
                        title = "Own Business Campaign",
                        body = "Grow your own brand. No client invoices, collections, or receivables.",
                        tags = "Own brand · Budget · Targets",
                        accent = Color(0xFFE8A0F0),
                        tint = Color(0xFF3A2440),
                        selected = marketingPick == BizMomentTypeId.OWN_BUSINESS_CAMPAIGN,
                        onClick = { marketingPick = BizMomentTypeId.OWN_BUSINESS_CAMPAIGN },
                    )
                    Spacer(Modifier.height(8.dp))
                    MomentraPrimaryButton(
                        label = "Continue →",
                        enabled = marketingPick != null,
                        onClick = { marketingPick?.let(onSelectType) },
                    )
                }
            }
            else -> {
                Column(
                    Modifier
                        .weight(1f)
                        .verticalScroll(rememberScrollState())
                        .padding(20.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    companyLine(companyName)
                    Text("What are you building?", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.Bold, fontSize = 24.sp)
                    Text(
                        "Choose how you do business. We'll set up the right tools for your journey.",
                        color = UnifiedObsidian.TextSecondary,
                    )
                    categories.forEach { cat ->
                        BizSelectionCard(
                            title = cat.title,
                            body = cat.body,
                            tags = cat.tags,
                            accent = cat.accent,
                            tint = cat.tint,
                            selected = selectedCategory == cat.id,
                            onClick = { selectedCategory = cat.id },
                        )
                    }
                    Text(
                        "ⓘ You can create more Moments as your business grows.",
                        color = UnifiedObsidian.TextSecondary,
                        fontSize = 12.sp,
                    )
                    Spacer(Modifier.height(8.dp))
                    MomentraPrimaryButton(
                        label = "Continue →",
                        enabled = selectedCategory != null,
                        onClick = {
                            val cat = categories.firstOrNull { it.id == selectedCategory } ?: return@MomentraPrimaryButton
                            if (cat.singleType != null) onSelectType(cat.singleType)
                            else phase = "marketing"
                        },
                    )
                }
            }
        }
    }
}

@Composable
private fun companyLine(companyName: String?) {
    Text(
        companyName?.takeIf { it.isNotBlank() } ?: "Company workspace",
        color = UnifiedObsidian.TextSecondary,
        fontSize = 12.sp,
        modifier = Modifier
            .clip(RoundedCornerShape(99.dp))
            .background(UnifiedObsidian.Control)
            .padding(horizontal = 12.dp, vertical = 6.dp),
    )
}
