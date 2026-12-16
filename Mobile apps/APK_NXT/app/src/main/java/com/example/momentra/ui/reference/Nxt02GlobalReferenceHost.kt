package com.example.momentra.ui.reference

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.global.GlobalScreenCatalog
import com.example.momentra.ui.global.GlobalV11Host
import com.example.momentra.ui.global.GlobalV11Tokens
import com.example.momentra.ui.theme.PlusJakartaSans

/** DEBUG-only gallery of all Global V1.1 catalogue screens for visual verification. */
@Composable
fun Nxt02GlobalReferenceHost(
    onClose: () -> Unit,
    modifier: Modifier = Modifier,
) {
    var selected by rememberSaveable { mutableStateOf<String?>(null) }
    if (selected == null) {
        Column(
            modifier = modifier
                .fillMaxSize()
                .background(GlobalV11Tokens.Canvas)
                .safeDrawingPadding()
                .padding(16.dp),
        ) {
            Text(
                "Global V1.1 references",
                color = GlobalV11Tokens.Text,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Bold,
                fontSize = 22.sp,
            )
            Text(
                "${GlobalScreenCatalog.screens.size} V1.1 Global screens · DEBUG · PREVIEW_FIXTURE",
                color = GlobalV11Tokens.Muted,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
                modifier = Modifier.padding(bottom = 12.dp),
            )
            LazyColumn(modifier = Modifier.weight(1f)) {
                items(GlobalScreenCatalog.screens, key = { it.screenId }) { entry ->
                    Column(
                        Modifier
                            .fillMaxWidth()
                            .clickable { selected = entry.screenId }
                            .padding(vertical = 10.dp),
                    ) {
                        Text(entry.title, color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold)
                        Text(
                            "${entry.category} · ${entry.screenId}",
                            color = GlobalV11Tokens.Muted,
                            fontFamily = PlusJakartaSans,
                            fontSize = 12.sp,
                        )
                    }
                }
            }
            MomentraSecondaryButton(label = "Close", onClick = onClose)
        }
    } else {
        Column(
            modifier
                .fillMaxSize()
                .background(GlobalV11Tokens.Canvas),
        ) {
            TextButton(
                onClick = { selected = null },
                modifier = Modifier.safeDrawingPadding(),
            ) {
                Text("← Gallery", color = GlobalV11Tokens.Gold, fontFamily = PlusJakartaSans)
            }
            GlobalV11Host(
                initialId = selected!!,
                preview = true,
                onClose = { selected = null },
                modifier = Modifier.weight(1f),
            )
        }
    }
}
