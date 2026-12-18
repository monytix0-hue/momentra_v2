package com.example.momentra.ui.business

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.ui.designsystem.MomentraContextChrome
import com.example.momentra.ui.designsystem.MomentraContextField
import com.example.momentra.ui.designsystem.MomentraContextSheet
import com.example.momentra.ui.designsystem.MomentraContextStatusBanner
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.global.GlobalV11Art
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.UnifiedObsidian

private val BusinessChrome = MomentraContextChrome.Business

@Composable
internal fun BusinessMuted(text: String) {
    Text(
        text,
        color = MomentraTokens.Muted,
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.Medium,
        fontSize = 12.sp,
    )
}

@Composable
internal fun BusinessH2(text: String) {
    Text(
        text,
        color = MomentraTokens.Text,
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.Bold,
        fontSize = 18.sp,
    )
}

@Composable
fun BusinessCreateCompanySheet(
    onClose: () -> Unit,
    onFailClosed: (String) -> Unit,
) {
    var name by remember { mutableStateOf("") }
    var message by remember { mutableStateOf<String?>(null) }
    var submitting by remember { mutableStateOf(false) }

    BusinessSheet(title = "Create company", onClose = onClose) {
        BusinessMuted("BUSINESS · COMPANY")
        BusinessH2("Give your business a home.")
        BusinessMuted("A company holds Moments, records, and team access. Nothing is invented locally.")
        Spacer(Modifier.height(8.dp))
        GlobalV11Art("goal", Modifier.fillMaxWidth().height(88.dp), 88.dp)
        Spacer(Modifier.height(8.dp))
        MomentraContextField(
            label = "Company name",
            value = name,
            onChange = { name = it },
            placeholder = "e.g. Northwind Trading",
        )
        message?.let {
            Spacer(Modifier.height(8.dp))
            MomentraContextStatusBanner(text = it, tone = MomentraTokens.Business)
        }
        Spacer(Modifier.height(12.dp))
        MomentraPrimaryButton(
            label = if (submitting) "Working…" else "Create company",
            enabled = name.isNotBlank() && !submitting,
            loading = submitting,
            onClick = {
                submitting = true
                // No authorized company-create API on APK_NXT HEAD — honest fail-closed.
                message = "Company create is unavailable. No fictitious company was created."
                submitting = false
                onFailClosed(message!!)
            },
        )
        Spacer(Modifier.height(8.dp))
        MomentraSecondaryButton(label = "Cancel", onClick = onClose)
    }
}

@Composable
fun BusinessCreateMomentSheet(
    onClose: () -> Unit,
    onFailClosed: (String) -> Unit,
) {
    var step by remember { mutableStateOf(0) }
    var kind by remember { mutableStateOf<BusinessMomentKind?>(null) }
    var name by remember { mutableStateOf("") }
    var message by remember { mutableStateOf<String?>(null) }
    var submitting by remember { mutableStateOf(false) }

    BusinessSheet(
        title = if (step == 0) "Create Moment" else "Name your Moment",
        onClose = onClose,
    ) {
        if (step == 0) {
            BusinessMuted("BUSINESS · CREATE")
            BusinessH2("What are you building?")
            BusinessMuted("Pick a Moment kind. Industry setup ships later — this only captures your choice.")
            Spacer(Modifier.height(8.dp))
            BusinessEmptyCatalog.kinds.chunked(2).forEach { row ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                    row.forEach { card ->
                        Column(
                            Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(15.dp))
                                .background(Color(0xFF17283B))
                                .border(1.dp, card.accent.copy(alpha = 0.35f), RoundedCornerShape(15.dp))
                                .clickable {
                                    kind = card
                                    step = 1
                                    message = null
                                }
                                .padding(12.dp),
                        ) {
                            GlobalV11Art(
                                BusinessEmptyCatalog.artKind(card.icon),
                                Modifier.align(Alignment.End).size(56.dp),
                                56.dp,
                            )
                            Text(
                                card.shortName,
                                color = Color(0xFFF1F4FC),
                                fontFamily = PlusJakartaSans,
                                fontWeight = FontWeight.Bold,
                                fontSize = 14.sp,
                            )
                            BusinessMuted(card.title)
                        }
                    }
                    if (row.size == 1) Spacer(Modifier.weight(1f))
                }
                Spacer(Modifier.height(9.dp))
            }
        } else {
            val selected = kind
            BusinessMuted("BUSINESS · ${selected?.shortName?.uppercase().orEmpty()}")
            BusinessH2(selected?.headline ?: "Name your Moment")
            BusinessMuted(selected?.name.orEmpty())
            Spacer(Modifier.height(8.dp))
            MomentraContextField(
                label = "Moment name",
                value = name,
                onChange = { name = it },
                placeholder = "e.g. Main warehouse",
            )
            message?.let {
                Spacer(Modifier.height(8.dp))
                MomentraContextStatusBanner(text = it, tone = MomentraTokens.Business)
            }
            Spacer(Modifier.height(12.dp))
            MomentraPrimaryButton(
                label = if (submitting) "Working…" else "Activate Moment",
                enabled = name.isNotBlank() && selected != null && !submitting,
                loading = submitting,
                onClick = {
                    submitting = true
                    message =
                        "Moment activation is unavailable. Type “${selected?.id}” was not activated. No sample records."
                    submitting = false
                    onFailClosed(message!!)
                },
            )
            Spacer(Modifier.height(8.dp))
            MomentraSecondaryButton(
                label = "Back to kinds",
                onClick = {
                    step = 0
                    message = null
                },
            )
        }
    }
}

@Composable
fun BusinessSelectMomentSheet(
    moments: List<BusinessEmptyMoment>,
    onSelect: (String) -> Unit,
    onCreate: () -> Unit,
    onClose: () -> Unit,
) {
    BusinessSheet(title = "Choose a Moment", onClose = onClose) {
        BusinessMuted("BUSINESS · SELECT")
        BusinessH2("Continue where you left off.")
        BusinessMuted("Only Moments returned by bootstrap are listed. Nothing is invented.")
        Spacer(Modifier.height(8.dp))
        moments.forEach { moment ->
            Column(
                Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(UnifiedObsidian.Control)
                    .clickable { onSelect(moment.id) }
                    .padding(14.dp),
            ) {
                Text(moment.title, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                if (moment.detail.isNotBlank()) BusinessMuted(moment.detail)
            }
            Spacer(Modifier.height(8.dp))
        }
        MomentraPrimaryButton(label = "Create another Moment", onClick = onCreate)
        Spacer(Modifier.height(8.dp))
        MomentraSecondaryButton(label = "Close", onClick = onClose)
    }
}

@Composable
private fun BusinessSheet(
    title: String,
    onClose: () -> Unit,
    content: @Composable ColumnScope.() -> Unit,
) {
    MomentraContextSheet(
        chrome = BusinessChrome,
        title = title,
        onClose = onClose,
        rise = true,
        imePad = true,
        content = content,
    )
}
