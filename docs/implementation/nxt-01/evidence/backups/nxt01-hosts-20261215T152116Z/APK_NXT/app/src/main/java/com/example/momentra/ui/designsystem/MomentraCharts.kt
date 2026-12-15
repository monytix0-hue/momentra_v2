package com.example.momentra.ui.designsystem

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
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
import com.example.momentra.ui.theme.MasterTokens
import com.example.momentra.ui.theme.PlusJakartaSans

/** Honest chart data states — never invent metrics or convert missing→zero. */
enum class ChartDataState {
    Empty,
    Unavailable,
    Partial,
    Populated,
}

data class ChartPoint(val label: String, val value: Float?)

@Composable
fun MomentraProgressBar(
    progress: Float?,
    state: ChartDataState,
    modifier: Modifier = Modifier,
    label: String? = null,
) {
    val colors = LocalDesignSystemColors.current
    Column(modifier.semantics { contentDescription = label ?: "Progress $state" }) {
        if (label != null) {
            Text(label, color = colors.textSecondary, fontFamily = PlusJakartaSans, fontSize = MasterTokens.Type.Label)
            Spacer(Modifier.height(6.dp))
        }
        Box(
            Modifier
                .fillMaxWidth()
                .height(10.dp)
                .clip(RoundedCornerShape(999.dp))
                .background(colors.panel)
                .border(1.dp, colors.border, RoundedCornerShape(999.dp)),
        ) {
            when (state) {
                ChartDataState.Populated, ChartDataState.Partial -> {
                    val p = (progress ?: 0f).coerceIn(0f, 1f)
                    Box(
                        Modifier
                            .fillMaxHeight()
                            .fillMaxWidth(p)
                            .background(if (state == ChartDataState.Partial) colors.warning else colors.accent),
                    )
                }
                else -> Unit
            }
        }
        ChartStateCaption(state)
    }
}

@Composable
fun MomentraDonutChart(
    fraction: Float?,
    state: ChartDataState,
    modifier: Modifier = Modifier,
    centerLabel: String? = null,
) {
    val colors = LocalDesignSystemColors.current
    Column(modifier, horizontalAlignment = Alignment.CenterHorizontally) {
        Box(contentAlignment = Alignment.Center, modifier = Modifier.size(120.dp)) {
            Canvas(Modifier.size(120.dp).semantics { contentDescription = "Donut $state" }) {
                val stroke = Stroke(width = 14.dp.toPx(), cap = StrokeCap.Round)
                drawArc(colors.panel, 0f, 360f, false, style = stroke)
                when (state) {
                    ChartDataState.Populated, ChartDataState.Partial -> {
                        val f = (fraction ?: 0f).coerceIn(0f, 1f)
                        drawArc(
                            color = if (state == ChartDataState.Partial) colors.warning else colors.accent,
                            startAngle = -90f,
                            sweepAngle = 360f * f,
                            useCenter = false,
                            style = stroke,
                        )
                    }
                    else -> Unit
                }
            }
            Text(
                when (state) {
                    ChartDataState.Populated -> centerLabel ?: "${((fraction ?: 0f) * 100).toInt()}%"
                    ChartDataState.Partial -> "Partial"
                    ChartDataState.Empty -> "—"
                    ChartDataState.Unavailable -> "N/A"
                },
                color = colors.textPrimary,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Bold,
                fontSize = MasterTokens.Type.Body,
            )
        }
        ChartStateCaption(state)
    }
}

@Composable
fun MomentraBarChart(
    points: List<ChartPoint>,
    state: ChartDataState,
    modifier: Modifier = Modifier,
) {
    val colors = LocalDesignSystemColors.current
    Column(modifier.semantics { contentDescription = "Bar chart $state" }) {
        when (state) {
            ChartDataState.Empty -> Text("No values to chart", color = colors.textSecondary, fontFamily = PlusJakartaSans)
            ChartDataState.Unavailable -> Text("Chart unavailable", color = colors.warning, fontFamily = PlusJakartaSans)
            ChartDataState.Partial, ChartDataState.Populated -> {
                val known = points.mapNotNull { it.value }
                val max = known.maxOrNull()?.takeIf { it > 0f }
                Row(
                    Modifier.fillMaxWidth().height(120.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.Bottom,
                ) {
                    points.forEach { point ->
                        Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
                            val v = point.value
                            if (v == null) {
                                Box(
                                    Modifier
                                        .fillMaxWidth()
                                        .height(8.dp)
                                        .clip(RoundedCornerShape(4.dp))
                                        .background(colors.border.copy(alpha = 0.4f)),
                                )
                            } else if (max != null) {
                                Box(
                                    Modifier
                                        .fillMaxWidth()
                                        .fillMaxHeight((v / max).coerceIn(0.05f, 1f))
                                        .clip(RoundedCornerShape(6.dp))
                                        .background(if (state == ChartDataState.Partial) colors.warning else colors.accent),
                                )
                            } else {
                                // Honest empty height — do not invent bar height when max is 0/unknown
                                Box(Modifier.fillMaxWidth().height(4.dp).background(colors.border))
                            }
                            Spacer(Modifier.height(4.dp))
                            Text(point.label, color = colors.textSecondary, fontFamily = PlusJakartaSans, fontSize = MasterTokens.Type.Label, maxLines = 1)
                        }
                    }
                }
            }
        }
        ChartStateCaption(state)
    }
}

@Composable
fun MomentraTrendChart(
    points: List<ChartPoint>,
    state: ChartDataState,
    modifier: Modifier = Modifier,
) {
    val colors = LocalDesignSystemColors.current
    Column(modifier.semantics { contentDescription = "Trend chart $state" }) {
        when (state) {
            ChartDataState.Empty -> Text("No trend yet", color = colors.textSecondary, fontFamily = PlusJakartaSans)
            ChartDataState.Unavailable -> Text("Trend unavailable", color = colors.warning, fontFamily = PlusJakartaSans)
            ChartDataState.Partial, ChartDataState.Populated -> {
                val values = points.map { it.value }
                Canvas(Modifier.fillMaxWidth().height(100.dp).background(colors.panel).padding(8.dp)) {
                    val known = values.mapIndexedNotNull { i, v -> v?.let { i to it } }
                    if (known.size < 2) return@Canvas
                    val max = known.maxOf { it.second }
                    val min = known.minOf { it.second }
                    val range = (max - min).takeIf { it > 0f } ?: 1f
                    val stepX = size.width / (values.size - 1).coerceAtLeast(1)
                    val pathPts = known.map { (i, v) ->
                        Offset(i * stepX, size.height - ((v - min) / range) * size.height)
                    }
                    for (i in 0 until pathPts.lastIndex) {
                        drawLine(
                            color = if (state == ChartDataState.Partial) colors.warning else colors.accent,
                            start = pathPts[i],
                            end = pathPts[i + 1],
                            strokeWidth = 3.dp.toPx(),
                            cap = StrokeCap.Round,
                        )
                    }
                }
            }
        }
        ChartStateCaption(state)
    }
}

@Composable
fun MomentraPeriodComparison(
    leftLabel: String,
    leftValue: String?,
    rightLabel: String,
    rightValue: String?,
    state: ChartDataState,
    modifier: Modifier = Modifier,
) {
    val colors = LocalDesignSystemColors.current
    Row(modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        PeriodCell(leftLabel, leftValue, state, Modifier.weight(1f))
        PeriodCell(rightLabel, rightValue, state, Modifier.weight(1f))
    }
}

@Composable
private fun PeriodCell(label: String, value: String?, state: ChartDataState, modifier: Modifier) {
    val colors = LocalDesignSystemColors.current
    Column(
        modifier
            .clip(RoundedCornerShape(MasterTokens.Radius.Control))
            .background(colors.panel)
            .border(1.dp, colors.border, RoundedCornerShape(MasterTokens.Radius.Control))
            .padding(MasterTokens.Space.S3),
    ) {
        Text(label, color = colors.textSecondary, fontFamily = PlusJakartaSans, fontSize = MasterTokens.Type.Label)
        Spacer(Modifier.height(4.dp))
        Text(
            when (state) {
                ChartDataState.Unavailable -> "Unavailable"
                ChartDataState.Empty -> "—"
                else -> value ?: "—"
            },
            color = colors.textPrimary,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = MasterTokens.Type.Title,
        )
    }
}

@Composable
fun MomentraChartLegend(
    items: List<Pair<String, Color>>,
    modifier: Modifier = Modifier,
) {
    val colors = LocalDesignSystemColors.current
    Row(modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        items.forEach { (label, color) ->
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(10.dp).clip(RoundedCornerShape(2.dp)).background(color))
                Spacer(Modifier.width(6.dp))
                Text(label, color = colors.textSecondary, fontFamily = PlusJakartaSans, fontSize = MasterTokens.Type.Label)
            }
        }
    }
}

@Composable
fun MomentraMovementRing(
    fraction: Float?,
    state: ChartDataState,
    modifier: Modifier = Modifier,
) {
    Column(modifier, horizontalAlignment = Alignment.CenterHorizontally) {
        MomentraDonutChart(fraction = fraction, state = state, centerLabel = null)
        MomentraIllustration(id = "fitness", contentDescription = "Movement", modifier = Modifier.fillMaxWidth().height(64.dp))
    }
}

@Composable
private fun ChartStateCaption(state: ChartDataState) {
    val colors = LocalDesignSystemColors.current
    val text = when (state) {
        ChartDataState.Empty -> "Empty"
        ChartDataState.Unavailable -> "Unavailable"
        ChartDataState.Partial -> "Partial data"
        ChartDataState.Populated -> null
    }
    if (text != null) {
        Spacer(Modifier.height(4.dp))
        Text(text, color = colors.textSecondary, fontFamily = PlusJakartaSans, fontSize = MasterTokens.Type.Label)
    }
}
