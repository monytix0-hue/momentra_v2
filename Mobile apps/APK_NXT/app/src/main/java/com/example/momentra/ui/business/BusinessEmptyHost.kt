package com.example.momentra.ui.business

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.BootstrapIdentity
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.global.GlobalV11Art
import com.example.momentra.ui.shell.ShellDestination
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.UnifiedObsidian
import com.example.momentra.ui.theme.ambientCard

private enum class BusinessEmptySheet {
    None,
    CreateCompany,
    CreateMoment,
    SelectMoment,
}

@Composable
fun BusinessEmptyHost(
    destination: ShellDestination,
    identity: BootstrapIdentity?,
    modifier: Modifier = Modifier,
    forcedScenario: BusinessEmptyScenario? = null,
    companyReadyId: String? = null,
    onRequestCreateCompany: (() -> Unit)? = null,
    onRequestJoinCompany: (() -> Unit)? = null,
    onRequestCreateMoment: (() -> Unit)? = null,
) {
    val bootstrapMoments = remember(identity?.businessMoments) {
        identity?.businessMoments.orEmpty().map {
            BusinessEmptyMoment(
                id = it.momentId,
                title = it.title?.takeIf { t -> t.isNotBlank() } ?: "Business Moment",
                detail = listOfNotNull(it.momentTypeCode, it.status).joinToString(" · "),
            )
        }
    }
    var localCompanyId by rememberSaveable { mutableStateOf<String?>(null) }
    var selectedMomentId by rememberSaveable { mutableStateOf<String?>(null) }
    var sheet by remember { mutableStateOf(BusinessEmptySheet.None) }
    var toast by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(companyReadyId) {
        if (!companyReadyId.isNullOrBlank()) localCompanyId = companyReadyId
    }

    val hasCompany = !localCompanyId.isNullOrBlank() ||
        !companyReadyId.isNullOrBlank() ||
        bootstrapMoments.isNotEmpty() ||
        forcedScenario == BusinessEmptyScenario.NoActiveMoment
    val scenario = forcedScenario
        ?: BusinessEmptyCatalog.resolveScenario(hasCompany, bootstrapMoments, selectedMomentId)

    when (sheet) {
        BusinessEmptySheet.CreateCompany -> {
            if (onRequestCreateCompany != null) {
                LaunchedEffect(Unit) {
                    sheet = BusinessEmptySheet.None
                    onRequestCreateCompany()
                }
            } else {
                BusinessCreateCompanySheet(
                    onClose = { sheet = BusinessEmptySheet.None },
                    onFailClosed = { toast = it },
                )
            }
        }
        BusinessEmptySheet.CreateMoment -> {
            if (onRequestCreateMoment != null) {
                LaunchedEffect(Unit) {
                    sheet = BusinessEmptySheet.None
                    onRequestCreateMoment()
                }
            } else {
                BusinessCreateMomentSheet(
                    onClose = { sheet = BusinessEmptySheet.None },
                    onFailClosed = { toast = it },
                )
            }
        }
        BusinessEmptySheet.SelectMoment -> BusinessSelectMomentSheet(
            moments = bootstrapMoments,
            onSelect = {
                selectedMomentId = it
                sheet = BusinessEmptySheet.None
            },
            onCreate = {
                if (onRequestCreateMoment != null) onRequestCreateMoment()
                else sheet = BusinessEmptySheet.CreateMoment
            },
            onClose = { sheet = BusinessEmptySheet.None },
        )
        BusinessEmptySheet.None -> Unit
    }

    if (scenario == null) {
        BusinessActivePlaceholder(
            momentTitle = bootstrapMoments.firstOrNull { it.id == selectedMomentId }?.title,
            companyId = localCompanyId ?: companyReadyId,
            modifier = modifier,
        )
        return
    }

    val copy = BusinessEmptyCatalog.copyFor(destination, scenario)

    Column(
        modifier = modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 12.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        BusinessMuted(copy.eyebrow)
        Text(
            copy.pageTitle,
            color = MomentraTokens.Text,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = 28.sp,
        )

        if (!localCompanyId.isNullOrBlank() || !companyReadyId.isNullOrBlank()) {
            Text(
                "COMPANY READY",
                color = MomentraTokens.Business,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.SemiBold,
                fontSize = 11.sp,
                modifier = Modifier
                    .clip(RoundedCornerShape(99.dp))
                    .background(MomentraTokens.Business.copy(alpha = 0.16f))
                    .padding(horizontal = 10.dp, vertical = 5.dp),
            )
        }

        BusinessHeroCard(copy)

        when (scenario) {
            BusinessEmptyScenario.NoCompany -> {
                if (destination == ShellDestination.Pulse) {
                    BusinessPulseTiles()
                } else if (destination == ShellDestination.Add) {
                    BusinessLockedAdds()
                }
                MomentraPrimaryButton(
                    label = copy.primaryCta,
                    onClick = {
                        if (onRequestCreateCompany != null) onRequestCreateCompany()
                        else sheet = BusinessEmptySheet.CreateCompany
                    },
                )
                if (onRequestJoinCompany != null) {
                    MomentraSecondaryButton(
                        label = "Join with invite code",
                        onClick = onRequestJoinCompany,
                    )
                }
            }
            BusinessEmptyScenario.NoActiveMoment -> {
                if (destination == ShellDestination.Pulse || destination == ShellDestination.Moments) {
                    BusinessKindChooser(onPick = {
                        if (onRequestCreateMoment != null) onRequestCreateMoment()
                        else sheet = BusinessEmptySheet.CreateMoment
                    })
                } else if (destination == ShellDestination.Add) {
                    BusinessLockedAdds()
                }
                MomentraPrimaryButton(
                    label = copy.primaryCta,
                    onClick = {
                        if (onRequestCreateMoment != null) onRequestCreateMoment()
                        else sheet = BusinessEmptySheet.CreateMoment
                    },
                )
            }
            BusinessEmptyScenario.MomentsUnselected -> {
                MomentraPrimaryButton(
                    label = copy.primaryCta,
                    onClick = { sheet = BusinessEmptySheet.SelectMoment },
                )
                Spacer(Modifier.height(0.dp))
                MomentraSecondaryButton(
                    label = "Create another Moment",
                    onClick = {
                        if (onRequestCreateMoment != null) onRequestCreateMoment()
                        else sheet = BusinessEmptySheet.CreateMoment
                    },
                )
            }
        }

        toast?.let { note ->
            Text(
                note,
                color = MomentraTokens.Muted,
                fontFamily = PlusJakartaSans,
                fontSize = 12.sp,
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(UnifiedObsidian.Control)
                    .padding(12.dp),
            )
        }

        if (identity?.businessRuntimeActive != true) {
            Text(
                "Business runtime is inactive. Writes stay fail-closed — empty UI only.",
                color = MomentraTokens.Muted,
                fontFamily = PlusJakartaSans,
                fontSize = 11.sp,
            )
        }
    }
}

@Composable
private fun BusinessHeroCard(copy: BusinessEmptyTabCopy) {
    Column(
        Modifier
            .fillMaxWidth()
            .ambientCard(AppContextBusinessAppearance)
            .padding(16.dp),
    ) {
        GlobalV11Art(
            BusinessEmptyCatalog.artKind(copy.art),
            Modifier.fillMaxWidth().height(96.dp),
            96.dp,
        )
        Spacer(Modifier.height(10.dp))
        Text(
            copy.headline,
            color = MomentraTokens.Text,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = 22.sp,
        )
        Spacer(Modifier.height(6.dp))
        Text(
            copy.body,
            color = MomentraTokens.Muted,
            fontFamily = PlusJakartaSans,
            fontSize = 14.sp,
        )
    }
}

private val AppContextBusinessAppearance
    get() = com.example.momentra.ui.theme.AmbientDarkC.of(com.example.momentra.ui.shell.AppContext.Business)

@Composable
private fun BusinessPulseTiles() {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(9.dp)) {
        BusinessEmptyCatalog.pulseNoCompanyTiles.forEachIndexed { index, label ->
            Column(
                Modifier
                    .weight(1f)
                    .clip(RoundedCornerShape(16.dp))
                    .background(UnifiedObsidian.Raised)
                    .border(1.dp, MomentraTokens.Business.copy(alpha = 0.12f), RoundedCornerShape(16.dp))
                    .padding(12.dp),
            ) {
                GlobalV11Art(
                    BusinessEmptyCatalog.pulseTileArts.getOrElse(index) { "goal" },
                    Modifier.align(Alignment.End).size(48.dp),
                    48.dp,
                )
                Text(label, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
            }
        }
    }
}

@Composable
private fun BusinessKindChooser(onPick: () -> Unit) {
    Text(
        "What are you building?",
        color = MomentraTokens.Text,
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.Bold,
        fontSize = 16.sp,
    )
    BusinessEmptyCatalog.kinds.chunked(2).forEach { row ->
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(9.dp)) {
            row.forEach { kind ->
                Column(
                    Modifier
                        .weight(1f)
                        .height(132.dp)
                        .clip(RoundedCornerShape(16.dp))
                        .background(UnifiedObsidian.Raised)
                        .border(1.dp, kind.accent.copy(alpha = 0.35f), RoundedCornerShape(16.dp))
                        .clickable(onClick = onPick)
                        .padding(12.dp),
                ) {
                    GlobalV11Art(
                        BusinessEmptyCatalog.artKind(kind.icon),
                        Modifier.align(Alignment.End).size(56.dp),
                        56.dp,
                    )
                    Text(kind.shortName, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                    Text(kind.title, color = MomentraTokens.Muted, fontSize = 12.sp)
                }
            }
            if (row.size == 1) Spacer(Modifier.weight(1f))
        }
    }
}

@Composable
private fun BusinessLockedAdds() {
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(UnifiedObsidian.Raised)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Text(
            "Available after setup",
            color = MomentraTokens.Text,
            fontWeight = FontWeight.SemiBold,
        )
        listOf("Record a sale", "Record expense", "Add product", "Collect money").forEach { label ->
            Row(
                Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Text(label, color = MomentraTokens.Muted, fontSize = 14.sp)
                Text("Locked", color = MomentraTokens.Business.copy(alpha = 0.7f), fontSize = 11.sp)
            }
        }
    }
}

@Composable
private fun BusinessActivePlaceholder(
    momentTitle: String?,
    companyId: String?,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(
            momentTitle ?: "Business Moment",
            color = MomentraTokens.Text,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = 22.sp,
        )
        Spacer(Modifier.height(8.dp))
        Text(
            "Operating hubs ship in a later pass. No sample balances or invented metrics.",
            color = MomentraTokens.Muted,
            fontFamily = PlusJakartaSans,
            fontSize = 14.sp,
        )
        if (!companyId.isNullOrBlank()) {
            Spacer(Modifier.height(8.dp))
            BusinessMuted("Company $companyId")
        }
    }
}
