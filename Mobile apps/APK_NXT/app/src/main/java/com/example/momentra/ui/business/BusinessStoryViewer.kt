package com.example.momentra.ui.business

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.ui.theme.PlusJakartaSans
import kotlinx.coroutines.launch

/**
 * Full-screen native Business Story reader. No autoplay, audio, or web content.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BusinessStoryViewer(
    document: BusinessStoryDocument,
    banner: String?,
    onClose: () -> Unit,
    onSave: () -> Unit,
    onShare: () -> Unit,
    onReturnToMemory: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val pages = document.pages
    val pagerState = rememberPagerState(pageCount = { pages.size.coerceAtLeast(1) })
    val scope = rememberCoroutineScope()
    var visited by remember(document.generatedAtIso, document.momentId) { mutableStateOf(setOf(0)) }
    var showSources by remember { mutableStateOf(false) }
    LaunchedEffect(pagerState.currentPage) {
        visited = visited + pagerState.currentPage
    }
    val pageNumber = if (pages.isEmpty()) 0 else pagerState.currentPage + 1

    Box(
        modifier
            .fillMaxSize()
            .background(BusinessStoryTokens.StoryCanvas)
            .windowInsetsPadding(WindowInsets.safeDrawing),
    ) {
        Column(Modifier.fillMaxSize().padding(horizontal = 16.dp, vertical = 8.dp)) {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    "Close",
                    color = BusinessStoryTokens.StoryMuted,
                    fontFamily = PlusJakartaSans,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 14.sp,
                    modifier = Modifier.clickable(onClick = onClose).padding(vertical = 8.dp),
                )
                Text(
                    if (document.persistedStoryId.isNullOrBlank()) "Live preview" else "Saved historical",
                    color = if (document.persistedStoryId.isNullOrBlank()) BusinessStoryTokens.StoryMint else BusinessStoryTokens.StoryAccent,
                    fontFamily = PlusJakartaSans,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                )
            }
            Row(
                Modifier.fillMaxWidth().padding(vertical = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                pages.forEachIndexed { index, _ ->
                    Box(
                        Modifier
                            .weight(1f)
                            .height(3.dp)
                            .clip(RoundedCornerShape(99.dp))
                            .background(
                                if (index in visited) BusinessStoryTokens.StoryAccent
                                else BusinessStoryTokens.StoryMuted.copy(alpha = 0.28f),
                            ),
                    )
                }
            }
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                StoryTextButton("Prev", enabled = pagerState.currentPage > 0) {
                    scope.launch { pagerState.animateScrollToPage(pagerState.currentPage - 1) }
                }
                Text(
                    "$pageNumber / ${pages.size}",
                    color = BusinessStoryTokens.StoryAccent,
                    fontFamily = PlusJakartaSans,
                    fontWeight = FontWeight.Bold,
                    fontSize = 13.sp,
                )
                StoryTextButton("Next", enabled = pagerState.currentPage < pages.lastIndex) {
                    scope.launch { pagerState.animateScrollToPage(pagerState.currentPage + 1) }
                }
            }
            HorizontalPager(
                state = pagerState,
                modifier = Modifier.weight(1f).fillMaxWidth(),
            ) { index ->
                val page = pages.getOrNull(index) ?: return@HorizontalPager
                StoryPageBody(page)
            }
            if (!banner.isNullOrBlank()) {
                Text(
                    banner,
                    color = BusinessStoryTokens.StoryAccent,
                    fontFamily = PlusJakartaSans,
                    fontSize = 12.sp,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(BusinessStoryTokens.StorySurface)
                        .padding(10.dp),
                )
                Spacer(Modifier.height(8.dp))
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                StoryAction("Save", Modifier.weight(1f), onSave)
                StoryAction("Share", Modifier.weight(1f), onShare)
            }
            Spacer(Modifier.height(8.dp))
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                StoryAction("View sources", Modifier.weight(1f)) { showSources = true }
                StoryAction("Return to Memory", Modifier.weight(1f), onReturnToMemory)
            }
        }
    }

    if (showSources) {
        ModalBottomSheet(
            onDismissRequest = { showSources = false },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
            containerColor = BusinessStoryTokens.StorySurface,
        ) {
            Column(
                Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp, vertical = 8.dp)
                    .padding(bottom = 28.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Text(
                    "Sources",
                    color = BusinessStoryTokens.StoryAccent,
                    fontFamily = PlusJakartaSans,
                    fontWeight = FontWeight.Bold,
                    fontSize = 20.sp,
                )
                Text(
                    "Field references for this live preview. Internal ids are not listed.",
                    color = BusinessStoryTokens.StoryMuted,
                    fontFamily = PlusJakartaSans,
                    fontSize = 12.sp,
                )
                pages.forEach { page ->
                    Text(
                        "${page.index}. ${page.title}",
                        color = Color.White,
                        fontFamily = PlusJakartaSans,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 14.sp,
                    )
                    (listOfNotNull(page.heroMetric) + page.cards).forEach { metric ->
                        Text(
                            "${metric.label} · ${metric.coverage.name} · ${metric.sourceRef ?: "No source reference"}",
                            color = BusinessStoryTokens.StoryMuted,
                            fontFamily = PlusJakartaSans,
                            fontSize = 12.sp,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun StoryPageBody(page: StoryPageModel) {
    Column(
        Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(
            page.eyebrow.uppercase(),
            color = BusinessStoryTokens.StoryMuted,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.SemiBold,
            fontSize = 11.sp,
            letterSpacing = 0.8.sp,
        )
        Text(
            page.title,
            color = Color.White,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = 28.sp,
            lineHeight = 32.sp,
        )
        page.heroMetric?.let { hero ->
            Column(
                Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(18.dp))
                    .background(BusinessStoryTokens.StorySurface)
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Text(hero.label, color = BusinessStoryTokens.StoryMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                Text(
                    hero.value,
                    color = BusinessStoryTokens.StoryAccent,
                    fontFamily = PlusJakartaSans,
                    fontWeight = FontWeight.Bold,
                    fontSize = 36.sp,
                )
                if (!hero.unit.isNullOrBlank()) {
                    Text(hero.unit, color = BusinessStoryTokens.StoryMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                }
                Text(hero.coverage.name, color = BusinessStoryTokens.StoryMint, fontFamily = PlusJakartaSans, fontSize = 11.sp)
            }
        }
        if (page.cards.isNotEmpty()) {
            page.cards.chunked(2).forEach { row ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    row.forEach { metric ->
                        StoryMetricCard(metric, Modifier.weight(1f))
                    }
                    if (row.size == 1) Spacer(Modifier.weight(1f))
                }
            }
        }
        Column(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(18.dp))
                .background(BusinessStoryTokens.StorySurface)
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Text(
                page.narrativeKind.name,
                color = BusinessStoryTokens.StoryAccent,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.SemiBold,
                fontSize = 11.sp,
            )
            Text(
                page.narrative,
                color = Color.White,
                fontFamily = PlusJakartaSans,
                fontSize = 15.sp,
                lineHeight = 22.sp,
            )
        }
        if (page.timeline.isNotEmpty()) {
            Text("Timeline", color = Color.White, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 16.sp)
            page.timeline.forEach { item ->
                Text("• $item", color = BusinessStoryTokens.StoryMuted, fontFamily = PlusJakartaSans, fontSize = 13.sp)
            }
        }
        if (page.milestones.isNotEmpty()) {
            Text("Milestones", color = Color.White, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 16.sp)
            page.milestones.forEach { item ->
                Text("• $item", color = BusinessStoryTokens.StoryMuted, fontFamily = PlusJakartaSans, fontSize = 13.sp)
            }
        }
        Spacer(Modifier.height(12.dp))
    }
}

@Composable
private fun StoryMetricCard(metric: StoryMetric, modifier: Modifier = Modifier) {
    Column(
        modifier
            .clip(RoundedCornerShape(16.dp))
            .background(BusinessStoryTokens.StorySurface)
            .border(1.dp, BusinessStoryTokens.StoryMuted.copy(alpha = 0.2f), RoundedCornerShape(16.dp))
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Text(metric.label, color = BusinessStoryTokens.StoryMuted, fontFamily = PlusJakartaSans, fontSize = 11.sp)
        Text(metric.value, color = Color.White, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 16.sp)
        Text(metric.coverage.name, color = BusinessStoryTokens.StoryMint, fontFamily = PlusJakartaSans, fontSize = 10.sp)
    }
}

@Composable
private fun StoryTextButton(label: String, enabled: Boolean, onClick: () -> Unit) {
    Text(
        label,
        color = if (enabled) BusinessStoryTokens.StoryAccent else BusinessStoryTokens.StoryMuted.copy(alpha = 0.4f),
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.SemiBold,
        fontSize = 14.sp,
        modifier = Modifier
            .clickable(enabled = enabled, onClick = onClick)
            .padding(vertical = 8.dp, horizontal = 4.dp),
    )
}

@Composable
private fun StoryAction(label: String, modifier: Modifier = Modifier, onClick: () -> Unit) {
    Text(
        label,
        color = BusinessStoryTokens.StoryCanvas,
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.Bold,
        fontSize = 13.sp,
        textAlign = androidx.compose.ui.text.style.TextAlign.Center,
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(BusinessStoryTokens.StoryAccent)
            .clickable(onClick = onClick)
            .padding(vertical = 12.dp),
    )
}
