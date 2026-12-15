package com.example.momentra.ui.designsystem

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.momentra.ui.theme.MasterTokens
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans

enum class MomentraAppStateKind {
    Loading,
    Skeleton,
    Refreshing,
    Empty,
    Offline,
    Partial,
    Error,
    Forbidden,
    Deferred,
    Validation,
    Submitting,
    PendingReconciliation,
    Success,
    Conflict,
    DestructiveConfirm,
}

enum class ToastKind { Success, Information, Warning, Error, Pending }

@Composable
fun MomentraAppStatePanel(
    kind: MomentraAppStateKind,
    title: String,
    body: String,
    modifier: Modifier = Modifier,
    action: (@Composable () -> Unit)? = null,
) {
    val colors = LocalDesignSystemColors.current
    val accent = when (kind) {
        MomentraAppStateKind.Empty -> MomentraTokens.Context.Global
        MomentraAppStateKind.Error,
        MomentraAppStateKind.Conflict,
        MomentraAppStateKind.DestructiveConfirm -> colors.error
        MomentraAppStateKind.Validation,
        MomentraAppStateKind.PendingReconciliation,
        MomentraAppStateKind.Partial,
        MomentraAppStateKind.Offline,
        MomentraAppStateKind.Deferred,
        MomentraAppStateKind.Forbidden -> colors.warning
        MomentraAppStateKind.Success -> colors.success
        else -> colors.accent
    }
    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(MasterTokens.Radius.Panel))
            .background(colors.surface)
            .border(1.dp, colors.border, RoundedCornerShape(MasterTokens.Radius.Panel))
            .padding(MasterTokens.Space.S5)
            .semantics { contentDescription = "$kind: $title" },
    ) {
        Box(Modifier.size(width = 40.dp, height = 4.dp).clip(RoundedCornerShape(2.dp)).background(accent))
        Spacer(Modifier.height(14.dp))
        when (kind) {
            MomentraAppStateKind.Loading,
            MomentraAppStateKind.Refreshing,
            MomentraAppStateKind.Submitting -> {
                CircularProgressIndicator(color = accent, modifier = Modifier.size(28.dp), strokeWidth = 3.dp)
                Spacer(Modifier.height(12.dp))
            }
            MomentraAppStateKind.Skeleton -> {
                repeat(3) {
                    Box(Modifier.fillMaxWidth().height(12.dp).clip(RoundedCornerShape(6.dp)).background(colors.panel))
                    Spacer(Modifier.height(8.dp))
                }
            }
            MomentraAppStateKind.Empty -> {
                MomentraIllustration(id = "sun", contentDescription = "Empty education", modifier = Modifier.fillMaxWidth().height(80.dp))
                Spacer(Modifier.height(12.dp))
            }
            else -> Unit
        }
        Text(title, color = colors.textPrimary, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = MasterTokens.Type.Title)
        Spacer(Modifier.height(6.dp))
        Text(body, color = colors.textSecondary, fontFamily = PlusJakartaSans, fontSize = MasterTokens.Type.Body)
        if (action != null) {
            Spacer(Modifier.height(14.dp))
            action()
        }
    }
}

@Composable
fun MomentraToast(
    kind: ToastKind,
    message: String,
    modifier: Modifier = Modifier,
) {
    val colors = LocalDesignSystemColors.current
    val accent = when (kind) {
        ToastKind.Success -> colors.success
        ToastKind.Information -> colors.info
        ToastKind.Warning -> colors.warning
        ToastKind.Error -> colors.error
        ToastKind.Pending -> MomentraTokens.Signal.Pending
    }
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(MasterTokens.Radius.Control))
            .background(colors.panel)
            .border(1.dp, accent, RoundedCornerShape(MasterTokens.Radius.Control))
            .padding(horizontal = 14.dp, vertical = 12.dp)
            .semantics { contentDescription = "$kind toast: $message" },
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Box(Modifier.size(8.dp).clip(RoundedCornerShape(4.dp)).background(accent))
        Text(message, color = colors.textPrimary, fontFamily = PlusJakartaSans, fontSize = MasterTokens.Type.Body)
    }
}
