package com.example.momentra.ui.reference

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.ui.designsystem.DesignSystemTheme
import com.example.momentra.ui.designsystem.DesignSystemThemeId
import com.example.momentra.ui.designsystem.MomentraAppStateKind
import com.example.momentra.ui.designsystem.MomentraAppStatePanel
import com.example.momentra.ui.designsystem.MomentraFormSheet
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.designsystem.MomentraSheetHeight
import com.example.momentra.ui.global.OnboardingTourScreen
import com.example.momentra.ui.shell.AppContext
import com.example.momentra.ui.theme.MasterTokens
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans

/**
 * NXT-01F reference screens — design-system validation against Master/Global/Personal/Group/Business HTML.
 * PREVIEW_FIXTURE labels are deterministic and must never be treated as production API data.
 */
enum class Nxt01ReferenceId(val title: String, val prototypeSource: String) {
    Splash("Splash", "Global V1.4 · splash"),
    Onboarding("Onboarding", "Master V1.7 / Global tour"),
    ContextSwitcher("Context switcher", "Master V1.7 chrome"),
    PersonalPulse("Personal Pulse", "Personal V4.5"),
    GroupPulse("Group Pulse", "Group V9.0"),
    BusinessPulse("Business Pulse", "Business V6 (fail-closed)"),
    QuickAddHub("Quick Add hub", "Personal V4.5 Quick Adds"),
    ExpenseQuickAdd("Expense Quick Add", "Personal V4.5"),
    NestedSheet("Nested category sheet", "Personal V4.5 nested sheet"),
    ActivityTimeline("Activity timeline", "Personal V4.5 / Master"),
    Memory("Memory", "Personal V4.5 Memory"),
    EmptyState("Empty state", "Global V1.4 / Personal empty"),
}

@Composable
fun Nxt01ReferenceHost(
    onClose: () -> Unit,
    modifier: Modifier = Modifier,
) {
    var selected by remember { mutableStateOf<Nxt01ReferenceId?>(null) }
    Box(modifier.fillMaxSize().background(MomentraTokens.Canvas)) {
        if (selected == null) {
            Nxt01ReferenceIndex(onSelect = { selected = it }, onClose = onClose)
        } else {
            Nxt01ReferenceDetail(
                id = selected!!,
                onBack = { selected = null },
            )
        }
    }
}

@Composable
private fun PreviewCard(
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit,
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(MasterTokens.Radius.Panel))
            .background(MomentraTokens.Card)
            .border(1.dp, MomentraTokens.Border.Default, RoundedCornerShape(MasterTokens.Radius.Panel))
            .padding(MasterTokens.Space.S4),
        verticalArrangement = Arrangement.spacedBy(4.dp),
        content = content,
    )
}

@Composable
private fun Nxt01ReferenceIndex(
    onSelect: (Nxt01ReferenceId) -> Unit,
    onClose: () -> Unit,
) {
    Column(
        Modifier
            .fillMaxSize()
            .safeDrawingPadding()
            .padding(16.dp),
    ) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text(
                "NXT-01 reference screens",
                color = MomentraTokens.GlobalPrimary,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Bold,
                fontSize = 18.sp,
            )
            TextButton(onClick = onClose) {
                Text("Close", color = MomentraTokens.Muted, fontFamily = PlusJakartaSans)
            }
        }
        Text(
            "Deterministic preview fixtures only · HTML is visual authority · not production data",
            color = MomentraTokens.Muted,
            fontFamily = PlusJakartaSans,
            fontSize = 12.sp,
            modifier = Modifier.padding(bottom = 12.dp),
        )
        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(Nxt01ReferenceId.entries, key = { it.name }) { item ->
                PreviewCard(
                    modifier = Modifier
                        .clickable { onSelect(item) }
                        .semantics { contentDescription = "Reference ${item.title}" },
                ) {
                    Text(item.title, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold)
                    Text(item.prototypeSource, color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                }
            }
        }
    }
}

@Composable
private fun Nxt01ReferenceDetail(
    id: Nxt01ReferenceId,
    onBack: () -> Unit,
) {
    Column(Modifier.fillMaxSize()) {
        TextButton(onClick = onBack, modifier = Modifier.safeDrawingPadding().padding(horizontal = 8.dp)) {
            Text("← References", color = MomentraTokens.Muted, fontFamily = PlusJakartaSans)
        }
        Box(Modifier.fillMaxSize()) {
            when (id) {
                Nxt01ReferenceId.Splash -> SplashScreenFallback()
                Nxt01ReferenceId.Onboarding -> OnboardingTourScreen(
                    onFinished = onBack,
                    onSignIn = onBack,
                )
                Nxt01ReferenceId.ContextSwitcher -> ContextSwitcherDemo()
                Nxt01ReferenceId.PersonalPulse -> DesignSystemTheme(DesignSystemThemeId.PERSONAL) {
                    PulsePreview(
                        contextLabel = "Personal",
                        accent = MomentraTokens.Personal,
                        fixtureNote = "PREVIEW_FIXTURE · no live balances",
                    )
                }
                Nxt01ReferenceId.GroupPulse -> DesignSystemTheme(DesignSystemThemeId.GROUP) {
                    PulsePreview(
                        contextLabel = "Group",
                        accent = MomentraTokens.Group,
                        fixtureNote = "PREVIEW_FIXTURE · sample Moment chrome only",
                    )
                }
                Nxt01ReferenceId.BusinessPulse -> DesignSystemTheme(DesignSystemThemeId.BUSINESS) {
                    PulsePreview(
                        contextLabel = "Business",
                        accent = MomentraTokens.Business,
                        fixtureNote = "FAIL_CLOSED · runtime inactive · preview chrome only",
                        failClosed = true,
                    )
                }
                Nxt01ReferenceId.QuickAddHub -> QuickAddHubPreview()
                Nxt01ReferenceId.ExpenseQuickAdd -> DesignSystemTheme(DesignSystemThemeId.PERSONAL) {
                    ExpenseQuickAddPreview()
                }
                Nxt01ReferenceId.NestedSheet -> DesignSystemTheme(DesignSystemThemeId.PERSONAL) {
                    NestedSheetPreview()
                }
                Nxt01ReferenceId.ActivityTimeline -> ActivityTimelinePreview()
                Nxt01ReferenceId.Memory -> MemoryPreview()
                Nxt01ReferenceId.EmptyState -> DesignSystemTheme(DesignSystemThemeId.PERSONAL) {
                    MomentraAppStatePanel(
                        kind = MomentraAppStateKind.Empty,
                        title = "Nothing here yet",
                        body = "Capture a first record when you're ready. Empty stays empty — no fabricated catalogue.",
                        modifier = Modifier.fillMaxSize().padding(24.dp),
                        action = {
                            MomentraPrimaryButton(label = "Add expense", onClick = {})
                        },
                    )
                }
            }
        }
    }
}

@Composable
private fun SplashScreenFallback() {
    Column(
        Modifier
            .fillMaxSize()
            .background(MomentraTokens.Canvas)
            .semantics { contentDescription = "Splash" },
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text("Momentra", color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 28.sp)
        Text("Launching…", color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 14.sp)
        Spacer(Modifier.height(24.dp))
        Box(
            Modifier
                .fillMaxWidth(0.4f)
                .height(3.dp)
                .clip(RoundedCornerShape(999.dp))
                .background(MomentraTokens.GlobalPrimary),
        )
    }
}

@Composable
private fun ContextSwitcherDemo() {
    var ctx by remember { mutableStateOf(AppContext.Personal) }
    Column(
        Modifier
            .fillMaxSize()
            .background(MomentraTokens.Canvas)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Text("Context switcher", color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 22.sp)
        Text("Master V1.7 · Personal / Group / Business fills", color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 13.sp)
        ReferenceContextSwitcher(selected = ctx, onSelect = { ctx = it })
        val fill = when (ctx) {
            AppContext.Personal -> MomentraTokens.Personal
            AppContext.Group -> MomentraTokens.Group
            AppContext.Business -> MomentraTokens.Business
        }
        PreviewCard {
            Text("Active: ${ctx.name}", color = fill, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold)
            Text("Dark ink on selected fill for contrast (prototype rule).", color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 13.sp)
        }
    }
}

@Composable
private fun ReferenceContextSwitcher(
    selected: AppContext,
    onSelect: (AppContext) -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(MomentraTokens.Sheet)
            .padding(4.dp),
        horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        AppContext.entries.forEach { ctx ->
            val fill = when (ctx) {
                AppContext.Personal -> MomentraTokens.Personal
                AppContext.Group -> MomentraTokens.Group
                AppContext.Business -> MomentraTokens.Business
            }
            val active = ctx == selected
            Box(
                modifier = Modifier
                    .weight(1f)
                    .height(40.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(if (active) fill else Color.Transparent)
                    .clickable { onSelect(ctx) }
                    .semantics { contentDescription = "Context ${ctx.name}" },
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = ctx.name,
                    color = if (active) MomentraTokens.InkOnAccent else MomentraTokens.Muted,
                    fontSize = 13.sp,
                    fontWeight = if (active) FontWeight.SemiBold else FontWeight.Medium,
                    fontFamily = PlusJakartaSans,
                )
            }
        }
    }
}

@Composable
private fun PulsePreview(
    contextLabel: String,
    accent: Color,
    fixtureNote: String,
    failClosed: Boolean = false,
) {
    Column(
        Modifier
            .fillMaxSize()
            .background(MomentraTokens.Canvas)
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text("$contextLabel Pulse", color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 24.sp)
        Text(fixtureNote, color = accent, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        if (failClosed) {
            PreviewCard {
                Text("Business unavailable", color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold)
                Text(
                    "Business V1 runtime is inactive. Incomplete capabilities fail closed. No fictitious company or sample ledger.",
                    color = MomentraTokens.Muted,
                    fontFamily = PlusJakartaSans,
                    fontSize = 13.sp,
                )
            }
        } else {
            PreviewCard {
                Text("Today · PREVIEW_FIXTURE", color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                Text(
                    "Pulse widgets follow prototype chrome; amounts are placeholders for layout only.",
                    color = MomentraTokens.Text,
                    fontFamily = PlusJakartaSans,
                    fontSize = 14.sp,
                )
            }
            PreviewCard {
                Text("Widget strip", color = accent, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold)
                Text("Charts/tiles use design-system cards — not Material defaults.", color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 13.sp)
            }
        }
    }
}

@Composable
private fun QuickAddHubPreview() {
    val tiles = listOf("Expense", "Income", "Transfer", "Mood", "Habit", "Memory")
    Column(
        Modifier
            .fillMaxSize()
            .background(MomentraTokens.Canvas)
            .padding(16.dp),
    ) {
        Text("Quick Add", color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 24.sp)
        Text("Personal V4.5 · PREVIEW_FIXTURE tiles", color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        Spacer(Modifier.height(12.dp))
        tiles.chunked(2).forEach { row ->
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                row.forEach { label ->
                    PreviewCard(Modifier.weight(1f)) {
                        Text(label, color = MomentraTokens.Personal, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold)
                    }
                }
                if (row.size == 1) Spacer(Modifier.weight(1f))
            }
            Spacer(Modifier.height(8.dp))
        }
    }
}

@Composable
private fun ExpenseQuickAddPreview() {
    Column(
        Modifier
            .fillMaxSize()
            .background(MomentraTokens.Canvas)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text("Log expense", color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 22.sp)
        Text(
            "PREVIEW_FIXTURE · V129–V132 Personal money gated until backend integration approved",
            color = MomentraTokens.GlobalPrimary,
            fontFamily = PlusJakartaSans,
            fontSize = 12.sp,
        )
        PreviewCard {
            Text("Amount", color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
            Text("₹ 0.00", color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontSize = 28.sp, fontWeight = FontWeight.Bold)
        }
        PreviewCard {
            Text("Category · Account", color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
            Text("Tap to open nested selectors (preview)", color = MomentraTokens.Text, fontFamily = PlusJakartaSans)
        }
        MomentraPrimaryButton(label = "Save (preview only)", onClick = {})
        MomentraSecondaryButton(label = "Cancel", onClick = {})
    }
}

@Composable
private fun NestedSheetPreview() {
    var open by remember { mutableStateOf(true) }
    var nested by remember { mutableStateOf(false) }
    Box(Modifier.fillMaxSize().background(MomentraTokens.Canvas)) {
        Column(Modifier.padding(16.dp)) {
            MomentraPrimaryButton(label = "Open category sheet", onClick = { open = true; nested = false })
        }
        MomentraFormSheet(
            visible = open && !nested,
            onDismissRequest = { open = false; nested = false },
            title = "Select category",
            subtitle = "PREVIEW_FIXTURE · Personal V4.5",
            height = MomentraSheetHeight.Stacked,
        ) {
            listOf("Food", "Travel", "Home").forEach { c ->
                PreviewCard(Modifier.clickable { nested = true }) {
                    Text(c, color = MomentraTokens.Text, fontFamily = PlusJakartaSans)
                    Text("Open subcategory →", color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                }
            }
        }
        MomentraFormSheet(
            visible = nested,
            onDismissRequest = { nested = false },
            title = "Subcategory",
            subtitle = "Nested sheet · PREVIEW_FIXTURE · cancel without mutate",
            height = MomentraSheetHeight.Stacked,
        ) {
            listOf("Groceries", "Dining out", "Coffee").forEach {
                PreviewCard {
                    Text(it, color = MomentraTokens.Text, fontFamily = PlusJakartaSans)
                }
            }
        }
    }
}

@Composable
private fun ActivityTimelinePreview() {
    val rows = listOf(
        "PREVIEW · Expense logged",
        "PREVIEW · Mood captured",
        "PREVIEW · Memory added",
    )
    Column(
        Modifier
            .fillMaxSize()
            .background(MomentraTokens.Canvas)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text("Activity", color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 24.sp)
        Text("Timeline chrome · not live projection", color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        rows.forEach { line ->
            PreviewCard {
                Text(line, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontSize = 14.sp)
            }
        }
    }
}

@Composable
private fun MemoryPreview() {
    Column(
        Modifier
            .fillMaxSize()
            .background(MomentraTokens.Canvas)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text("Memory", color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 24.sp)
        PreviewCard {
            Text("This month · PREVIEW_FIXTURE", color = MomentraTokens.Personal, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold)
            Text(
                "Memory cards follow Personal V4.5 — no fabricated journal entries from API.",
                color = MomentraTokens.Muted,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
            )
        }
    }
}
