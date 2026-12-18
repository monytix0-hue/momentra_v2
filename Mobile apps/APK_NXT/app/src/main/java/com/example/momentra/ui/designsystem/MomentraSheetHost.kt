package com.example.momentra.ui.designsystem

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.SheetState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.ui.shell.components.MomentraWindowSize
import com.example.momentra.ui.shell.components.rememberMomentraWindowSize
import com.example.momentra.ui.shell.components.sheetMaxHeight
import com.example.momentra.ui.theme.MasterTokens
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.UnifiedObsidian

/** Sheet height contract aligned to Master / Trip Quick Add patterns. */
enum class MomentraSheetHeight {
    /** Short picker / confirmation — may rest partially expanded. */
    Standard,
    /** Stacked form — skip partial expand (Trip expense pattern). */
    Stacked,
    /** Near full-height capture. */
    Full,
}

@Composable
fun MomentraSheetDragHandle(
    color: Color = Color.White.copy(alpha = 0.2f),
) {
    Box(
        modifier = Modifier
            .padding(top = 12.dp, bottom = 4.dp)
            .size(width = 40.dp, height = 5.dp)
            .clip(RoundedCornerShape(100.dp))
            .background(color),
    )
}

@Composable
fun MomentraSheetHeader(
    title: String,
    subtitle: String? = null,
    onClose: (() -> Unit)? = null,
    leading: (@Composable () -> Unit)? = null,
) {
    val colors = LocalDesignSystemColors.current
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (leading != null) leading()
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(
                title,
                color = colors.textPrimary,
                fontSize = 18.sp,
                fontWeight = FontWeight.ExtraBold,
                fontFamily = PlusJakartaSans,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            if (subtitle != null) {
                Text(
                    subtitle,
                    color = colors.textSecondary,
                    fontSize = 12.sp,
                    fontFamily = PlusJakartaSans,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
        if (onClose != null) {
            Box(
                modifier = Modifier
                    .size(32.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(UnifiedObsidian.Control)
                    .border(1.dp, UnifiedObsidian.Border, RoundedCornerShape(16.dp))
                    .clickable(onClick = onClose),
                contentAlignment = Alignment.Center,
            ) {
                Text("✕", color = colors.textPrimary, fontSize = 12.sp)
            }
        }
    }
}

/**
 * Form sheet host: scrollable body + sticky primary actions + IME/safe-area padding.
 * Reuses Material3 [ModalBottomSheet] (same stack as [com.example.momentra.ui.shell.components.MomentraModalBottomSheet]).
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MomentraFormSheet(
    visible: Boolean,
    onDismissRequest: () -> Unit,
    title: String,
    modifier: Modifier = Modifier,
    subtitle: String? = null,
    height: MomentraSheetHeight = MomentraSheetHeight.Stacked,
    dirty: Boolean = false,
    containerColor: Color = UnifiedObsidian.Raised,
    primaryAction: (@Composable () -> Unit)? = null,
    secondaryAction: (@Composable () -> Unit)? = null,
    leading: (@Composable () -> Unit)? = null,
    window: MomentraWindowSize = rememberMomentraWindowSize(),
    content: @Composable ColumnScope.() -> Unit,
) {
    if (!visible) return
    var showDiscard by remember { mutableStateOf(false) }
    val skipPartial = height != MomentraSheetHeight.Standard
    val sheetState: SheetState = rememberModalBottomSheetState(skipPartiallyExpanded = skipPartial)
    val maxH = sheetMaxHeight(window)

    fun requestDismiss() {
        if (dirty) showDiscard = true else onDismissRequest()
    }

    ModalBottomSheet(
        onDismissRequest = { requestDismiss() },
        sheetState = sheetState,
        containerColor = containerColor,
        dragHandle = { MomentraSheetDragHandle() },
        modifier = modifier,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = maxH)
                .imePadding()
                .navigationBarsPadding()
                .padding(horizontal = window.contentHorizontalPadding)
                .padding(bottom = 12.dp),
        ) {
            val maxW = window.sheetContentMaxWidth
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .then(if (maxW != null) Modifier.widthIn(max = maxW) else Modifier)
                    .align(Alignment.CenterHorizontally),
            ) {
                MomentraSheetHeader(
                    title = title,
                    subtitle = subtitle,
                    onClose = { requestDismiss() },
                    leading = leading,
                )
                Spacer(Modifier.height(12.dp))
                Column(
                    modifier = Modifier
                        .weight(1f, fill = false)
                        .fillMaxWidth()
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    content = content,
                )
                if (primaryAction != null || secondaryAction != null) {
                    Spacer(Modifier.height(12.dp))
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        primaryAction?.invoke()
                        secondaryAction?.invoke()
                    }
                }
            }
        }
    }

    if (showDiscard) {
        MomentraDiscardConfirmDialog(
            onKeepEditing = { showDiscard = false },
            onDiscard = {
                showDiscard = false
                onDismissRequest()
            },
        )
    }
}

@Composable
fun MomentraDiscardConfirmDialog(
    onKeepEditing: () -> Unit,
    onDiscard: () -> Unit,
    title: String = "Discard changes?",
    body: String = "Unsaved edits will be lost. You can cancel to keep editing or discard to close.",
) {
    val colors = LocalDesignSystemColors.current
    AlertDialog(
        onDismissRequest = onKeepEditing,
        title = { Text(title, color = colors.textPrimary, fontFamily = PlusJakartaSans) },
        text = { Text(body, color = colors.textSecondary, fontFamily = PlusJakartaSans) },
        confirmButton = {
            TextButton(onClick = onDiscard) {
                Text("Discard", color = colors.error, fontFamily = PlusJakartaSans)
            }
        },
        dismissButton = {
            TextButton(onClick = onKeepEditing) {
                Text("Keep editing", color = colors.accent, fontFamily = PlusJakartaSans)
            }
        },
        containerColor = UnifiedObsidian.Raised,
    )
}

/**
 * Single-flight submit guard — blocks duplicate taps while [busy].
 * Callers must set busy true before the async work and false in finally.
 */
class SubmitGuard {
    @Volatile
    private var busy: Boolean = false

    fun tryAcquire(): Boolean {
        synchronized(this) {
            if (busy) return false
            busy = true
            return true
        }
    }

    fun release() {
        synchronized(this) { busy = false }
    }

    val isBusy: Boolean get() = busy
}

@Composable
fun rememberSubmitGuard(): SubmitGuard = remember { SubmitGuard() }
