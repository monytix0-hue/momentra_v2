package com.example.momentra.ui.personal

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
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.repository.PersonalPulseSnapshot
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans

private val MovementPanel = Color(0xFF173B39)
private val MovementAccent = Color(0xFFA8E6C7)
private val MovementTrack = Color(0xFF285853)
private val RecoveryPanel = Color(0xFF30264B)
private val RecoveryAccent = Color(0xFFD5C5F5)
private val ComingUpPanel = Color(0xFF3A3023)
private val ComingUpAccent = Color(0xFFF4D8AC)

/** Production Pulse — Personal V4.5 wrap37 composition. No PREVIEW_FIXTURE balances. */
@Composable
fun PersonalPulseLive(
    pulse: PersonalPulseSnapshot,
    loading: Boolean,
    hideBalances: Boolean,
    previewFixture: Boolean = false,
    modifier: Modifier = Modifier,
    onExploreMoney: () -> Unit = {},
    onMovement: () -> Unit = {},
    onRecovery: () -> Unit = {},
    onComingUp: () -> Unit = {},
    onAllMoments: () -> Unit = {},
    onAllActivity: () -> Unit = {},
    onAsk: () -> Unit = {},
    onReviewAttention: () -> Unit = {},
    onMoment: (String) -> Unit = {},
    onActionCenter: () -> Unit = {},
    onDecisionStudio: () -> Unit = {},
    onConnections: () -> Unit = {},
    onGear: () -> Unit = {},
    onConnect: () -> Unit = {},
    onCapture: () -> Unit = {},
) {
    val pct = ((pulse.workoutMinutes * 100) / 60).coerceIn(0, 100)
    val sleepLabel = pulse.sleepMinutes?.let { m -> "${m / 60}h ${m % 60}m" } ?: "No record"
    val money = if (hideBalances) "••••" else pulse.spendLabel

    Column(
        modifier
            .fillMaxSize()
            .background(MomentraTokens.Canvas)
            .semantics { contentDescription = "Personal Pulse" },
    ) {
        if (previewFixture) {
            PersonalStatusBanner("PREVIEW_FIXTURE · Personal V4.5 Pulse composition · not live balances")
        }
        if (loading) {
            PersonalStatusBanner("Loading Pulse…")
        }
        pulse.loadError?.let { PersonalStatusBanner(it, Color(0xFFFF9CAE)) }
        Column(
            Modifier
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 12.dp),
        ) {
            PersonalHeading("Life in motion.", "Your day so far", onGear)
            Spacer(Modifier.height(12.dp))
            if (pulse.cold && !previewFixture) {
                PersonalEmptyState(
                    title = "Make today yours.",
                    body = "Connect money or capture a first record. Widgets stay visible with live empty values.",
                    action = "Capture",
                    onAction = onCapture,
                )
                Spacer(Modifier.height(8.dp))
                PersonalGhostButton("Connect", onConnect)
                Spacer(Modifier.height(12.dp))
            }
            Column(
                Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(MomentraTokens.Card)
                    .padding(14.dp),
            ) {
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text("MONEY", color = MomentraTokens.Personal, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                        Text(
                            money,
                            color = MomentraTokens.Text,
                            fontFamily = PlusJakartaSans,
                            fontWeight = FontWeight.Bold,
                            fontSize = 42.sp,
                        )
                        Text(pulse.moneyHint, color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 14.sp)
                    }
                    PersonalFloatIllustration("money", "Money", Modifier.width(105.dp).height(88.dp))
                }
                Spacer(Modifier.height(8.dp))
                MomentraPrimaryButton(label = "Explore my money", onClick = onExploreMoney)
            }
            Spacer(Modifier.height(10.dp))
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                Column(
                    Modifier
                        .weight(1f)
                        .height(180.dp)
                        .clip(RoundedCornerShape(16.dp))
                        .background(MovementPanel)
                        .clickable(onClick = onMovement)
                        .padding(12.dp)
                        .semantics { contentDescription = "Movement" },
                    verticalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text("MOVEMENT", color = MovementAccent, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                    Box(Modifier.fillMaxWidth().height(100.dp), contentAlignment = Alignment.Center) {
                        MovementRingLive(pct / 100f, pulse.workoutMinutes)
                    }
                    Text(
                        if (pulse.workoutMinutes == 0) "No workout recorded today" else "$pct% of example 60 min target",
                        color = MovementAccent,
                        fontFamily = PlusJakartaSans,
                        fontSize = 11.sp,
                    )
                }
                Column(
                    Modifier
                        .weight(1f)
                        .height(180.dp)
                        .clip(RoundedCornerShape(16.dp))
                        .background(RecoveryPanel)
                        .clickable(onClick = onRecovery)
                        .padding(12.dp)
                        .semantics { contentDescription = "Recovery" },
                    verticalArrangement = Arrangement.SpaceBetween,
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text("RECOVERY", color = RecoveryAccent, fontFamily = PlusJakartaSans, fontSize = 12.sp, modifier = Modifier.align(Alignment.Start))
                    PersonalFloatIllustration("moon", null, Modifier.fillMaxWidth().height(56.dp))
                    Text(sleepLabel, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 24.sp)
                    Text("Recorded sleep today", color = RecoveryAccent, fontFamily = PlusJakartaSans, fontSize = 11.sp)
                }
            }
            Spacer(Modifier.height(10.dp))
            Row(
                Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(ComingUpPanel)
                    .clickable(onClick = onComingUp)
                    .padding(14.dp)
                    .semantics { contentDescription = "Coming up" },
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(Modifier.weight(1f)) {
                    Text("COMING UP", color = ComingUpAccent, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                    Text(pulse.comingUpTitle, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 20.sp, modifier = Modifier.padding(vertical = 8.dp))
                    Text(pulse.comingUpDate, color = ComingUpAccent, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                }
                Box(Modifier.size(40.dp).clip(CircleShape).background(ComingUpAccent), contentAlignment = Alignment.Center) {
                    Text(
                        pulse.comingUpDate.filter { it.isDigit() }.takeLast(2).ifBlank { "+" },
                        color = Color(0xFF142438),
                        fontFamily = PlusJakartaSans,
                        fontWeight = FontWeight.Bold,
                    )
                }
            }
            PersonalH2("Your journeys")
            if (pulse.journeys.isEmpty()) {
                PersonalEmptyState(
                    title = "No journeys yet",
                    body = "Personal Quick Adds do not require a Moment. Create a journey when you are ready.",
                    action = "New Moment",
                    onAction = onAllMoments,
                )
            } else {
                pulse.journeys.forEach { j ->
                    PersonalCard(onClick = { onMoment(j.id) }) {
                        Text("YOUR JOURNEY", color = MomentraTokens.Personal, fontFamily = PlusJakartaSans, fontSize = 11.sp)
                        Text(j.title, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 16.sp)
                        Text(j.status.ifBlank { j.typeCode }, color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                    }
                    Spacer(Modifier.height(8.dp))
                }
            }
            PersonalGhostButton("All Moments", onAllMoments)
            PersonalH2("Need attention")
            PersonalCard {
                Text("Automatic captures", color = MomentraTokens.Text, fontFamily = PlusJakartaSans)
                PersonalMuted("${pulse.attentionCount} records to review")
                Spacer(Modifier.height(8.dp))
                PersonalGhostButton("Review", onReviewAttention)
            }
            PersonalH2("Today's activity")
            if (pulse.todayActivity.isEmpty()) {
                PersonalMuted("Nothing captured here yet.")
            } else {
                pulse.todayActivity.forEach { line ->
                    PersonalCard { Text(line, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontSize = 14.sp) }
                    Spacer(Modifier.height(8.dp))
                }
            }
            PersonalGhostButton("Can I afford something?", onAsk)
            Spacer(Modifier.height(8.dp))
            PersonalGhostButton("All activity", onAllActivity)
            PersonalH2("More")
            PersonalCard(onClick = onActionCenter) { Text("Action center", color = MomentraTokens.Text, fontFamily = PlusJakartaSans) }
            Spacer(Modifier.height(8.dp))
            PersonalCard(onClick = onDecisionStudio) { Text("Decision studio", color = MomentraTokens.Text, fontFamily = PlusJakartaSans) }
            Spacer(Modifier.height(8.dp))
            PersonalCard(onClick = onConnections) { Text("Connections", color = MomentraTokens.Text, fontFamily = PlusJakartaSans) }
            PersonalMuted("Widgets stay visible when a backend section is empty. Amounts are live or an em dash.")
            Spacer(Modifier.height(16.dp))
        }
    }
}

@Composable
private fun MovementRingLive(progress: Float, minutes: Int) {
    Box(contentAlignment = Alignment.Center, modifier = Modifier.size(100.dp)) {
        Canvas(Modifier.fillMaxSize()) {
            val stroke = 12.dp.toPx()
            val diameter = size.minDimension - stroke
            val topLeft = Offset((size.width - diameter) / 2f, (size.height - diameter) / 2f)
            drawArc(MovementTrack, -90f, 360f, false, topLeft, Size(diameter, diameter), style = Stroke(stroke, cap = StrokeCap.Round))
            drawArc(MovementAccent, -90f, 360f * progress.coerceIn(0f, 1f), false, topLeft, Size(diameter, diameter), style = Stroke(stroke, cap = StrokeCap.Round))
        }
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text("$minutes", color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 23.sp)
            Text("minutes", color = MovementAccent, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        }
    }
}
