package com.example.momentra.ui.shell.business.shared

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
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
import com.example.momentra.ui.shell.business.mto.MtoToastAction
import com.example.momentra.ui.shell.business.mto.MtoToastKind
import com.example.momentra.ui.shell.business.mto.MtoToastSpec
import com.example.momentra.ui.shell.business.mto.OperatingToastStyle
import com.example.momentra.ui.theme.PlusJakartaSans

/**
 * DST-QA-STATE · Quick Add overlays + Saved toast for Distribution and Trading.
 *
 * Figma `rknfN9EikSCdqmqXogR29o`: Saved toast `34:16855`; overlay cards `81:16461` (Validation),
 * `71:17930` (Saving), `71:17922` (Permission), `71:17913` (Discard). Restaurant and Retail keep
 * their own catalogs — this one is not wired there.
 */
enum class OperatingQaState {
    Validation,
    Saving,
    Permission,
    Discard,
    Loading,
}

data class OperatingQaCopy(
    val title: String,
    val body: String,
    /** Left, neutral button. */
    val secondary: String,
    /** Right, red button — always the "leave" action (Back to hub / Discard). */
    val primary: String,
) {
    companion object {
        /**
         * MKT Client (CLIENT_CAMPAIGN) variant — Figma `rknfN9EikSCdqmqXogR29o` Saving `64:16631`,
         * Discard `54:17111`, Permission `57:16065`, Loading `57:16075`. Same buttons as DST,
         * campaign-scoped wording.
         */
        fun marketing(state: OperatingQaState): OperatingQaCopy = when (state) {
            OperatingQaState.Validation -> OperatingQaCopy(
                title = "Can't save yet",
                body = "Fix the fields marked in red, then try again. Nothing was posted in this campaign.",
                secondary = "Close",
                primary = "Back to hub",
            )
            OperatingQaState.Saving -> OperatingQaCopy(
                title = "Saving…",
                body = "Posting this Quick Add in this campaign with an idempotency key. Keep this sheet open. " +
                    "If the network drops, retry will not duplicate the fact.",
                secondary = "Wait",
                primary = "Back to hub",
            )
            OperatingQaState.Permission -> OperatingQaCopy(
                title = "Permission denied",
                body = "Your role cannot post this Quick Add in this campaign. Ask the account lead or an admin " +
                    "for a grant. Nothing was saved.",
                secondary = "Close",
                primary = "Back to hub",
            )
            OperatingQaState.Discard -> OperatingQaCopy(
                title = "Discard this entry?",
                body = "You have unsaved changes on this Quick Add in this campaign. Discard closes the sheet " +
                    "without saving anything; Keep editing returns to your draft.",
                secondary = "Keep editing",
                primary = "Discard",
            )
            OperatingQaState.Loading -> OperatingQaCopy(
                title = "Still working…",
                body = "This campaign Quick Add is still reaching the server. Keep this sheet open.",
                secondary = "Wait",
                primary = "Back to hub",
            )
        }
    }
}

object OperatingQaStates {
    val DistributionAccent = Color(0xFFEA580C)

    fun copy(state: OperatingQaState): OperatingQaCopy = when (state) {
        OperatingQaState.Validation -> OperatingQaCopy(
            title = "Can't save yet",
            body = "Add the required fields, then try again.",
            secondary = "Close",
            primary = "Back to hub",
        )
        OperatingQaState.Saving -> OperatingQaCopy(
            title = "Saving…",
            body = "Posting this Quick Add with an idempotency key. Keep this sheet open. " +
                "If the network drops, retry will not duplicate the fact.",
            secondary = "Wait",
            primary = "Back to hub",
        )
        OperatingQaState.Permission -> OperatingQaCopy(
            title = "Permission denied",
            body = "Your role cannot post this Quick Add on this Moment. Ask an owner or admin for a grant. " +
                "Nothing was saved.",
            secondary = "Close",
            primary = "Back to hub",
        )
        OperatingQaState.Discard -> OperatingQaCopy(
            title = "Discard this entry?",
            body = "You have unsaved changes on this Quick Add. Discard closes the sheet without saving anything; " +
                "Keep editing returns to your draft.",
            secondary = "Keep editing",
            primary = "Discard",
        )
        OperatingQaState.Loading -> OperatingQaCopy(
            title = "Still working…",
            body = "This Quick Add is still reaching the server. Keep this sheet open.",
            secondary = "Wait",
            primary = "Back to hub",
        )
    }

    const val SAVED_TITLE = "Saved · posted once"
    const val SAVED_BODY = "Pulse · Moments · Life · Memory updated"
    const val SAVED_ACTION = "View"

    /** `34:16855` — hub Saved toast; "View" opens Pulse via [OperatingToastHost.onAction]. */
    fun savedToast(accent: Color = DistributionAccent): MtoToastSpec = MtoToastSpec(
        kind = MtoToastKind.Saved,
        title = SAVED_TITLE,
        body = SAVED_BODY,
        actionLabel = SAVED_ACTION,
        accent = accent,
        action = MtoToastAction.OpenPulse,
        style = OperatingToastStyle.HubSaved,
    )

    fun showSaved(accent: Color = DistributionAccent) {
        OperatingToastHost.show(savedToast(accent))
    }

    /** 401/403 and role errors land on the Permission card; everything else on Validation. */
    fun isForbidden(message: String?): Boolean {
        val m = message?.lowercase().orEmpty()
        return m.contains("403") || m.contains("forbidden") || m.contains("permission") ||
            m.contains("not allowed") || m.contains("unauthorized") || m.contains("your role")
    }

    fun stateForFailure(message: String?): OperatingQaState =
        if (isForbidden(message)) OperatingQaState.Permission else OperatingQaState.Validation
}

/** Hub-level state machine shared by the Distribution and Trading Quick Add hubs. */
class OperatingQaController {
    var overlay by mutableStateOf<OperatingQaState?>(null)
    var dirty by mutableStateOf(false)

    /** True after "Back to hub" while Saving: the save keeps running and the toast lands on the hub. */
    var backgrounded by mutableStateOf(false)
    private var pendingDiscard: (() -> Unit)? = null

    fun requestDismiss(dismiss: () -> Unit) {
        when {
            overlay == OperatingQaState.Saving || overlay == OperatingQaState.Loading -> Unit
            dirty -> {
                pendingDiscard = dismiss
                overlay = OperatingQaState.Discard
            }
            else -> dismiss()
        }
    }

    fun reset() {
        overlay = null
        dirty = false
        backgrounded = false
        pendingDiscard = null
    }

    /** Secondary (left) button. */
    fun onSecondary() {
        when (overlay) {
            OperatingQaState.Saving, OperatingQaState.Loading -> Unit // Wait
            OperatingQaState.Discard -> pendingDiscard = null
            else -> Unit
        }
        if (overlay != OperatingQaState.Saving && overlay != OperatingQaState.Loading) overlay = null
    }

    /** Primary (right, red) button — Back to hub / Discard. */
    fun onPrimary(closeSheet: () -> Unit) {
        when (overlay) {
            OperatingQaState.Discard -> {
                val discard = pendingDiscard
                reset()
                (discard ?: closeSheet)()
            }
            OperatingQaState.Saving, OperatingQaState.Loading -> {
                backgrounded = true
                overlay = null
                dirty = false
                closeSheet()
            }
            OperatingQaState.Validation, OperatingQaState.Permission -> {
                reset()
                closeSheet()
            }
            null -> Unit
        }
    }
}

private val QaCard = Color(0xFF151D2E)
private val QaBody = Color(0xFF8B97AD)
private val QaSecondary = Color(0xFF1E293B)
private val QaSecondaryInk = Color(0xFFF1F5F9)
private val QaPrimary = Color(0xFFEF4444)

/** Center card over a dimmed sheet (`81:16461`, `71:17930`, `71:17922`, `71:17913`). */
@Composable
fun OperatingQaOverlay(
    state: OperatingQaState,
    onSecondary: () -> Unit,
    onPrimary: () -> Unit,
    modifier: Modifier = Modifier,
    /** Optional vertical copy (e.g. [OperatingQaCopy.marketing]); defaults to DST/TRD wording. */
    copyFor: ((OperatingQaState) -> OperatingQaCopy)? = null,
    fieldErrors: Map<String, String> = emptyMap(),
    /** Optional retry button for network failures. */
    onRetry: (() -> Unit)? = null,
) {
    val copy = copyFor?.invoke(state) ?: OperatingQaStates.copy(state)
    val blocker = remember { MutableInteractionSource() }
    Box(
        modifier
            .fillMaxSize()
            .background(Color.Black.copy(alpha = 0.6f))
            .clickable(interactionSource = blocker, indication = null) {},
        contentAlignment = Alignment.Center,
    ) {
        val cardShape = RoundedCornerShape(24.dp)
        Column(
            Modifier
                .padding(horizontal = 20.dp)
                .widthIn(max = 362.dp)
                .fillMaxWidth()
                .clip(cardShape)
                .background(QaCard)
                .border(1.dp, Color.White.copy(alpha = 0.10f), cardShape)
                .padding(start = 20.dp, end = 20.dp, top = 22.dp, bottom = 20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Text(copy.title, color = Color.White, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 19.sp)
            Text(copy.body, color = QaBody, fontFamily = PlusJakartaSans, fontSize = 13.sp, lineHeight = 19.sp)
            if (state == OperatingQaState.Validation && fieldErrors.isNotEmpty()) {
                fieldErrors.forEach { (key, message) ->
                    Text(
                        "${key}: $message",
                        color = Color(0xFFFECACA),
                        fontFamily = PlusJakartaSans,
                        fontSize = 12.sp,
                    )
                }
            }
            Row(Modifier.fillMaxWidth().padding(top = 4.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                if (onRetry != null) {
                    QaCardButton(copy.primary, primary = false, modifier = Modifier.weight(1f), onClick = onPrimary)
                    QaCardButton("Try again", primary = true, modifier = Modifier.weight(1f), onClick = { onRetry(); onSecondary() })
                } else {
                    QaCardButton(copy.secondary, primary = false, modifier = Modifier.weight(1f), onClick = onSecondary)
                    QaCardButton(copy.primary, primary = true, modifier = Modifier.weight(1f), onClick = onPrimary)
                }
            }
        }
    }
}

@Composable
private fun QaCardButton(label: String, primary: Boolean, modifier: Modifier, onClick: () -> Unit) {
    val shape = RoundedCornerShape(16.dp)
    Box(
        modifier
            .height(48.dp)
            .clip(shape)
            .background(if (primary) QaPrimary else QaSecondary)
            .then(if (primary) Modifier else Modifier.border(1.dp, Color.White.copy(alpha = 0.12f), shape))
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            label,
            color = if (primary) Color.White else QaSecondaryInk,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = 15.sp,
        )
    }
}
