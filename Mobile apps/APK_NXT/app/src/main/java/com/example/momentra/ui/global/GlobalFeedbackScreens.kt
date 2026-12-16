package com.example.momentra.ui.global

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.ui.designsystem.DesignSystemTheme
import com.example.momentra.ui.designsystem.DesignSystemThemeId
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.designsystem.MomentraToast
import com.example.momentra.ui.designsystem.ToastKind
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans
// border() used via androidx.compose.foundation.border import above

private data class ToastSpec(val id: String, val title: String, val heading: String, val body: String, val kind: ToastKind)

private val toastSpecs = listOf(
    ToastSpec("success", "Success", "Saved successfully", "Your expense was recorded.", ToastKind.Success),
    ToastSpec("info", "Information", "Invitation copied", "Share the link with your group.", ToastKind.Information),
    ToastSpec("warning", "Warning", "Budget almost used", "Review the budget before adding another expense.", ToastKind.Warning),
    ToastSpec("error", "Error", "Couldn’t save changes", "Your draft is still available.", ToastKind.Error),
    ToastSpec("undo", "Undo / reversible", "Task marked complete", "You can undo this change.", ToastKind.Pending),
)

@Composable
fun GlobalToastsScreen(onBack: () -> Unit, modifier: Modifier = Modifier) {
    DesignSystemTheme(DesignSystemThemeId.GLOBAL) {
        Column(
            modifier = modifier
                .fillMaxSize()
                .background(MomentraTokens.Canvas)
                .safeDrawingPadding()
                .verticalScroll(rememberScrollState())
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Text("Toast & snackbar states", color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 22.sp)
            Text("Global App States V1.4 · toastTypes", color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 13.sp)
            toastSpecs.forEach { spec ->
                Text(spec.title, color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                MomentraToast(kind = spec.kind, message = "${spec.heading} — ${spec.body}")
            }
            MomentraSecondaryButton(label = "Back", onClick = onBack)
        }
    }
}

@Composable
fun GlobalBannersScreen(onBack: () -> Unit, modifier: Modifier = Modifier) {
    val banners = listOf(
        "Offline — cached data may be stale." to MomentraTokens.Signal.Warning,
        "Update available — install when convenient." to MomentraTokens.GlobalPrimary,
        "Sync conflict — review versions before continuing." to MomentraTokens.Signal.Error,
    )
    DesignSystemTheme(DesignSystemThemeId.GLOBAL) {
        Column(
            modifier = modifier
                .fillMaxSize()
                .background(MomentraTokens.Canvas)
                .safeDrawingPadding()
                .verticalScroll(rememberScrollState())
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Text("Banners & inline alerts", color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 22.sp)
            banners.forEach { (text, accent) ->
                Text(
                    text,
                    color = MomentraTokens.Text,
                    fontFamily = PlusJakartaSans,
                    fontSize = 14.sp,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(MomentraTokens.Card)
                        .border(1.dp, accent, RoundedCornerShape(14.dp))
                        .padding(14.dp),
                )
            }
            MomentraSecondaryButton(label = "Back", onClick = onBack)
        }
    }
}

@Composable
fun GlobalDialogConfirmScreen(
    onConfirm: () -> Unit,
    onCancel: () -> Unit,
    modifier: Modifier = Modifier,
) {
    DesignSystemTheme(DesignSystemThemeId.GLOBAL) {
        Column(
            modifier = modifier
                .fillMaxSize()
                .background(MomentraTokens.Canvas)
                .safeDrawingPadding()
                .padding(24.dp),
            verticalArrangement = Arrangement.Center,
        ) {
            Text("Sign out of Momentra?", color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 24.sp)
            Spacer(Modifier.height(10.dp))
            Text(
                "Clear the authenticated session. Safe preferences on this device are preserved. " +
                    "Destructive financial deletions use their own confirmation workflow.",
                color = MomentraTokens.Muted,
                fontFamily = PlusJakartaSans,
                fontSize = 14.sp,
            )
            Spacer(Modifier.height(24.dp))
            MomentraPrimaryButton(label = "Sign out", onClick = onConfirm)
            Spacer(Modifier.height(10.dp))
            MomentraSecondaryButton(label = "Cancel", onClick = onCancel)
        }
    }
}
