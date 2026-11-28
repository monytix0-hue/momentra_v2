package com.example.momentra.ui.shell.business.restaurant

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.ui.shell.business.mto.MtoToastAction
import com.example.momentra.ui.shell.business.mto.MtoToastKind
import com.example.momentra.ui.shell.business.mto.MtoToastSpec
import com.example.momentra.ui.shell.business.shared.OperatingToastHost
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.RestaurantEmber

/**
 * RST-QA-STATE · Spice Route — 5 center overlays + Saved top toast (`71:18690`…`71:19358`, `81:16793`).
 */
enum class RestaurantQaOverlay {
    Saving,
    Discard,
    Validation,
    Permission,
    Loading,
}

data class RestaurantQaCopy(
    val title: String,
    val body: String,
    val primary: String,
    val secondary: String? = null,
)

object RestaurantQaCatalog {
    fun copy(kind: RestaurantQaOverlay): RestaurantQaCopy = when (kind) {
        RestaurantQaOverlay.Saving -> RestaurantQaCopy(
            title = "Saving…",
            body = "Posting once · wait for the Moment to confirm",
            primary = "Wait",
            secondary = "Back to hub",
        )
        RestaurantQaOverlay.Discard -> RestaurantQaCopy(
            title = "Discard this entry?",
            body = "Unsaved draft will be lost · nothing was posted",
            primary = "Keep editing",
            secondary = "Discard",
        )
        RestaurantQaOverlay.Validation -> RestaurantQaCopy(
            title = "Can't save yet",
            body = "Add the required fields, then try again.",
            primary = "Close",
            secondary = "Back to hub",
        )
        RestaurantQaOverlay.Permission -> RestaurantQaCopy(
            title = "Permission denied",
            body = "Your role cannot post on this Moment · ask an owner",
            primary = "Close",
            secondary = "Back to hub",
        )
        RestaurantQaOverlay.Loading -> RestaurantQaCopy(
            title = "Loading…",
            body = "Still working · stay on this Moment",
            primary = "Wait",
            secondary = "Back to hub",
        )
    }

    /** Saved toast → hub (`71:19007`) — hosted on [OperatingToastHost]. */
    fun savedToast(): MtoToastSpec = MtoToastSpec(
        kind = MtoToastKind.Saved,
        title = "Saved · posted once",
        body = "Pulse · Moments · Life · Memory updated",
        actionLabel = "View",
        accent = Color(0xFF10B981),
        action = MtoToastAction.OpenPulse,
    )

    fun showSaved() {
        OperatingToastHost.show(savedToast())
    }

    fun isForbidden(message: String?): Boolean {
        val m = message?.lowercase().orEmpty()
        return m.contains("403") || m.contains("forbidden") || m.contains("permission") ||
            m.contains("not allowed") || m.contains("unauthorized")
    }
}

@Composable
fun RestaurantCaptureQaOverlay(
    kind: RestaurantQaOverlay,
    onPrimary: () -> Unit,
    onSecondary: (() -> Unit)? = null,
    modifier: Modifier = Modifier,
) {
    val copy = RestaurantQaCatalog.copy(kind)
    Box(
        modifier
            .fillMaxSize()
            .background(Color.Black.copy(alpha = 0.55f))
            .clickable(enabled = false) {},
        contentAlignment = Alignment.Center,
    ) {
        Column(
            Modifier
                .fillMaxWidth(0.86f)
                .clip(RoundedCornerShape(20.dp))
                .background(RestaurantEmber.sheet)
                .border(1.dp, RestaurantEmber.sheetBorder, RoundedCornerShape(20.dp))
                .padding(horizontal = 18.dp, vertical = 20.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            if (kind == RestaurantQaOverlay.Saving || kind == RestaurantQaOverlay.Loading) {
                CircularProgressIndicator(
                    color = RestaurantEmber.ember,
                    strokeWidth = 2.dp,
                    modifier = Modifier.padding(bottom = 4.dp),
                )
            }
            Text(
                copy.title,
                color = RestaurantEmber.textPrimary,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Bold,
                fontSize = 17.sp,
                textAlign = TextAlign.Center,
            )
            Text(
                copy.body,
                color = RestaurantEmber.textBody,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
                textAlign = TextAlign.Center,
            )
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                copy.secondary?.let { label ->
                    QaButton(
                        label = label,
                        filled = false,
                        modifier = Modifier.weight(1f),
                        onClick = { onSecondary?.invoke() },
                    )
                }
                QaButton(
                    label = copy.primary,
                    filled = true,
                    modifier = Modifier.weight(1f),
                    onClick = onPrimary,
                )
            }
        }
    }
}

@Composable
private fun QaButton(
    label: String,
    filled: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Box(
        modifier
            .clip(RoundedCornerShape(12.dp))
            .background(if (filled) RestaurantEmber.ember else RestaurantEmber.chip)
            .border(
                1.dp,
                if (filled) RestaurantEmber.ember else Color.White.copy(alpha = 0.08f),
                RoundedCornerShape(12.dp),
            )
            .clickable(onClick = onClick)
            .padding(vertical = 12.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            label,
            color = if (filled) RestaurantEmber.inkOnEmber else RestaurantEmber.textPrimary,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.SemiBold,
            fontSize = 13.sp,
        )
    }
}
