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
import com.example.momentra.ui.designsystem.MomentraCatalogueIcon
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.shell.AppContext
import com.example.momentra.ui.theme.AmbientDarkC
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.ambientPulsePanel

private val MovementAccent = Color(0xFFA8E6C7)
private val MovementTrack = Color(0xFF285853)
private val RecoveryAccent = Color(0xFFD5C5F5)
private val ComingUpAccent = Color(0xFFF4D8AC)
private val pulseAppearance = AmbientDarkC.of(AppContext.Personal)

/** Production Pulse — Personal V4.5 wrap37 composition. No PREVIEW_FIXTURE balances. */
@Composable
fun PersonalPulseLive(
    pulse: PersonalPulseSnapshot,
    loading: Boolean,
    hideBalances: Boolean,
    previewFixture: Boolean = false,
    todayRows: List<PersonalActivityRow> = emptyList(),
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
    onRetry: () -> Unit = {},
) {
    val pct = ((pulse.workoutMinutes * 100) / 60).coerceIn(0, 100)
    val sleepLabel = pulse.sleepMinutes?.let { m -> "${m / 60}h ${m % 60}m" } ?: "No record"
    val money = if (hideBalances) "••••" else personalUnavailableMoney(pulse.spendLabel)

    Column(
        modifier
            .fillMaxSize()
            .semantics { contentDescription = "Personal Pulse" },
    ) {
        if (previewFixture) {
            PersonalStatusBanner("PREVIEW_FIXTURE · Personal V4.5 Pulse composition · not live balances")
        }
        if (loading) {
            PersonalStatusBanner("Loading Pulse…")
        }
        pulse.loadError?.let { err ->
            PersonalInlineError(err, onRetry)
        }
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
                    .ambientPulsePanel(
                        AmbientDarkC.PulseMoneyStart,
                        AmbientDarkC.PulseMoneyEnd,
                        pulseAppearance.cardBorder,
                    )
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
                        val remaining = personalUnavailableMoney(pulse.remainingLabel)
                        Text(
                            "Remaining · $remaining",
                            color = if (remaining == "—") Color(0xFFFF9CAE) else MomentraTokens.Muted,
                            fontFamily = PlusJakartaSans,
                            fontSize = 13.sp,
                        )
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
                        .ambientPulsePanel(
                            AmbientDarkC.PulseMovementStart,
                            AmbientDarkC.PulseMovementEnd,
                            AmbientDarkC.PulseMovementBorder,
                        )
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
                        .ambientPulsePanel(
                            AmbientDarkC.PulseRecoveryStart,
                            AmbientDarkC.PulseRecoveryEnd,
                            AmbientDarkC.PulseRecoveryBorder,
                        )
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
                    .ambientPulsePanel(
                        AmbientDarkC.PulseComingStart,
                        AmbientDarkC.PulseComingEnd,
                        AmbientDarkC.PulseComingBorder,
                    )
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
                pulse.journeys.take(2).forEach { j ->
                    PersonalCard(onClick = { onMoment(j.id) }) {
                        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                            PersonalFloatIllustration(
                                when {
                                    j.title.contains("fit", true) || j.typeCode.contains("LIFE", true) -> "fitness"
                                    j.title.contains("travel", true) || j.title.contains("holiday", true) -> "travel"
                                    else -> "book"
                                },
                                j.title,
                                Modifier.width(88.dp).height(72.dp),
                            )
                            Column(Modifier.weight(1f).padding(start = 8.dp)) {
                                Text("YOUR JOURNEY", color = MomentraTokens.Personal, fontFamily = PlusJakartaSans, fontSize = 11.sp)
                                Text(j.title, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 16.sp)
                                Text(j.status.ifBlank { j.typeCode }, color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                            }
                            Text("›", color = MomentraTokens.Muted, fontSize = 20.sp)
                        }
                        j.progressPercent?.let { PersonalProgressBar(it / 100f) }
                    }
                    Spacer(Modifier.height(8.dp))
                }
            }
            PersonalGhostButton("All Moments", onAllMoments)
            PersonalH2("Need attention")
            PersonalCard {
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    MomentraCatalogueIcon("semantic-receipt", "Automatic captures", MomentraTokens.Personal, size = 26.dp)
                    Column(Modifier.weight(1f)) {
                        Text("Automatic captures", color = MomentraTokens.Text, fontFamily = PlusJakartaSans)
                        PersonalMuted("${pulse.attentionCount} records to review")
                    }
                    PersonalCompactAction("Review", onReviewAttention)
                }
            }
            PersonalH2("Today's activity")
            if (todayRows.isNotEmpty()) {
                todayRows.forEach { row ->
                    PersonalHistoryRow(
                        title = row.title,
                        meta = "${PersonalActivityFilters.typeOf(row)} · ${row.occurredAt.take(10)}",
                        trailing = personalHistoryTrailing(row, hideBalances),
                        iconId = personalActivityIcon(row),
                    )
                    Spacer(Modifier.height(8.dp))
                }
            } else if (pulse.todayActivity.isNotEmpty()) {
                pulse.todayActivity.forEach { line ->
                    PersonalHistoryRow(
                        title = line,
                        meta = "Today",
                        trailing = "›",
                        iconId = personalSurfaceIcon(line),
                    )
                    Spacer(Modifier.height(8.dp))
                }
            } else {
                PersonalCard { PersonalMuted("Nothing captured here yet.") }
            }
            Spacer(Modifier.height(8.dp))
            MomentraPrimaryButton(label = "Can I afford something?", onClick = onAsk)
            Spacer(Modifier.height(8.dp))
            PersonalGhostButton("All activity", onAllActivity)
            PersonalH2("More")
            val more = listOf(
                Triple("Action center", "semantic-receipt", onActionCenter),
                Triple("Decision studio", "semantic-target", onDecisionStudio),
                Triple("Connections", "semantic-wallet", onConnections),
            )
            more.chunked(2).forEach { row ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    row.forEach { (title, icon, action) ->
                        PersonalMenuTile(title, icon, Modifier.weight(1f), action)
                    }
                    if (row.size == 1) Spacer(Modifier.weight(1f))
                }
                Spacer(Modifier.height(10.dp))
            }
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
