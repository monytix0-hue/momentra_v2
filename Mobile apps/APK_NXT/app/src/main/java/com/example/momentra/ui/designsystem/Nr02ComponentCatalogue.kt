package com.example.momentra.ui.designsystem

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.momentra.ui.theme.MasterTokens
import com.example.momentra.ui.theme.PlusJakartaSans

/**
 * DEBUG-only NR02 component catalogue.
 * Isolated fixtures only — never wired to production repositories.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun Nr02ComponentCatalogue(
    onClose: () -> Unit,
    modifier: Modifier = Modifier,
    initialTheme: DesignSystemThemeId = DesignSystemThemeId.PERSONAL,
) {
    if (!Nr02CatalogueGate.isCatalogueAvailable) return
    Nr02CatalogueGate.requireCatalogueAvailable()

    var themeId by remember { mutableStateOf(initialTheme) }
    var text by remember { mutableStateOf("") }
    var amount by remember { mutableStateOf("1250.50") }
    var chip by remember { mutableStateOf("Food") }
    var segment by remember { mutableStateOf("Week") }
    var showSheet by remember { mutableStateOf(false) }
    var sheetDirty by remember { mutableStateOf(false) }
    var memberQuery by remember { mutableStateOf("") }
    var selectedMember by remember { mutableStateOf<String?>(null) }
    var draft by remember { mutableStateOf(mapOf("note" to "", "amount" to "")) }

    DesignSystemTheme(themeId) {
        val colors = LocalDesignSystemColors.current
        Column(
            modifier = modifier
                .fillMaxSize()
                .background(colors.canvas)
                .verticalScroll(rememberScrollState())
                .padding(MasterTokens.Space.S4),
            verticalArrangement = Arrangement.spacedBy(MasterTokens.Space.S3),
        ) {
            Text("NR02 · Component catalogue", color = colors.accent, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = MasterTokens.Type.Title)
            Text("DEBUG-only · fixtures never reach production repositories.", color = colors.textSecondary, fontFamily = PlusJakartaSans, fontSize = MasterTokens.Type.Body)
            TextButton(onClick = onClose) { Text("Close catalogue", color = colors.accent, fontFamily = PlusJakartaSans) }

            Section("0 · Theme inspection")
            MomentraSegmentedControl(
                options = listOf("Personal", "Group", "Business", "Global"),
                selected = when (themeId) {
                    DesignSystemThemeId.PERSONAL -> "Personal"
                    DesignSystemThemeId.GROUP -> "Group"
                    DesignSystemThemeId.BUSINESS -> "Business"
                    DesignSystemThemeId.GLOBAL -> "Global"
                },
                onSelect = {
                    themeId = when (it) {
                        "Group" -> DesignSystemThemeId.GROUP
                        "Business" -> DesignSystemThemeId.BUSINESS
                        "Global" -> DesignSystemThemeId.GLOBAL
                        else -> DesignSystemThemeId.PERSONAL
                    }
                },
            )

            Section("1 · Design tokens")
            Text("Canvas ${colors.canvas} · Sheet ${colors.panel} · Card ${colors.surface} · Accent ${colors.accent}", color = colors.textSecondary, fontFamily = PlusJakartaSans, fontSize = MasterTokens.Type.Label)
            Text("Selected fills use dark onAccent for readable contrast.", color = colors.onAccent, fontFamily = PlusJakartaSans, modifier = Modifier.background(colors.accent).padding(8.dp))

            Section("2 · Typography")
            Text("Plus Jakarta Sans · Display", color = colors.textPrimary, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = MasterTokens.Type.Display)
            Text("Title / Body / Label sample for Dynamic Type scaling checks.", color = colors.textPrimary, fontFamily = PlusJakartaSans, fontSize = MasterTokens.Type.Body)

            Section("3 · Icons (Personal catalogue sample)")
            FlowRow(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                listOf("navigation-pulse", "navigation-moments", "navigation-life", "navigation-memory", "action-add", "semantic-wallet", "semantic-run", "semantic-moon").forEach { id ->
                    MomentraCatalogueIcon(id = id, contentDescription = id, tint = colors.accent, size = 28.dp)
                }
            }
            Text("${MomentraIconRegistry.all.size} registered icons", color = colors.textSecondary, fontFamily = PlusJakartaSans, fontSize = MasterTokens.Type.Label)

            Section("4 · Illustrations")
            MomentraIllustratedHeroCard(title = "Wallet", subtitle = "Personal money scene", illustrationId = "money")
            MomentraTwoColumnWidgets(
                left = { MomentraIllustration(id = "fitness", contentDescription = "Movement", modifier = Modifier.fillMaxWidth().height(80.dp)) },
                right = { MomentraIllustration(id = "moon", contentDescription = "Recovery", modifier = Modifier.fillMaxWidth().height(80.dp)) },
            )

            Section("5 · Buttons and chips")
            MomentraPrimaryButton(label = "Primary") {}
            MomentraSecondaryButton(label = "Secondary") {}
            MomentraTertiaryButton(label = "Tertiary") {}
            MomentraDestructiveButton(label = "Destructive") {}
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("Food", "Transport", "Housing").forEach {
                    MomentraFilterChip(label = it, selected = chip == it, onClick = { chip = it })
                }
            }

            Section("6 · Cards")
            MomentraMetricCard(title = "Fixture metric", value = "₹1,250", caption = "Catalogue only")
            MomentraJourneyCard(title = "Morning walk", progressLabel = "3 of 5 days")
            MomentraManagementRow(title = "Accounts", subtitle = "Manage linked accounts")
            MomentraRecordRow(title = "Coffee", subtitle = "Today · Food", amount = "₹180")
            MomentraAttentionBanner(message = "Attention banner — warning tone")
            MomentraAnnouncementBanner(message = "Announcement banner — info tone")
            MomentraMemoryTile(title = "Story tile", caption = "Memory fixture")

            Section("7 · Widgets and charts")
            MomentraProgressBar(progress = 0.62f, state = ChartDataState.Populated, label = "Populated")
            MomentraProgressBar(progress = null, state = ChartDataState.Empty, label = "Empty")
            MomentraProgressBar(progress = null, state = ChartDataState.Unavailable, label = "Unavailable")
            MomentraDonutChart(fraction = 0.45f, state = ChartDataState.Populated)
            MomentraBarChart(
                points = listOf(ChartPoint("M", 3f), ChartPoint("T", null), ChartPoint("W", 5f), ChartPoint("T", 2f)),
                state = ChartDataState.Partial,
            )
            MomentraTrendChart(
                points = listOf(ChartPoint("1", 1f), ChartPoint("2", 3f), ChartPoint("3", 2f), ChartPoint("4", null)),
                state = ChartDataState.Partial,
            )
            MomentraPeriodComparison("This week", "₹2,100", "Last week", null, ChartDataState.Partial)
            MomentraFinancialSummary(label = "Spend", amount = null, state = ChartDataState.Empty)
            MomentraMovementRing(fraction = 0.7f, state = ChartDataState.Populated)
            MomentraChartLegend(items = listOf("Populated" to colors.accent, "Partial" to colors.warning))

            Section("8 · Forms")
            MomentraDescriptionField(value = text, onValueChange = { text = it; sheetDirty = it.isNotEmpty() })
            MomentraAmountInput(value = amount, onValueChange = { amount = it })
            MomentraNotesField(value = "", onValueChange = {})
            MomentraReviewImpactPanel(lines = listOf("Impact preview waits for real values — no invented totals."))
            MomentraAttachmentStub()

            Section("9 · Pickers")
            MomentraCategoryPicker(categories = listOf("Food", "Transport", "Housing"), selected = chip, onSelect = { chip = it }, subcategories = listOf("Cafe", "Groceries"), selectedSubcategory = null, onSelectSubcategory = {})
            MomentraSearchableMemberPicker(
                members = listOf(MomentraPickerOption("1", "Alex"), MomentraPickerOption("2", "Sam")),
                selectedId = selectedMember,
                onSelect = { selectedMember = it.id },
                query = memberQuery,
                onQueryChange = { memberQuery = it },
            )
            MomentraCurrencyPicker(currencies = listOf("INR", "USD", "EUR"), selected = "INR", onSelect = {})

            Section("10 · Bottom sheets")
            MomentraPrimaryButton(label = "Open stacked form sheet") { showSheet = true }
            Text("Dirty-form discard, draft save, submit guard, nested picker cancel-without-mutate.", color = colors.textSecondary, fontFamily = PlusJakartaSans, fontSize = MasterTokens.Type.Label)

            Section("11 · Feedback")
            MomentraToast(ToastKind.Success, "Server-confirmed success only")
            MomentraToast(ToastKind.Information, "Informational")
            MomentraToast(ToastKind.Warning, "Warning")
            MomentraToast(ToastKind.Error, "Error")
            MomentraToast(ToastKind.Pending, "Pending reconciliation")

            Section("12 · App states")
            MomentraAppStateKind.entries.forEach { kind ->
                MomentraAppStatePanel(
                    kind = kind,
                    title = kind.name,
                    body = "Global States V1.4 primitive — $kind",
                )
            }

            Spacer(Modifier.height(48.dp))
        }

        val stack = rememberStackedSheetController()
        val submitGuard = rememberSubmitGuard()
        MomentraFormSheet(
            visible = showSheet,
            onDismissRequest = { showSheet = false },
            title = "Expense (catalogue fixture)",
            subtitle = "Personal expense / Group Trip expense interaction reference",
            height = MomentraSheetHeight.Stacked,
            dirty = sheetDirty,
            primaryAction = {
                MomentraPrimaryButton(label = "Submit (guarded)") {
                    if (!submitGuard.tryAcquire()) return@MomentraPrimaryButton
                    // Catalogue only — no network, no fake success toast claiming server confirm.
                    submitGuard.release()
                    showSheet = false
                    sheetDirty = false
                }
            },
            secondaryAction = {
                MomentraSecondaryButton(label = "Open nested picker") {
                    stack.openNested(
                        title = "Category",
                        onCancel = { /* must not mutate parent chip */ },
                        onCommit = { /* apply only on Done */ },
                    ) {
                        MomentraCategoryPicker(
                            categories = listOf("Food", "Transport", "Housing"),
                            selected = chip,
                            onSelect = { /* staging only inside nested until commit */ },
                        )
                    }
                }
            },
        ) {
            MomentraDescriptionField(value = draft["note"].orEmpty(), onValueChange = {
                draft = draft + ("note" to it)
                sheetDirty = true
            })
            MomentraAmountInput(value = draft["amount"].orEmpty(), onValueChange = {
                draft = draft + ("amount" to it)
                sheetDirty = true
            })
            MomentraPrimaryButton(label = "Save draft") {
                // Fixture draft store — catalogue isolation
            }
        }
        stack.NestedHost(parentDirty = sheetDirty)
    }
}

@Composable
private fun Section(title: String) {
    val colors = LocalDesignSystemColors.current
    Spacer(Modifier.height(8.dp))
    Text(title, color = colors.accent, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = MasterTokens.Type.BodyLarge)
}
