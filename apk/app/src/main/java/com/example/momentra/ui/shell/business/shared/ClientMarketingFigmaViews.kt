package com.example.momentra.ui.shell.business.shared

/**
 * Figma "Zone — client campaign" chrome (MKT-*-v12 · Brightline + MKT-HUB-v5).
 * Keep in lockstep with `ClientMarketingFigmaViews.swift` on iOS.
 */

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.R
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.generated.BusinessTokens

object ClientMktPalette {
    val text = OperatingV12.sectionTitle            // #F8FAFC
    val muted = OperatingV12.subtitle               // #94A3B8
    val accent = BusinessTokens.Colors.MARKETINGAccent      // #6366F1
    val violet = BusinessTokens.Colors.MARKETINGAccentSoft  // #8B5CF6
    val green = OperatingV12.green                  // #22C55E
    val amber = OperatingV12.amber                  // #F59E0B
    val red = OperatingV12.red                      // #EF4444
    val rose = Color(0xFFF43F5E)
    val viewAll = Color(0xFF818CF8)
    val pulseCard = BusinessTokens.Colors.MARKETINGSurface  // #1E1B4B
    val pulseInset = BusinessTokens.Colors.MARKETINGInset   // #120F30
    val boardCard = Color(0xFF1E293B)
    val chipFill = Color(0xFF334155)
    val chipBorder = Color(0xFF475569)
    val heroLabel = Color(0xFFC7D2FE)
    val storyInk = Color(0xFF04110C)
    val placeholder = Color(0xFF64748B)

    fun tone(tone: ClientMktTone): Color = when (tone) {
        ClientMktTone.TEXT -> text
        ClientMktTone.MUTED -> muted
        ClientMktTone.ACCENT -> accent
        ClientMktTone.VIOLET -> violet
        ClientMktTone.GREEN -> green
        ClientMktTone.AMBER -> amber
        ClientMktTone.RED -> red
        ClientMktTone.ROSE -> rose
    }
}

@Composable
private fun MktText(
    text: String,
    size: Int,
    color: Color,
    weight: FontWeight = FontWeight.Normal,
    modifier: Modifier = Modifier,
    maxLines: Int = 1,
) {
    Text(
        text,
        modifier = modifier,
        color = color,
        fontSize = size.sp,
        fontWeight = weight,
        fontFamily = PlusJakartaSans,
        maxLines = maxLines,
        overflow = TextOverflow.Ellipsis,
    )
}

// region Context chips

@Composable
fun ClientMktContextChips(chips: List<ClientMktChip>) {
    Row(
        modifier = Modifier.horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        chips.forEach { chip ->
            val shape = RoundedCornerShape(999.dp)
            MktText(
                chip.label,
                12,
                if (chip.selected) Color.White else ClientMktPalette.muted,
                if (chip.selected) FontWeight.Bold else FontWeight.Medium,
                modifier = Modifier
                    .then(if (chip.selected) Modifier.shadow(6.dp, shape, ambientColor = ClientMktPalette.accent, spotColor = ClientMktPalette.accent) else Modifier)
                    .clip(shape)
                    .background(if (chip.selected) ClientMktPalette.accent else ClientMktPalette.chipFill)
                    .border(1.dp, if (chip.selected) ClientMktPalette.violet else ClientMktPalette.chipBorder, shape)
                    .padding(horizontal = 12.dp, vertical = 8.dp),
            )
        }
    }
}

// endregion

// region Card pieces

@Composable
private fun ClientMktCardHeader(card: ClientMktCard, onViewAll: (() -> Unit)?) {
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
        card.code?.let { MktText(it, 10, ClientMktPalette.violet, FontWeight.Bold) }
        MktText(card.title, 16, ClientMktPalette.text, FontWeight.Bold, Modifier.weight(1f))
        card.badge?.let {
            val shape = RoundedCornerShape(999.dp)
            MktText(
                it, 12, Color.White, FontWeight.Bold,
                Modifier
                    .clip(shape)
                    .background(ClientMktPalette.rose)
                    .border(1.dp, ClientMktPalette.violet, shape)
                    .padding(horizontal = 12.dp, vertical = 8.dp),
            )
        }
        if (onViewAll != null) {
            MktText(
                "View all ›", 12, ClientMktPalette.viewAll, FontWeight.Bold,
                Modifier
                    .clickable(onClick = onViewAll)
                    .padding(horizontal = 4.dp, vertical = 2.dp),
            )
        }
    }
}

@Composable
private fun ClientMktStatChip(stat: ClientMktStat, style: ClientMktCardStyle, modifier: Modifier) {
    val pulse = style == ClientMktCardStyle.PULSE
    val shape = RoundedCornerShape(if (pulse) 14.dp else 12.dp)
    Column(
        modifier = modifier
            .clip(shape)
            .background(if (pulse) ClientMktPalette.pulseInset else Color.Black.copy(alpha = 0.28f))
            .border(1.dp, Color.White.copy(alpha = 0.06f), shape)
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        MktText(
            stat.label, 11, ClientMktPalette.tone(stat.labelTone), FontWeight.Medium,
            Modifier.alpha(if (pulse) 0.62f else 1f),
        )
        MktText(stat.value, 18, ClientMktPalette.tone(stat.tone), FontWeight.Bold)
    }
}

@Composable
private fun ClientMktStatsRow(stats: List<ClientMktStat>, style: ClientMktCardStyle) {
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        stats.take(3).forEach { ClientMktStatChip(it, style, Modifier.weight(1f)) }
    }
}

@Composable
private fun ClientMktSeverityChip(label: String, tone: ClientMktTone, style: ClientMktCardStyle) {
    val color = ClientMktPalette.tone(tone)
    val pulse = style == ClientMktCardStyle.PULSE
    val shape = RoundedCornerShape(999.dp)
    MktText(
        label, 10, color, if (pulse) FontWeight.Bold else FontWeight.SemiBold,
        Modifier
            .clip(shape)
            .background(color.copy(alpha = 0.16f))
            .then(if (pulse) Modifier.border(1.dp, color.copy(alpha = 0.45f), shape) else Modifier)
            .padding(horizontal = if (pulse) 9.dp else 8.dp, vertical = if (pulse) 4.dp else 3.dp),
    )
}

@Composable
private fun ClientMktRowText(row: ClientMktRow, style: ClientMktCardStyle, modifier: Modifier) {
    val pulse = style == ClientMktCardStyle.PULSE
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(if (pulse) 2.dp else 4.dp)) {
        MktText(row.title, if (pulse) 13 else 11, ClientMktPalette.text, FontWeight.Medium)
        row.subtitle?.let {
            MktText(it, if (pulse) 11 else 18, ClientMktPalette.muted, if (pulse) FontWeight.Normal else FontWeight.Bold)
        }
    }
}

@Composable
private fun ClientMktRowView(
    row: ClientMktRow,
    style: ClientMktCardStyle,
    onEditActivity: ((String) -> Unit)? = null,
) {
    val pulse = style == ClientMktCardStyle.PULSE
    val shape = RoundedCornerShape(if (pulse) 12.dp else 10.dp)
    val bar = ClientMktPalette.tone(row.tone)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(if (pulse) ClientMktPalette.pulseInset else Color.Black.copy(alpha = 0.24f))
            .drawBehind { drawRect(bar, size = Size(3.dp.toPx(), size.height)) }
            .padding(start = if (pulse) 14.dp else 12.dp, end = 10.dp, top = 10.dp, bottom = 10.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (pulse) {
            ClientMktRowText(row, style, Modifier.weight(1f))
        } else {
            val inner = RoundedCornerShape(12.dp)
            ClientMktRowText(
                row, style,
                Modifier
                    .weight(1f)
                    .clip(inner)
                    .background(Color.Black.copy(alpha = 0.28f))
                    .border(1.dp, Color.White.copy(alpha = 0.06f), inner)
                    .padding(horizontal = 12.dp, vertical = 10.dp),
            )
        }
        row.trailing?.let { MktText(it, 13, ClientMktPalette.tone(row.trailingTone), FontWeight.Bold) }
        row.chip?.let { ClientMktSeverityChip(it, row.tone, style) }
        val activityId = row.activityId
        if (activityId != null && onEditActivity != null) {
            Text(
                "Edit",
                color = ClientMktPalette.accent,
                fontFamily = PlusJakartaSans,
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.clickable { onEditActivity(activityId) },
            )
        }
    }
}

@Composable
private fun ClientMktFlatRow(row: ClientMktRow) {
    val hairline = Color(0xFF334155).copy(alpha = 0.6f)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .drawBehind { drawRect(hairline, topLeft = Offset(0f, size.height - 1.dp.toPx()), size = Size(size.width, 1.dp.toPx())) }
            .padding(vertical = 8.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        ClientMktRowText(row, ClientMktCardStyle.PULSE, Modifier.weight(1f))
        row.trailing?.let { MktText(it, 13, ClientMktPalette.tone(row.trailingTone), FontWeight.Bold) }
    }
}

@Composable
private fun ClientMktWhy(text: String) {
    Row(
        modifier = Modifier.padding(start = 2.dp, top = 2.dp).alpha(0.5f),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        MktText("Why", 11, Color.White, FontWeight.Bold)
        MktText(text, 11, Color.White, modifier = Modifier.weight(1f), maxLines = 4)
    }
}

/** Target hero · health ring (Figma 5:29453): 92 dp ring, 8.28 dp stroke, track white 8%. */
@Composable
private fun ClientMktRingHero(ring: ClientMktRing) {
    val shape = RoundedCornerShape(16.dp)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(ClientMktPalette.pulseInset)
            .border(1.dp, ClientMktPalette.accent.copy(alpha = 0.22f), shape)
            .padding(14.dp),
        horizontalArrangement = Arrangement.spacedBy(16.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(92.dp), contentAlignment = Alignment.Center) {
            Canvas(Modifier.size(92.dp)) {
                val stroke = 8.28.dp.toPx()
                val inset = stroke / 2
                val arcSize = Size(size.width - stroke, size.height - stroke)
                drawArc(Color.White.copy(alpha = 0.08f), 0f, 360f, false, Offset(inset, inset), arcSize, style = Stroke(stroke))
                drawArc(
                    ClientMktPalette.accent, -90f, (ring.fraction.coerceIn(0.0, 1.0) * 360).toFloat(), false,
                    Offset(inset, inset), arcSize, style = Stroke(stroke),
                )
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                MktText(ring.percent, 22, Color.White, FontWeight.ExtraBold)
                MktText("of target", 10, Color.White.copy(alpha = 0.55f), FontWeight.Medium)
            }
        }
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(
                "ACHIEVEMENT VS TARGET",
                color = ClientMktPalette.accent,
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = PlusJakartaSans,
                letterSpacing = 0.6.sp,
            )
            MktText(ring.line, 15, Color.White, FontWeight.Bold, maxLines = 2)
            ring.pace?.let {
                val tone = ClientMktPalette.tone(ring.paceTone)
                MktText(
                    it, 10, tone, FontWeight.Bold,
                    Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(tone.copy(alpha = 0.16f))
                        .padding(horizontal = 8.dp, vertical = 3.dp),
                )
            }
        }
    }
}

// endregion

// region Card

@Composable
fun ClientMktCardView(
    card: ClientMktCard,
    onViewAll: ((String) -> Unit)? = null,
    onEditActivity: ((String) -> Unit)? = null,
) {
    val shape = RoundedCornerShape(20.dp)
    val viewAll = card.viewAllWidget
        ?.takeIf { onViewAll != null && ClientMarketingHub.hasViewAll(it) }
        ?.let { id -> { onViewAll!!(id) } }
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .shadow(10.dp, shape, ambientColor = ClientMktPalette.accent.copy(alpha = 0.18f), spotColor = Color.Black.copy(alpha = 0.35f))
            .clip(shape)
            .background(if (card.style == ClientMktCardStyle.PULSE) ClientMktPalette.pulseCard else ClientMktPalette.boardCard)
            .border(1.dp, ClientMktPalette.accent.copy(alpha = 0.28f), shape)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        ClientMktCardHeader(card, viewAll)
        card.ring?.let { ClientMktRingHero(it) }
        if (card.stats.isNotEmpty()) ClientMktStatsRow(card.stats, card.style)
        if (card.rows.isNotEmpty()) {
            Column(verticalArrangement = Arrangement.spacedBy(if (card.flatRows) 0.dp else 8.dp)) {
                card.rows.forEach { row ->
                    if (card.flatRows) ClientMktFlatRow(row) else ClientMktRowView(row, card.style, onEditActivity)
                }
            }
        }
        card.why?.let { ClientMktWhy(it) }
    }
}

@Composable
fun ClientMktCardList(
    cards: List<ClientMktCard>,
    onViewAll: ((String) -> Unit)? = null,
    onEditActivity: ((String) -> Unit)? = null,
) {
    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        cards.forEach { ClientMktCardView(it, onViewAll, onEditActivity) }
    }
}

// endregion

// region Summary (Active moment · Today · Memory)

@Composable
fun ClientMktSummaryView(summary: ClientMktSummary) {
    val shape = RoundedCornerShape(20.dp)
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .shadow(12.dp, shape, ambientColor = ClientMktPalette.accent.copy(alpha = 0.18f), spotColor = Color.Black.copy(alpha = 0.35f))
            .clip(shape)
            .background(ClientMktPalette.boardCard)
            .border(1.dp, ClientMktPalette.accent.copy(alpha = 0.45f), shape)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(
                summary.label,
                color = ClientMktPalette.accent,
                fontSize = 10.sp,
                fontWeight = FontWeight.SemiBold,
                fontFamily = PlusJakartaSans,
                letterSpacing = 1.2.sp,
            )
            MktText(summary.title, if (summary.label == "ACTIVE MOMENT") 24 else 22, Color.White, FontWeight.ExtraBold)
        }
        if (summary.chips.isNotEmpty()) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                summary.chips.forEach { chip ->
                    val tone = if (chip.dot) ClientMktPalette.green else ClientMktPalette.accent
                    val pill = RoundedCornerShape(100.dp)
                    Row(
                        modifier = Modifier
                            .clip(pill)
                            .background(tone.copy(alpha = 0.16f))
                            .border(1.dp, tone.copy(alpha = 0.35f), pill)
                            .padding(horizontal = 10.dp, vertical = 4.dp),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        if (chip.dot) Box(Modifier.size(6.dp).clip(CircleShape).background(tone))
                        MktText(chip.label, 11, if (chip.dot) tone else Color(0xFFC4B5FD), FontWeight.SemiBold)
                    }
                }
            }
        }
        if (summary.kpis.isNotEmpty()) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                summary.kpis.take(3).forEach { kpi ->
                    val box = RoundedCornerShape(12.dp)
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .clip(box)
                            .background(Color.Black.copy(alpha = 0.28f))
                            .border(1.dp, Color.White.copy(alpha = 0.06f), box)
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        MktText(kpi.label, 11, Color.White.copy(alpha = 0.6f), FontWeight.Medium)
                        MktText(kpi.value, 18, ClientMktPalette.text, FontWeight.Bold)
                    }
                }
            }
        }
    }
}

// endregion

// region Pulse hero (Figma 5:29398)

@Composable
fun ClientMktPulseHero(label: String, tagline: String, stats: String?) {
    val shape = RoundedCornerShape(24.dp)
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .shadow(16.dp, shape, ambientColor = ClientMktPalette.violet.copy(alpha = 0.3f), spotColor = ClientMktPalette.accent.copy(alpha = 0.5f))
            .clip(shape)
            .background(
                Brush.linearGradient(
                    0f to BusinessTokens.Colors.MARKETINGHeroStart,
                    0.625f to BusinessTokens.Colors.MARKETINGHeroEnd,
                ),
            ),
    ) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            MktText(label, 11, ClientMktPalette.heroLabel, FontWeight.Bold, Modifier.padding(end = 48.dp))
            MktText(tagline, 22, Color.White, FontWeight.Bold, maxLines = 2)
            stats?.let { MktText(it, 12, BusinessTokens.Colors.MARKETINGLabel, maxLines = 3) }
        }
        val iconShape = RoundedCornerShape(12.dp)
        Box(
            modifier = Modifier
                .align(Alignment.TopEnd)
                .padding(16.dp)
                .size(40.dp)
                .clip(iconShape)
                .background(Color(0xE6120F30))
                .border(1.dp, ClientMktPalette.accent, iconShape),
            contentAlignment = Alignment.Center,
        ) {
            Image(painterResource(R.drawable.ic_mkt_mega), contentDescription = null, modifier = Modifier.size(20.dp))
        }
    }
}

// endregion

// region Generate Business Story (Figma 5:30454)

@Composable
fun ClientMarketingStoryButton(onClick: () -> Unit) {
    val shape = RoundedCornerShape(18.dp)
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .shadow(12.dp, shape, ambientColor = Color(0x5910B981), spotColor = Color(0x5910B981))
            .clip(shape)
            .background(ClientMktPalette.accent)
            .clickable(onClick = onClick)
            .padding(horizontal = 18.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        Image(painterResource(R.drawable.ic_mkt_story_sparkles), contentDescription = null, modifier = Modifier.size(15.dp))
        MktText("Generate Business Story", 15, ClientMktPalette.storyInk, FontWeight.ExtraBold)
        MktText("Eight pages from recorded activity", 11, ClientMktPalette.storyInk.copy(alpha = 0.8f), FontWeight.Medium)
    }
}

// endregion

// region Quick Adds hub (MKT-HUB-v5 · 5:31464)

@Composable
fun ClientMktQuickAddHero(tagline: String, meta: String?) {
    val shape = RoundedCornerShape(24.dp)
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .shadow(12.dp, shape, ambientColor = Color(0x2E06B6D4), spotColor = Color.Black.copy(alpha = 0.6f))
            .clip(shape)
            .background(ClientMktPalette.boardCard)
            .border(1.dp, ClientMktPalette.violet.copy(alpha = 0.25f), shape)
            .padding(horizontal = 20.dp, vertical = 24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Text(
            "QUICK ADDS · v5",
            color = ClientMktPalette.violet,
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            fontFamily = PlusJakartaSans,
            letterSpacing = 1.2.sp,
        )
        MktText("Quick Adds", 28, Color.White, FontWeight.Bold)
        MktText(tagline, 16, ClientMktPalette.accent, FontWeight.Bold)
        meta?.let { MktText(it, 12, ClientMktPalette.muted, FontWeight.Medium, maxLines = 2) }
    }
}

@Composable
fun ClientMktSearchField(query: String, onQueryChange: (String) -> Unit) {
    val shape = RoundedCornerShape(14.dp)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height(48.dp)
            .clip(shape)
            .background(Color.White.copy(alpha = 0.04f))
            .border(1.dp, Color.White.copy(alpha = 0.1f), shape)
            .padding(horizontal = 16.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            painterResource(R.drawable.ic_qa_search),
            contentDescription = null,
            tint = ClientMktPalette.placeholder,
            modifier = Modifier.size(18.dp),
        )
        BasicTextField(
            value = query,
            onValueChange = onQueryChange,
            singleLine = true,
            textStyle = TextStyle(color = ClientMktPalette.text, fontSize = 14.sp, fontWeight = FontWeight.Medium, fontFamily = PlusJakartaSans),
            cursorBrush = SolidColor(ClientMktPalette.accent),
            modifier = Modifier.weight(1f),
            decorationBox = { inner ->
                if (query.isEmpty()) MktText("Search actions...", 14, ClientMktPalette.placeholder, FontWeight.Medium)
                inner()
            },
        )
    }
}

@Composable
fun ClientMktQuickAddWhy() {
    val shape = RoundedCornerShape(16.dp)
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .shadow(12.dp, shape, ambientColor = Color(0x4006B6D4), spotColor = Color(0x4006B6D4))
            .clip(shape)
            .background(ClientMktPalette.violet.copy(alpha = 0.08f))
            .border(1.dp, ClientMktPalette.violet.copy(alpha = 0.4f), shape)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        MktText("Why these tiles save differently", 13, ClientMktPalette.violet, FontWeight.Bold)
        ClientMarketingFigmaModel.QUICK_ADD_WHY.forEach { line ->
            MktText(line, 12, Color(0xFFCBD5E1), FontWeight.Medium, maxLines = 2)
        }
    }
}

// endregion
