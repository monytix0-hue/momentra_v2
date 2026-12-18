package com.example.momentra.ui.group

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.Canvas
import com.example.momentra.ui.designsystem.MomentraCatalogueIcon
import com.example.momentra.ui.designsystem.MomentraContextCard
import com.example.momentra.ui.designsystem.MomentraContextChipRow
import com.example.momentra.ui.designsystem.MomentraContextChrome
import com.example.momentra.ui.designsystem.MomentraContextEmptyState
import com.example.momentra.ui.designsystem.MomentraContextField
import com.example.momentra.ui.designsystem.MomentraContextModeTile
import com.example.momentra.ui.designsystem.MomentraContextProgressBar
import com.example.momentra.ui.designsystem.MomentraContextSelector
import com.example.momentra.ui.designsystem.MomentraContextSheet
import com.example.momentra.ui.designsystem.MomentraContextStatusBanner
import com.example.momentra.ui.designsystem.MomentraIllustration
import com.example.momentra.ui.designsystem.MomentraSettingsAction
import com.example.momentra.ui.personal.rememberReduceMotion
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.UnifiedObsidian

private val GroupChrome = MomentraContextChrome.Group

@Composable
fun GroupPage(
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit,
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 12.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
        content = content,
    )
}

@Composable
fun GroupH1(text: String) {
    Text(text, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 28.sp)
}

@Composable
fun GroupMuted(text: String) {
    Text(text, color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 14.sp, lineHeight = 20.sp)
}

@Composable
fun GroupSheetMuted(text: String) {
    Text(text, color = UnifiedObsidian.TextSecondary, fontFamily = PlusJakartaSans, fontSize = 14.sp, lineHeight = 20.sp)
}

@Composable
fun GroupH2(text: String) {
    Text(text, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 20.sp, modifier = Modifier.padding(top = 8.dp))
}

@Composable
fun GroupHeading(title: String, subtitle: String, onGear: () -> Unit) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            GroupH1(title)
            GroupMuted(subtitle)
        }
        MomentraSettingsAction(contentDescription = "Trip settings", onClick = onGear)
    }
}

@Composable
fun GroupFloatBox(modifier: Modifier = Modifier, content: @Composable BoxScope.() -> Unit) {
    val reduce = rememberReduceMotion()
    val y = if (reduce) {
        0f
    } else {
        val inf = rememberInfiniteTransition(label = "groupFloat")
        inf.animateFloat(
            initialValue = 0f,
            targetValue = -6f,
            animationSpec = infiniteRepeatable(tween(2000, easing = LinearEasing), RepeatMode.Reverse),
            label = "groupFloatY",
        ).value
    }
    Box(modifier.offset(y = y.dp), content = content)
}

@Composable
fun GroupFloatIllustration(id: String, desc: String?, modifier: Modifier = Modifier) {
    GroupFloatBox(modifier) {
        MomentraIllustration(id, desc, Modifier.fillMaxSize())
    }
}

@Composable
fun GroupProgressBar(progress: Float, modifier: Modifier = Modifier) {
    MomentraContextProgressBar(progress, fill = MomentraTokens.Group, modifier = modifier, label = "groupBar")
}

@Composable
fun GroupSpendRing(percent: Float, caption: String, modifier: Modifier = Modifier) {
    val reduce = rememberReduceMotion()
    val shown by animateFloatAsState(
        targetValue = percent.coerceIn(0f, 1f),
        animationSpec = if (reduce) snap() else tween(400),
        label = "groupRing",
    )
    Box(modifier.size(106.dp), contentAlignment = Alignment.Center) {
        Canvas(Modifier.fillMaxSize()) {
            val stroke = Stroke(width = 10.dp.toPx(), cap = StrokeCap.Round)
            drawArc(Color(0xFF285853), -90f, 360f, false, style = stroke)
            drawArc(MomentraTokens.Group, -90f, 360f * shown, false, style = stroke)
        }
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text("${(shown * 100).toInt()}%", color = MomentraTokens.Text, fontWeight = FontWeight.Bold, fontSize = 22.sp)
            Text(caption, color = MomentraTokens.Muted, fontSize = 10.sp)
        }
    }
}

@Composable
fun GroupCard(
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    MomentraContextCard(GroupChrome, modifier = modifier, onClick = onClick, content = content)
}

@Composable
fun GroupChipRow(labels: List<String>, selected: String, onSelect: (String) -> Unit) {
    MomentraContextChipRow(
        GroupChrome,
        labels,
        selected,
        onSelect,
        verticalPadding = 4.dp,
        labelFontFamily = null,
    )
}

@Composable
fun GroupSurfaceStrip(items: List<Pair<String, String>>, onOpen: (String) -> Unit) {
    Row(
        Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState())
            .padding(vertical = 8.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        items.forEach { (id, label) ->
            Row(
                Modifier
                    .clip(RoundedCornerShape(14.dp))
                    .background(UnifiedObsidian.Control)
                    .clickable { onOpen(id) }
                    .padding(horizontal = 10.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                MomentraCatalogueIcon(groupCatalogueId(id), label, MomentraTokens.Group, size = 16.dp)
                Text(label, color = MomentraTokens.Text, fontSize = 12.sp)
            }
        }
    }
}

@Composable
fun GroupAmountChips(currency: String, onAmount: (String) -> Unit) {
    val presets = if (currency.equals("INR", true)) listOf(100, 500, 1000, 2000) else listOf(10, 25, 50, 100)
    Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), horizontalArrangement = Arrangement.spacedBy(7.dp)) {
        presets.forEach { n ->
            Box(
                Modifier
                    .clip(RoundedCornerShape(14.dp))
                    .border(1.dp, UnifiedObsidian.Border, RoundedCornerShape(14.dp))
                    .background(UnifiedObsidian.Control)
                    .clickable { onAmount(n.toString()) }
                    .padding(horizontal = 12.dp, vertical = 8.dp),
            ) {
                Text(com.example.momentra.ui.money.formatGroupedAmount(n.toDouble()), color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontSize = 12.sp, fontWeight = FontWeight.Bold)
            }
        }
        Box(
            Modifier
                .clip(RoundedCornerShape(14.dp))
                .border(1.dp, UnifiedObsidian.Border, RoundedCornerShape(14.dp))
                .background(UnifiedObsidian.Control)
                .clickable { onAmount("") }
                .padding(horizontal = 12.dp, vertical = 8.dp),
        ) {
            Text("Clear", color = MomentraTokens.Text, fontSize = 12.sp)
        }
    }
}

@Composable
fun GroupModeGrid(modes: List<String>, selected: String, onSelect: (String) -> Unit) {
    modes.chunked(3).forEach { row ->
        Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            row.forEach { mode ->
                MomentraContextModeTile(
                    chrome = GroupChrome,
                    label = mode,
                    selected = mode == selected,
                    iconId = groupCatalogueId(mode),
                    onClick = { onSelect(mode) },
                    modifier = Modifier.weight(1f),
                    bordered = false,
                    minHeight = 0.dp,
                )
            }
            repeat(3 - row.size) { Spacer(Modifier.weight(1f)) }
        }
    }
}

@Composable
fun GroupReturnBar(onReturn: () -> Unit) {
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(UnifiedObsidian.Control)
            .padding(12.dp),
    ) {
        GroupCard(onClick = onReturn) {
            Text("‹ Back to trip setup", color = MomentraTokens.Group, fontWeight = FontWeight.SemiBold)
            GroupMuted("Changes saved here stay in your draft")
        }
    }
}

@Composable
fun GroupDraftBanner(title: String, onResume: () -> Unit) {
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(Color(0xFF35294E))
            .clickable(onClick = onResume)
            .padding(14.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            GroupMuted("TRIP DRAFT")
            Text(title.ifBlank { "Untitled trip" }, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
        }
        Text("Resume ›", color = MomentraTokens.Group)
    }
    Spacer(Modifier.height(8.dp))
}

@Composable
fun GroupEmptyState(title: String, body: String, action: String, onAction: () -> Unit) {
    MomentraContextEmptyState(GroupChrome, title, body, action, onAction) {
        GroupMuted(body)
    }
}

@Composable
fun GroupSheet(
    title: String,
    onClose: () -> Unit,
    scene: String? = null,
    returnToSetup: (() -> Unit)? = null,
    footer: (@Composable () -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    MomentraContextSheet(
        chrome = GroupChrome,
        title = title,
        onClose = onClose,
        scene = scene,
        footer = footer,
        rise = true,
        illustration = scene?.let {
            {
                GroupFloatIllustration(
                    it,
                    title,
                    Modifier
                        .width(105.dp)
                        .height(65.dp),
                )
            }
        },
        headerExtra = returnToSetup?.let { { GroupReturnBar(it) } },
        content = content,
    )
}

@Composable
fun GroupField(label: String, value: String, onChange: (String) -> Unit, placeholder: String = "") {
    MomentraContextField(
        label = label,
        value = value,
        onChange = onChange,
        placeholder = placeholder,
        labelColor = UnifiedObsidian.TextSecondary,
        useMomentraFieldLabel = false,
    )
}

@Composable
fun GroupSelector(label: String, value: String, iconId: String = groupCatalogueId(value), onClick: () -> Unit) {
    MomentraContextSelector(
        chrome = GroupChrome,
        label = label,
        value = value,
        iconId = iconId,
        onClick = onClick,
        labelColor = UnifiedObsidian.TextSecondary,
        valueColor = UnifiedObsidian.TextPrimary,
        chevronColor = UnifiedObsidian.TextSecondary,
        useMomentraFieldLabel = false,
    )
}

@Composable
fun GroupStatusBanner(text: String) {
    MomentraContextStatusBanner(text, MomentraTokens.Group, fontSize = 13.sp)
}

@Composable
fun GroupTicketRow(title: String, subtitle: String, onClick: (() -> Unit)? = null) {
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(UnifiedObsidian.Control)
            .then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier)
            .padding(14.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Box(
            Modifier.size(42.dp).clip(RoundedCornerShape(12.dp)).background(Color(0xFF223346)),
            contentAlignment = Alignment.Center,
        ) {
            MomentraCatalogueIcon("semantic-report", title, MomentraTokens.Group, size = 20.dp)
        }
        Column(Modifier.weight(1f)) {
            Text(title, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
            GroupMuted(subtitle)
        }
        Text("›", color = MomentraTokens.Muted, fontSize = 18.sp)
    }
}
