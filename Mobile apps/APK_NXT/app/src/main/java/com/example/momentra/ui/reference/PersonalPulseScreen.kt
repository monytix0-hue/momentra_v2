package com.example.momentra.ui.reference

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.FavoriteBorder
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Layers
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Timeline
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.ui.designsystem.MomentraIllustration
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.shell.AppContext
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans

/**
 * Personal V4.5 Pulse — full prototype composition (not DS demo chrome).
 * Source: `Momentra_Personal_Unified_V4_5.html` `pulse=` (wrap37 body).
 * Values are PREVIEW_FIXTURE / HTML demo seeds — not live production balances.
 */
data class PersonalPulseFixture(
    val availableLabel: String = "₹6,000",
    val spendingPlanHint: String = "Room in your spending plan",
    val workoutMinutes: Int = 45,
    val workoutTargetMinutes: Int = 60,
    val sleepMinutes: Int? = 7 * 60 + 24,
    val comingUpTitle: String = "Dinner with friends",
    val comingUpDate: String = "2026-12-17",
    val journeys: List<JourneyFixture> = listOf(
        JourneyFixture("Morning run streak", "Keep the rhythm going", 0.62f),
        JourneyFixture("Weekend reset", "Rest, cook, reconnect", 0.28f),
    ),
    val todayActivity: List<String> = listOf(
        "PREVIEW · Workout · 45 min",
        "PREVIEW · Expense · Coffee",
        "PREVIEW · Mood · Calm",
        "PREVIEW · Sleep · 7h 24m",
    ),
)

data class JourneyFixture(val name: String, val desc: String, val progress: Float)

private val MovementPanel = Color(0xFF173B39)
private val MovementAccent = Color(0xFFA8E6C7)
private val MovementTrack = Color(0xFF285853)
private val RecoveryPanel = Color(0xFF30264B)
private val RecoveryAccent = Color(0xFFD5C5F5)
private val ComingUpPanel = Color(0xFF3A3023)
private val ComingUpAccent = Color(0xFFF4D8AC)
private val PanelRadius = 16.dp

@Composable
fun PersonalPulseScreen(
    fixture: PersonalPulseFixture = PersonalPulseFixture(),
    modifier: Modifier = Modifier,
    onExploreMoney: () -> Unit = {},
    onMovement: () -> Unit = {},
    onRecovery: () -> Unit = {},
    onComingUp: () -> Unit = {},
    onAllMoments: () -> Unit = {},
    onAllActivity: () -> Unit = {},
    onAsk: () -> Unit = {},
) {
    var context by remember { mutableStateOf(AppContext.Personal) }
    val pct = ((fixture.workoutMinutes * 100) / fixture.workoutTargetMinutes).coerceIn(0, 100)
    val sleepLabel = fixture.sleepMinutes?.let { m ->
        "${m / 60}h ${m % 60}m"
    } ?: "No record"

    Column(
        modifier
            .fillMaxSize()
            .background(MomentraTokens.Canvas)
            .semantics { contentDescription = "Personal Pulse" },
    ) {
        Text(
            "PREVIEW_FIXTURE · Personal V4.5 Pulse composition · not live balances",
            color = MomentraTokens.Personal,
            fontFamily = PlusJakartaSans,
            fontSize = 11.sp,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 6.dp),
        )
        PulseHeader()
        PulseContextSwitcher(selected = context, onSelect = { context = it })
        Column(
            Modifier
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp),
        ) {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top,
            ) {
                Column(Modifier.weight(1f)) {
                    Text(
                        "Life in motion.",
                        color = MomentraTokens.Text,
                        fontFamily = PlusJakartaSans,
                        fontWeight = FontWeight.Bold,
                        fontSize = 28.sp,
                    )
                    Text(
                        "Your day so far",
                        color = MomentraTokens.Muted,
                        fontFamily = PlusJakartaSans,
                        fontSize = 14.sp,
                    )
                }
                Icon(
                    Icons.Filled.Settings,
                    contentDescription = "Settings",
                    tint = MomentraTokens.Muted,
                    modifier = Modifier.size(22.dp),
                )
            }
            Spacer(Modifier.height(12.dp))

            // MONEY panel
            Column(
                Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(PanelRadius))
                    .background(MomentraTokens.Card)
                    .padding(14.dp),
            ) {
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text("MONEY", color = MomentraTokens.Personal, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                        Text(
                            fixture.availableLabel,
                            color = MomentraTokens.Text,
                            fontFamily = PlusJakartaSans,
                            fontWeight = FontWeight.Bold,
                            fontSize = 42.sp,
                            letterSpacing = (-1).sp,
                        )
                        Text(fixture.spendingPlanHint, color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 14.sp)
                    }
                    MomentraIllustration(
                        id = "money",
                        contentDescription = "Money",
                        modifier = Modifier.width(105.dp).height(88.dp),
                    )
                }
                Spacer(Modifier.height(8.dp))
                MomentraPrimaryButton(label = "Explore my money", onClick = onExploreMoney)
            }

            Spacer(Modifier.height(10.dp))

            // MOVEMENT + RECOVERY pair
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                Column(
                    Modifier
                        .weight(1f)
                        .height(180.dp)
                        .clip(RoundedCornerShape(PanelRadius))
                        .background(MovementPanel)
                        .clickable(onClick = onMovement)
                        .padding(12.dp)
                        .semantics { contentDescription = "Movement" },
                    verticalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text("MOVEMENT", color = MovementAccent, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                    Box(Modifier.fillMaxWidth().height(100.dp), contentAlignment = Alignment.Center) {
                        MovementRing(progress = pct / 100f, minutes = fixture.workoutMinutes)
                    }
                    Text(
                        "$pct% of example ${fixture.workoutTargetMinutes} min target",
                        color = MovementAccent,
                        fontFamily = PlusJakartaSans,
                        fontSize = 11.sp,
                    )
                }
                Column(
                    Modifier
                        .weight(1f)
                        .height(180.dp)
                        .clip(RoundedCornerShape(PanelRadius))
                        .background(RecoveryPanel)
                        .clickable(onClick = onRecovery)
                        .padding(12.dp)
                        .semantics { contentDescription = "Recovery" },
                    verticalArrangement = Arrangement.SpaceBetween,
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text(
                        "RECOVERY",
                        color = RecoveryAccent,
                        fontFamily = PlusJakartaSans,
                        fontSize = 12.sp,
                        modifier = Modifier.align(Alignment.Start),
                    )
                    MomentraIllustration(id = "moon", contentDescription = null, modifier = Modifier.fillMaxWidth().height(56.dp))
                    Text(
                        sleepLabel,
                        color = MomentraTokens.Text,
                        fontFamily = PlusJakartaSans,
                        fontWeight = FontWeight.Bold,
                        fontSize = 24.sp,
                    )
                    Text(
                        "Recorded sleep today",
                        color = RecoveryAccent,
                        fontFamily = PlusJakartaSans,
                        fontSize = 11.sp,
                    )
                }
            }

            Spacer(Modifier.height(10.dp))

            // COMING UP
            Row(
                Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(PanelRadius))
                    .background(ComingUpPanel)
                    .clickable(onClick = onComingUp)
                    .padding(14.dp)
                    .semantics { contentDescription = "Coming up" },
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(Modifier.weight(1f)) {
                    Text("COMING UP", color = ComingUpAccent, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                    Text(
                        fixture.comingUpTitle,
                        color = MomentraTokens.Text,
                        fontFamily = PlusJakartaSans,
                        fontWeight = FontWeight.Bold,
                        fontSize = 20.sp,
                        modifier = Modifier.padding(vertical = 8.dp),
                    )
                    Text(fixture.comingUpDate, color = ComingUpAccent, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                }
                Box(
                    Modifier
                        .size(40.dp)
                        .clip(CircleShape)
                        .background(ComingUpAccent),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        fixture.comingUpDate.takeLast(2),
                        color = Color(0xFF142438),
                        fontFamily = PlusJakartaSans,
                        fontWeight = FontWeight.Bold,
                    )
                }
            }

            Spacer(Modifier.height(16.dp))
            Text("Your journeys", color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 20.sp)
            Spacer(Modifier.height(8.dp))
            fixture.journeys.forEach { j ->
                JourneyRow(j)
                Spacer(Modifier.height(8.dp))
            }
            FullWidthGhostButton("All Moments", onAllMoments)

            Spacer(Modifier.height(16.dp))
            Text("Today’s activity", color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 20.sp)
            Spacer(Modifier.height(8.dp))
            fixture.todayActivity.forEach { line ->
                Box(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(PanelRadius))
                        .background(MomentraTokens.Card)
                        .padding(14.dp),
                ) {
                    Text(line, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontSize = 14.sp)
                }
                Spacer(Modifier.height(8.dp))
            }
            FullWidthGhostButton("All activity", onAllActivity)
            Spacer(Modifier.height(8.dp))
            FullWidthGhostButton("Ask Momentra", onAsk)
            Text(
                "Demo workspace · spending estimate includes seeded balances.",
                color = MomentraTokens.Muted,
                fontFamily = PlusJakartaSans,
                fontSize = 12.sp,
                modifier = Modifier.padding(vertical = 12.dp),
            )
        }
        PulseBottomNav()
    }
}

@Composable
private fun PulseHeader() {
    Box(
        Modifier
            .fillMaxWidth()
            .height(48.dp)
            .padding(horizontal = 12.dp),
    ) {
        Text(
            "momentra",
            color = MomentraTokens.Text,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.SemiBold,
            fontSize = 18.sp,
            modifier = Modifier.align(Alignment.Center),
        )
        Row(Modifier.align(Alignment.CenterEnd), verticalAlignment = Alignment.CenterVertically) {
            Text("+", color = MomentraTokens.Personal, fontSize = 22.sp, modifier = Modifier.padding(horizontal = 8.dp))
            Icon(Icons.Filled.Person, contentDescription = "Profile", tint = MomentraTokens.Text, modifier = Modifier.size(22.dp))
        }
    }
}

@Composable
private fun PulseContextSwitcher(selected: AppContext, onSelect: (AppContext) -> Unit) {
    Row(
        Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 8.dp)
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
                Modifier
                    .weight(1f)
                    .height(40.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(if (active) fill else Color.Transparent)
                    .clickable { onSelect(ctx) },
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    ctx.name,
                    color = if (active) MomentraTokens.InkOnAccent else MomentraTokens.Muted,
                    fontFamily = PlusJakartaSans,
                    fontWeight = if (active) FontWeight.SemiBold else FontWeight.Medium,
                    fontSize = 13.sp,
                )
            }
        }
    }
}

@Composable
private fun MovementRing(progress: Float, minutes: Int) {
    Box(contentAlignment = Alignment.Center, modifier = Modifier.size(100.dp)) {
        Canvas(Modifier.fillMaxSize()) {
            val stroke = 12.dp.toPx()
            val diameter = size.minDimension - stroke
            val topLeft = Offset((size.width - diameter) / 2f, (size.height - diameter) / 2f)
            drawArc(
                color = MovementTrack,
                startAngle = -90f,
                sweepAngle = 360f,
                useCenter = false,
                topLeft = topLeft,
                size = Size(diameter, diameter),
                style = Stroke(width = stroke, cap = StrokeCap.Round),
            )
            drawArc(
                color = MovementAccent,
                startAngle = -90f,
                sweepAngle = 360f * progress.coerceIn(0f, 1f),
                useCenter = false,
                topLeft = topLeft,
                size = Size(diameter, diameter),
                style = Stroke(width = stroke, cap = StrokeCap.Round),
            )
        }
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text("$minutes", color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 23.sp)
            Text("minutes", color = MovementAccent, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        }
    }
}

@Composable
private fun JourneyRow(j: JourneyFixture) {
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(PanelRadius))
            .background(MomentraTokens.Card)
            .padding(14.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            MomentraIllustration(id = "fitness", contentDescription = null, modifier = Modifier.size(48.dp))
            Spacer(Modifier.width(10.dp))
            Column(Modifier.weight(1f)) {
                Text("YOUR JOURNEY", color = MomentraTokens.Personal, fontFamily = PlusJakartaSans, fontSize = 11.sp)
                Text(j.name, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 16.sp)
                Text(j.desc, color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
            }
            Text("›", color = MomentraTokens.Muted, fontSize = 20.sp)
        }
        Spacer(Modifier.height(10.dp))
        Box(
            Modifier
                .fillMaxWidth()
                .height(6.dp)
                .clip(RoundedCornerShape(999.dp))
                .background(MomentraTokens.Sheet),
        ) {
            Box(
                Modifier
                    .fillMaxWidth(j.progress.coerceIn(0f, 1f))
                    .height(6.dp)
                    .clip(RoundedCornerShape(999.dp))
                    .background(MomentraTokens.Personal),
            )
        }
    }
}

@Composable
private fun FullWidthGhostButton(label: String, onClick: () -> Unit) {
    Box(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(MomentraTokens.Sheet)
            .clickable(onClick = onClick)
            .padding(vertical = 14.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(label, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
    }
}

@Composable
private fun PulseBottomNav() {
    Row(
        Modifier
            .fillMaxWidth()
            .background(MomentraTokens.Sheet)
            .padding(horizontal = 8.dp, vertical = 8.dp),
        horizontalArrangement = Arrangement.SpaceEvenly,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        NavItem("Pulse", Icons.Filled.Timeline, true)
        NavItem("Moments", Icons.Filled.Layers, false)
        Box(
            Modifier
                .size(48.dp)
                .clip(CircleShape)
                .background(MomentraTokens.Personal),
            contentAlignment = Alignment.Center,
        ) {
            Icon(Icons.Filled.Add, contentDescription = "Add", tint = MomentraTokens.InkOnAccent)
        }
        NavItem("Life", Icons.Filled.FavoriteBorder, false)
        NavItem("Memory", Icons.Filled.History, false)
    }
}

@Composable
private fun NavItem(label: String, icon: ImageVector, selected: Boolean) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Icon(
            icon,
            contentDescription = label,
            tint = if (selected) MomentraTokens.Personal else MomentraTokens.Muted,
            modifier = Modifier.size(22.dp),
        )
        Text(
            label,
            color = if (selected) MomentraTokens.Personal else MomentraTokens.Muted,
            fontFamily = PlusJakartaSans,
            fontSize = 10.sp,
        )
    }
}
