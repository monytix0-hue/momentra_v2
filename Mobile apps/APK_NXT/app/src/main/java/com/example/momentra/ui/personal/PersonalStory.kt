package com.example.momentra.ui.personal

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.detectVerticalDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans
import kotlinx.coroutines.delay

data class PersonalStoryChapter(val title: String, val body: String, val metric: String = "")

enum class StoryOverlay { None, Details, Save, Saved, Share, Manage }

@Composable
fun PersonalStoryPlayer(
    chapters: List<PersonalStoryChapter>,
    index: Int,
    saved: Boolean,
    overlay: StoryOverlay,
    includeMetric: Boolean,
    onIndex: (Int) -> Unit,
    onClose: () -> Unit,
    onOverlay: (StoryOverlay) -> Unit,
    onSave: (Boolean) -> Unit,
    onIncludeMetric: (Boolean) -> Unit,
    onManage: (String) -> Unit,
) {
    val reduce = rememberReduceMotion()
    var playing by remember { mutableStateOf(!reduce) }
    var fill by remember { mutableFloatStateOf(0f) }
    val chapter = chapters.getOrNull(index.coerceIn(0, (chapters.size - 1).coerceAtLeast(0)))
        ?: PersonalStoryChapter("No chapters yet", "Capture records for this period and theme to relive a Story.")

    LaunchedEffect(index, playing, reduce) {
        fill = if (reduce || !playing) 1f else 0f
        if (reduce || !playing) return@LaunchedEffect
        val steps = 40
        repeat(steps) {
            delay(8000L / steps)
            fill = (it + 1) / steps.toFloat()
        }
        if (index < chapters.lastIndex) onIndex(index + 1)
    }

    Box(
        Modifier
            .fillMaxSize()
            .background(Color(0xFF081426))
            .pointerInput(index, chapters.size) {
                detectHorizontalDragGestures { _, drag ->
                    if (drag < -40) onIndex((index + 1).coerceAtMost(chapters.lastIndex.coerceAtLeast(0)))
                    if (drag > 40) onIndex((index - 1).coerceAtLeast(0))
                }
            }
            .pointerInput(Unit) {
                detectVerticalDragGestures { _, drag ->
                    if (drag > 80) onClose()
                }
            }
            .pointerInput(index) {
                detectTapGestures { offset ->
                    if (offset.x < size.width / 2f) onIndex((index - 1).coerceAtLeast(0))
                    else onIndex((index + 1).coerceAtMost(chapters.lastIndex.coerceAtLeast(0)))
                }
            },
    ) {
        Column(Modifier.fillMaxSize().padding(20.dp)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                chapters.ifEmpty { listOf(chapter) }.forEachIndexed { i, _ ->
                    Box(
                        Modifier
                            .weight(1f)
                            .height(4.dp)
                            .clip(RoundedCornerShape(99.dp))
                            .background(Color(0xFF304D64)),
                    ) {
                        val w = when {
                            i < index -> 1f
                            i == index -> fill
                            else -> 0f
                        }
                        Box(
                            Modifier
                                .fillMaxWidth(w)
                                .height(4.dp)
                                .background(MomentraTokens.Personal),
                        )
                    }
                }
            }
            Spacer(Modifier.height(16.dp))
            Text("PERSONAL / MOMENTRA", color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 11.sp)
            PersonalFloatIllustration(personalSceneFor(chapter.title), chapter.title, Modifier.fillMaxWidth().height(140.dp))
            Text(chapter.title, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 28.sp)
            Spacer(Modifier.height(8.dp))
            Text(chapter.body, color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 16.sp)
            if (chapter.metric.isNotBlank()) {
                Text(chapter.metric, color = MomentraTokens.Personal, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 18.sp)
            }
            Spacer(Modifier.weight(1f))
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(if (playing && !reduce) "Pause" else "Play", color = MomentraTokens.Text, modifier = Modifier.clickable { playing = !playing }.padding(8.dp))
                Text("Details", color = MomentraTokens.Text, modifier = Modifier.clickable { onOverlay(StoryOverlay.Details) }.padding(8.dp))
                Text("Save", color = MomentraTokens.Text, modifier = Modifier.clickable { onOverlay(StoryOverlay.Save) }.padding(8.dp))
                Text("Share", color = MomentraTokens.Text, modifier = Modifier.clickable { onOverlay(StoryOverlay.Share) }.padding(8.dp))
                Text("Close", color = MomentraTokens.Muted, modifier = Modifier.clickable(onClick = onClose).padding(8.dp))
            }
        }
        when (overlay) {
            StoryOverlay.Details -> PersonalSheet("Supporting records", { onOverlay(StoryOverlay.None) }, scene = "book") {
                PersonalMuted(chapter.body)
                PersonalMuted(chapter.metric.ifBlank { "No metric on this chapter." })
            }
            StoryOverlay.Save -> PersonalSheet("Keep this Story", { onOverlay(StoryOverlay.None) }, scene = "book") {
                PersonalGhostButton("Save entire Story") { onSave(false); onOverlay(StoryOverlay.Saved) }
                Spacer(Modifier.height(8.dp))
                PersonalGhostButton("Save this chapter") { onSave(true); onOverlay(StoryOverlay.Saved) }
            }
            StoryOverlay.Saved -> PersonalSheet("Saved to Memory", { onOverlay(StoryOverlay.None) }, scene = "book") {
                PersonalMuted("This Story is kept on this device. Activities remain unchanged.")
                PersonalGhostButton("Done") { onOverlay(StoryOverlay.None) }
            }
            StoryOverlay.Share -> PersonalSheet("Share highlight", { onOverlay(StoryOverlay.None) }, scene = "sun") {
                PersonalChipRow(listOf("Include metric", "Copy text"), if (includeMetric) "Include metric" else "Copy text") {
                    onIncludeMetric(it == "Include metric")
                }
                PersonalMuted(if (includeMetric) "${chapter.title} · ${chapter.body} · ${chapter.metric}" else "${chapter.title} · ${chapter.body}")
            }
            StoryOverlay.Manage -> PersonalSheet("Saved Story", { onOverlay(StoryOverlay.None) }, scene = "book") {
                PersonalGhostButton("Rename") { onManage("rename") }
                PersonalGhostButton(if (saved) "Unpin" else "Pin") { onManage(if (saved) "unpin" else "pin") }
                PersonalGhostButton("Delete") { onManage("delete") }
            }
            StoryOverlay.None -> Unit
        }
    }
}

fun buildStoryChapters(rows: List<PersonalActivityRow>, theme: String, period: String): List<PersonalStoryChapter> {
    val filtered = rows.filter {
        theme == "All" || PersonalActivityFilters.htmlDomains35[theme].orEmpty()
            .any { t -> PersonalActivityFilters.typeOf(it).equals(t, true) }
    }
    if (filtered.isEmpty()) {
        return listOf(
            PersonalStoryChapter(
                "Your $period is still waiting.",
                "Capture a record and this Story will retell it. Empty recap uses HTML empty copy.",
            ),
        )
    }
    return filtered.take(6).map { row ->
        PersonalStoryChapter(
            title = row.title.ifBlank { PersonalActivityFilters.typeOf(row) },
            body = "${PersonalActivityFilters.typeOf(row)} · ${row.occurredAt.take(10)}",
            metric = row.amountLabel.orEmpty(),
        )
    }
}
