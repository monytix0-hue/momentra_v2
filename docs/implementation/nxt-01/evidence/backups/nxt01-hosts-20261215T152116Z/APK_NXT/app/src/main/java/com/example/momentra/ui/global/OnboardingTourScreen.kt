package com.example.momentra.ui.global

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.preferences.OnboardingPreferences
import com.example.momentra.ui.designsystem.MomentraCatalogueIcon
import com.example.momentra.ui.designsystem.MomentraIllustration
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans
import kotlinx.coroutines.launch

@OptIn(androidx.compose.foundation.ExperimentalFoundationApi::class)
@Composable
fun OnboardingTourScreen(
    onFinished: () -> Unit,
    onSignIn: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val prefs = rememberOnboardingPrefs(context)
    val pages = TourCopy.pages
    val start = prefs.resumePage.coerceIn(0, pages.lastIndex)
    val pagerState = rememberPagerState(initialPage = start, pageCount = { pages.size })
    val scope = rememberCoroutineScope()

    LaunchedEffect(pagerState.currentPage) {
        prefs.resumePage = pagerState.currentPage
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(MomentraTokens.CanvasColor)
            .safeDrawingPadding()
            .padding(horizontal = 20.dp, vertical = 12.dp),
    ) {
        Row(
            Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                "Discover Momentra · ${pagerState.currentPage + 1} of ${pages.size}",
                color = MomentraTokens.Muted,
                fontFamily = PlusJakartaSans,
                fontSize = 12.sp,
            )
            TextButton(onClick = {
                prefs.markSkipped()
                onFinished()
            }) {
                Text("Skip", color = MomentraTokens.GlobalPrimary, fontFamily = PlusJakartaSans)
            }
        }
        Row(
            Modifier
                .fillMaxWidth()
                .padding(vertical = 10.dp)
                .semantics { contentDescription = "Tour progress" },
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            pages.indices.forEach { i ->
                val page = pages[i]
                Box(
                    Modifier
                        .weight(1f)
                        .height(4.dp)
                        .clip(CircleShape)
                        .background(if (i <= pagerState.currentPage) page.accent else MomentraTokens.Card)
                        .clickable {
                            scope.launch { pagerState.animateScrollToPage(i) }
                        },
                )
            }
        }

        HorizontalPager(
            state = pagerState,
            modifier = Modifier.weight(1f),
        ) { pageIndex ->
            val page = pages[pageIndex]
            Column(
                Modifier
                    .fillMaxSize()
                    .verticalScroll(rememberScrollState()),
            ) {
                Text(page.label, color = page.accent, fontFamily = PlusJakartaSans, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                Spacer(Modifier.height(8.dp))
                Text(page.title, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 26.sp)
                Spacer(Modifier.height(8.dp))
                Text(page.description, color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 14.sp, lineHeight = 20.sp)
                Spacer(Modifier.height(16.dp))
                MomentraIllustration(
                    id = page.illustrationId,
                    contentDescription = page.title,
                    modifier = Modifier.fillMaxWidth().height(140.dp),
                )
                Spacer(Modifier.height(8.dp))
                Text(page.educationalNote, color = page.accent, fontFamily = PlusJakartaSans, fontSize = 11.sp)
                Spacer(Modifier.height(16.dp))
                page.features.forEach { feature ->
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .padding(vertical = 8.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalAlignment = Alignment.Top,
                    ) {
                        MomentraCatalogueIcon(id = feature.iconId, contentDescription = null, tint = page.accent, size = 22.dp)
                        Column {
                            Text(feature.title, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                            Text(feature.description, color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                        }
                    }
                }
            }
        }

        val last = pagerState.currentPage == pages.lastIndex
        MomentraPrimaryButton(
            label = when {
                last -> "Create account"
                pagerState.currentPage == 0 -> "Discover Personal"
                pagerState.currentPage == 1 -> "Discover Group"
                pagerState.currentPage == 2 -> "Discover Business"
                pagerState.currentPage == 3 -> "See how it works"
                else -> "Explore Memory"
            },
        ) {
            if (last) {
                prefs.markCompleted()
                onFinished()
            } else {
                scope.launch { pagerState.animateScrollToPage(pagerState.currentPage + 1) }
            }
        }
        Spacer(Modifier.height(8.dp))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            TextButton(onClick = {
                if (pagerState.currentPage > 0) {
                    scope.launch { pagerState.animateScrollToPage(pagerState.currentPage - 1) }
                } else {
                    onFinished()
                }
            }) {
                Text("← Back", color = MomentraTokens.Muted, fontFamily = PlusJakartaSans)
            }
            if (last) {
                TextButton(onClick = {
                    prefs.markCompleted()
                    onSignIn()
                }) {
                    Text("Already have an account? Sign in", color = MomentraTokens.GlobalPrimary, fontFamily = PlusJakartaSans)
                }
            }
        }
    }
}

@Composable
private fun rememberOnboardingPrefs(context: android.content.Context): OnboardingPreferences {
    return androidx.compose.runtime.remember(context) { OnboardingPreferences(context) }
}
