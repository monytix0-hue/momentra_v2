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
import com.example.momentra.ui.personal.PersonalCatalogEntry
import com.example.momentra.ui.personal.PersonalHost
import com.example.momentra.ui.personal.PersonalScreenCatalog
import com.example.momentra.ui.shell.ShellDestination
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans

/** DEBUG-only Personal gallery. Production RootShell must not show this host. */
@Composable
fun Nxt03PersonalReferenceHost(
    onClose: () -> Unit,
    modifier: Modifier = Modifier,
) {
    var selected by rememberSaveable { mutableStateOf<String?>(null) }
    val entry = selected?.let { PersonalScreenCatalog.byId(it) }
    Column(
        modifier
            .fillMaxSize()
            .background(MomentraTokens.Canvas)
            .safeDrawingPadding(),
    ) {
        TextButton(onClick = { if (selected != null) selected = null else onClose() }) {
            Text(if (selected != null) "Back to Personal gallery" else "Close gallery", color = MomentraTokens.Muted)
        }
        Text(
            "PREVIEW_FIXTURE · NXT-03 Personal gallery · DEBUG only",
            color = MomentraTokens.Personal,
            fontFamily = PlusJakartaSans,
            fontSize = 12.sp,
            modifier = Modifier.padding(horizontal = 16.dp),
        )
        if (entry == null) {
            LazyColumn(Modifier.fillMaxSize().padding(16.dp)) {
                items(PersonalScreenCatalog.entries, key = { it.id }) { item ->
                    GalleryRow(item) { selected = item.id }
                }
            }
        } else {
            val dest = when {
                entry.id.contains("Moments", true) || entry.id == "PG-02" -> ShellDestination.Moments
                entry.id.contains("Add", true) || entry.id.startsWith("QA") || entry.id == "PG-03" -> ShellDestination.Add
                entry.id.contains("Life", true) || entry.id == "PG-04" -> ShellDestination.Life
                entry.id.contains("Memory", true) || entry.id == "PG-05" -> ShellDestination.Memory
                else -> ShellDestination.Pulse
            }
            PersonalHost(
                destination = dest,
                hideBalances = false,
                previewFixture = true,
                modifier = Modifier.fillMaxSize(),
            )
        }
    }
}

@Composable
private fun GalleryRow(item: PersonalCatalogEntry, onClick: () -> Unit) {
    Column(
        Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(vertical = 10.dp),
    ) {
        Text(item.title, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold)
        Text("${item.id} · ${item.kind}", color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    }
}
