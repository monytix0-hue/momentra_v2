package com.example.momentra.ui.global

import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color

/** V1.1 Orange Global tokens from Momentra_Global_App_States_V1_1_Orange.html. */
object GlobalV11Tokens {
    val Canvas = Color(0xFF070E19)
    val PhoneBg = Color(0xFF0B1525)
    val Panel = Color(0xFF111E30)
    val Card = Color(0xFF17283C)
    val Line = Color(0xFF293E53)
    val Text = Color(0xFFF0F5FC)
    val Muted = Color(0xFFA7BBCF)
    val Gold = Color(0xFFF5A623)
    val Light = Color(0xFFFFD59A)
    val Orange = Color(0xFFED801E)
    val Ink = Color(0xFF291B0D)
    val Personal = Color(0xFF76D9FA)
    val Group = Color(0xFFBCA8FA)
    val Business = Color(0xFF00DCA0)
    val MintSoft = Color(0xFF8DE6C0)
    val FieldBg = Color(0xFF102033)
    val FieldBorder = Color(0xFF3B5369)
    val RowList = Color(0xFF142438)
    val RowBorder = Color(0xFF2D445B)
    val IconShell = Color(0xFF472F22)
    val IconShellInk = Color(0xFFFFD49A)
    val NavBar = Color(0xFF101B2B)
    val Sheet = Color(0xFF101E2E)
    val Overlay = Color(0xB003090E)
    val Error = Color(0xFFFFB0B5)
    val Danger = Color(0xFF6E2939)
    val DangerInk = Color(0xFFFFE6EA)
    val SecondaryBtn = Color(0xFF17283B)
    val SecondaryBorder = Color(0xFF40546C)
    val SettingLabel = Color(0xFFE8AB70)
    val ChoiceSelected = Color(0xFF3B2C24)
    val ChoiceBorder = Color(0xFFE79539)
    val GalleryBtn = Color(0xFF39291F)
    val GalleryBorder = Color(0xFF82542C)

    val HeroBrush = Brush.linearGradient(
        listOf(Color(0xFFFFE1B3), Color(0xFFFFCA82), Color(0xFFF6A84A)),
    )
    val HeroDarkBrush = Brush.linearGradient(
        listOf(Color(0xFF34291F), Color(0xFF232733)),
    )
    val AuthIllustrationBrush = Brush.linearGradient(
        listOf(Color(0xFF4A3524), Color(0xFF30292C), Color(0xFF233040)),
    )
    val UserCardBrush = Brush.linearGradient(
        listOf(Color(0xFF423023), Color(0xFF26303E)),
    )
    val ArtStageBrush = Brush.radialGradient(
        listOf(Color(0xFF493826), Color(0xFF2B2929), Color(0xFF172539)),
    )
}

data class GlobalV11ToastSpec(
    val id: String,
    val label: String,
    val title: String,
    val copy: String,
    val icon: String,
    val action: String?,
    val durationMs: Int,
)

val GlobalV11ToastTypes = listOf(
    GlobalV11ToastSpec("success", "Success", "Saved successfully", "Your expense was recorded in this demo.", "check", null, 3500),
    GlobalV11ToastSpec("info", "Information", "Invitation copied", "Share the demo link with your group.", "info", null, 3500),
    GlobalV11ToastSpec("warning", "Warning", "Budget almost used", "Review the budget before adding another expense.", "alert", "View budget", 6000),
    GlobalV11ToastSpec("error", "Error", "Couldn’t save changes", "Your draft is still available.", "alert", "Retry", 0),
    GlobalV11ToastSpec("undo", "Undo / reversible", "Task marked complete", "You can undo this change.", "check", "Undo", 6500),
    GlobalV11ToastSpec("deleted", "Destructive result", "Draft discarded", "The local draft was removed.", "trash", null, 4000),
    GlobalV11ToastSpec("offline", "Offline", "No connection", "We’ll keep safe changes locally.", "wifi", "View queue", 0),
    GlobalV11ToastSpec("queued", "Queued", "Change queued", "Not posted until synchronization succeeds.", "clock", "View queue", 0),
    GlobalV11ToastSpec("sync", "Syncing", "Syncing changes…", "Please keep this screen open.", "refresh", null, 0),
    GlobalV11ToastSpec("syncSuccess", "Sync complete", "You’re up to date", "Demo queue is empty.", "check", null, 3500),
    GlobalV11ToastSpec("permission", "Permission", "Access unavailable", "You can still use manual entry.", "secure", "Settings", 0),
    GlobalV11ToastSpec("validation", "Validation", "Check the required fields", "Fix the highlighted inputs.", "alert", "Edit", 0),
    GlobalV11ToastSpec("duplicate", "Duplicate prevented", "Already recorded", "Review the existing record instead.", "copy", "View", 6000),
    GlobalV11ToastSpec("partial", "Partial success", "Some items saved", "2 saved, 1 needs review in this example.", "alert", "Review", 0),
    GlobalV11ToastSpec("announcement", "New announcement", "Workshop schedule updated", "Check your Offsite agenda.", "bell", "View update", 6000),
    GlobalV11ToastSpec("reminder", "Reminder", "Rent due tomorrow", "Review your household bills.", "clock", "View bill", 6000),
    GlobalV11ToastSpec("upload", "Upload complete", "Attachment ready", "File metadata saved in this preview.", "check", "View", 4500),
    GlobalV11ToastSpec("access", "Access changed", "Your role was updated", "Review your permissions before editing.", "secure", "Details", 0),
    GlobalV11ToastSpec("payment", "Manual money record", "Contribution recorded", "No money was transferred by Momentra.", "money", "View record", 5000),
    GlobalV11ToastSpec("session", "Session expired", "Sign in to continue", "Your protected workspace is locked.", "secure", "Sign in", 0),
)
