package com.example.momentra.ui.personal

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.repository.PersonalLoadBundle
import com.example.momentra.data.repository.PersonalMomentCard
import com.example.momentra.data.repository.PersonalPulseMapper
import com.example.momentra.ui.designsystem.MomentraCatalogueIcon
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans
import java.time.LocalDate

@Composable
fun PersonalMomentsPage(
    moments: List<PersonalMomentCard>,
    wishes: List<String>,
    filter: String,
    onFilter: (String) -> Unit,
    onNew: () -> Unit,
    onWish: () -> Unit,
    onOpen: (PersonalMomentCard) -> Unit,
    onExploreSuggestion: () -> Unit,
    onGear: () -> Unit = {},
) {
    PersonalPage {
        PersonalHeading("Moments", "Your journeys, big and small.", onGear)
        Spacer(Modifier.height(8.dp))
        MomentraPrimaryButton(label = "+ New Moment", onClick = onNew)
        PersonalChipRow(listOf("All", "Journeys", "Plans", "Wishlist"), filter, onFilter)
        if (filter == "All" || filter == "Journeys") {
            if (moments.isEmpty()) {
                PersonalEmptyState("Moments · First use", "Capture a first record or set up money. No demo metrics.", "New Moment", onNew)
            } else {
                moments.forEach { m ->
                    PersonalCard(onClick = { onOpen(m) }) {
                        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                            PersonalFloatIllustration(
                                when {
                                    m.typeCode.contains("LIFESTYLE", true) -> "travel"
                                    m.typeCode.contains("FUTURE", true) -> "book"
                                    m.typeCode.contains("RELATION", true) -> "heart"
                                    else -> "sun"
                                },
                                null,
                                Modifier.size(56.dp),
                            )
                            Column(Modifier.weight(1f).padding(start = 10.dp)) {
                                Text("YOUR JOURNEY", color = MomentraTokens.Personal, fontFamily = PlusJakartaSans, fontSize = 11.sp)
                                Text(m.title, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 16.sp)
                                Text("${m.status.ifBlank { m.typeCode }}", color = MomentraTokens.Muted, fontSize = 12.sp)
                            }
                            Text("›", color = MomentraTokens.Muted, fontSize = 20.sp)
                        }
                        m.progressPercent?.let { pct ->
                            Spacer(Modifier.height(8.dp))
                            PersonalProgressBar(pct / 100f)
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                }
            }
        }
        if (filter == "All" || filter == "Plans" || filter == "Wishlist") {
            PersonalH2(if (filter == "Wishlist") "Wishlist" else "Plans and aspirations")
            if (filter != "Plans") {
                if (wishes.isEmpty()) PersonalMuted("Your wishlist is empty")
                wishes.forEach { PersonalCard { Text(it, color = MomentraTokens.Text) } }
                PersonalGhostButton("+ Add a wish", onWish)
            }
        }
        if (filter == "All") {
            PersonalH2("Discovered for you")
            PersonalCard {
                Text("CAPTURE SUGGESTION", color = MomentraTokens.Muted, fontSize = 11.sp)
                Text("A new adventure?", color = MomentraTokens.Text, fontWeight = FontWeight.Bold, fontSize = 18.sp)
                PersonalMuted("A capture suggestion into Create a Moment. This is not a live Gmail fact.")
                Spacer(Modifier.height(8.dp))
                PersonalGhostButton("Review & create", onExploreSuggestion)
            }
        }
    }
}

@Composable
fun PersonalAddPage(
    selectedFamily: Int,
    smartText: String,
    pendingCount: Int,
    onFamily: (Int) -> Unit,
    onAction: (String) -> Unit,
    onSmart: (String) -> Unit,
    onInterpret: () -> Unit,
    onInbox: () -> Unit,
) {
    val familyArt = listOf("money", "fitness", "travel", "book")
    PersonalPage {
        PersonalH1("Capture your life.")
        PersonalMuted("What would you like to capture?")
        Spacer(Modifier.height(8.dp))
        PersonalCaptureStudioCard()
        Spacer(Modifier.height(12.dp))
        liveQaFamilies.chunked(2).forEachIndexed { rowIndex, row ->
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                row.forEachIndexed { col, fam ->
                    val i = rowIndex * 2 + col
                    PersonalCard(
                        modifier = Modifier.weight(1f).height(130.dp),
                        onClick = {
                            val expanding = selectedFamily != i
                            onFamily(if (expanding) i else -1)
                            if (expanding && fam.third.isNotEmpty()) onAction(fam.third.first())
                        },
                    ) {
                        PersonalFloatIllustration(familyArt.getOrElse(i) { "book" }, fam.first, Modifier.fillMaxWidth().height(56.dp))
                        Text(fam.first, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 16.sp)
                        PersonalMuted(fam.second)
                    }
                }
            }
            Spacer(Modifier.height(8.dp))
        }
        if (selectedFamily >= 0) {
            val fam = liveQaFamilies[selectedFamily]
            PersonalH2(fam.first)
            fam.third.chunked(3).forEach { row ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    row.forEach { action ->
                        PersonalCard(modifier = Modifier.weight(1f), onClick = { onAction(action) }) {
                            MomentraCatalogueIcon(qaCatalogueId(action), action, MomentraTokens.Personal, Modifier.align(Alignment.CenterHorizontally), 22.dp)
                            Text(action, color = MomentraTokens.Text, fontSize = 12.sp)
                        }
                    }
                    repeat(3 - row.size) { Spacer(Modifier.weight(1f)) }
                }
                Spacer(Modifier.height(8.dp))
            }
        }
        PersonalH2("Quick shortcuts")
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf("Expense" to "money", "Workout" to "fitness", "Add account" to "money").forEach { (action, art) ->
                PersonalCard(modifier = Modifier.weight(1f), onClick = { onAction(action) }) {
                    PersonalFloatIllustration(art, action, Modifier.fillMaxWidth().height(40.dp))
                    Text(action, color = MomentraTokens.Text, fontSize = 12.sp)
                }
            }
        }
        PersonalCard {
            Text("Smart Capture", color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
            PersonalMuted("Tell us what happened.")
            PersonalField("Smart Capture", smartText, onSmart, "Spent 450 on dinner")
            PersonalGhostButton("Interpret & review", onInterpret)
            PersonalMuted("Smart Capture does not post money. Review is required.")
        }
        PersonalCard {
            Text("$pendingCount automatic captures", color = MomentraTokens.Text)
            PersonalGhostButton("Review", onInbox)
        }
    }
}

@Composable
fun PersonalLifePage(
    period: String,
    bundle: PersonalLoadBundle?,
    hideBalances: Boolean,
    onPeriod: (String) -> Unit,
    onMoney: () -> Unit,
    onDomain: (String) -> Unit,
    onDecision: () -> Unit,
    onGear: () -> Unit = {},
) {
    val periodRows = PersonalPulseMapper.lifePeriodRows(bundle?.activity.orEmpty(), period)
    val spend = periodRows.filter { PersonalActivityFilters.typeOf(it) in setOf("Expense", "Pay bill") }
    val grouped = spend.groupBy { it.payload["category"] ?: it.payload["lifeAreaCode"] ?: "Other" }
        .mapValues { (_, rows) -> rows.sumOf { it.amountLabel?.filter { ch -> ch.isDigit() || ch == '.' }?.toDoubleOrNull() ?: 0.0 } }
        .toList()
        .sortedByDescending { it.second }
        .take(7)
    val totalNum = grouped.sumOf { it.second }
    val total = if (hideBalances) "••••" else if (totalNum == 0.0) "—" else com.example.momentra.ui.money.formatGroupedAmount(totalNum)
    val liveBalances = bundle?.accounts.orEmpty().mapNotNull { it.balanceLabel?.filter { ch -> ch.isDigit() || ch == '.' || ch == '-' }?.toDoubleOrNull() }
    val accountsNet = when {
        liveBalances.isNotEmpty() -> com.example.momentra.ui.money.formatGroupedAmount(liveBalances.sum())
        bundle?.accounts.isNullOrEmpty() -> "—"
        else -> "${bundle?.accounts?.size} accounts"
    }
    PersonalPage {
        PersonalHeading("Your Life", "Understand where your resources go.", onGear)
        PersonalChipRow(listOf("Today", "Week", "Month", "Year"), period, onPeriod)
        PersonalCard {
            Text("YOUR MONEY · ${period.uppercase()}", color = MomentraTokens.Personal, fontFamily = PlusJakartaSans, fontSize = 12.sp)
            Text(total, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 36.sp)
            if (grouped.isEmpty()) {
                PersonalMuted("No spending recorded for this period.")
            } else {
                LifeSpendChart(grouped.map { it.first.take(7) to it.second })
            }
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Text("Recorded spending", color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 12.sp, modifier = Modifier.weight(1f))
                Text(
                    "View MyMoney ›",
                    color = MomentraTokens.Personal,
                    fontFamily = PlusJakartaSans,
                    modifier = Modifier.clickable(onClick = onMoney).padding(8.dp),
                )
            }
        }
        PersonalH2("Explore your life")
        val timeCount = periodRows.count { PersonalActivityFilters.typeOf(it) in PersonalActivityFilters.htmlDomains35["Time"].orEmpty() }
        val workoutCount = periodRows.count { PersonalActivityFilters.typeOf(it) == "Workout" }
        val sleepMin = periodRows.filter { PersonalActivityFilters.typeOf(it) == "Sleep" }.mapNotNull { PersonalPulseMapper.durationMinutes(it) }.takeIf { it.isNotEmpty() }?.sum()
        val tiles = listOf(
            LifeTile("Money", "MyMoney", if (hideBalances) "••••" else accountsNet, "Recorded net account balance", Color(0xFFA9DCF4), "semantic-wallet"),
            LifeTile("Time", "My Time", PersonalPulseMapper.pluralCount(timeCount, "plan", "plans", "No plans"), "Recorded plans", Color(0xFFF4D8AC), "semantic-calendar"),
            LifeTile("Fitness", "My Fitness", PersonalPulseMapper.pluralCount(workoutCount, "workout", "workouts", "No workouts"), "Recorded sessions", Color(0xFFA8E6C7), "semantic-fitness"),
            LifeTile("Recovery", "My Recovery", PersonalPulseMapper.durationLabel(sleepMin), "Recorded sleep", Color(0xFFD5C5F5), "semantic-bed"),
            LifeTile("Growth", "My Growth", PersonalPulseMapper.pluralCount(periodRows.count { PersonalActivityFilters.typeOf(it) in PersonalActivityFilters.htmlDomains35["Growth"].orEmpty() }, "record", "records", "No records"), "Selected period", Color(0xFFC5E88C), "semantic-sprout"),
            LifeTile("People", "My People", PersonalPulseMapper.pluralCount(periodRows.count { PersonalActivityFilters.typeOf(it) in PersonalActivityFilters.htmlDomains35["People"].orEmpty() }, "record", "records", "No records"), "Selected period", Color(0xFFEBA7BB), "semantic-people"),
            LifeTile("Experiences", "My Experiences", PersonalPulseMapper.pluralCount(periodRows.count { PersonalActivityFilters.typeOf(it) in PersonalActivityFilters.htmlDomains35["Experiences"].orEmpty() }, "record", "records", "No records"), "Selected period", Color(0xFFFFC3AD), "semantic-mountain"),
            LifeTile("Future", "My Future", PersonalPulseMapper.pluralCount(periodRows.count { PersonalActivityFilters.typeOf(it) in PersonalActivityFilters.htmlDomains35["Future"].orEmpty() }, "record", "records", "No records"), "Selected period", Color(0xFF91A8FF), "semantic-trophy"),
        )
        tiles.chunked(2).forEach { row ->
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                row.forEach { tile ->
                    PersonalCard(
                        modifier = Modifier.weight(1f).heightIn(min = 132.dp),
                        onClick = { if (tile.key == "Money") onMoney() else onDomain(tile.key) },
                    ) {
                        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                            MomentraCatalogueIcon(tile.icon, tile.title, tile.tone, size = 26.dp)
                            Spacer(Modifier.weight(1f))
                            Text("›", color = MomentraTokens.Muted, fontSize = 18.sp)
                        }
                        Text(tile.title, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                        Text(tile.value, color = tile.tone, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 20.sp)
                        PersonalMuted(tile.sub)
                    }
                }
                if (row.size == 1) Spacer(Modifier.weight(1f))
            }
            Spacer(Modifier.height(8.dp))
        }
    }
}

private data class LifeTile(val key: String, val title: String, val value: String, val sub: String, val tone: Color, val icon: String)

@Composable
private fun LifeSpendChart(entries: List<Pair<String, Double>>) {
    val max = (entries.maxOfOrNull { it.second } ?: 1.0).coerceAtLeast(1.0)
    Canvas(Modifier.fillMaxWidth().height(145.dp).padding(top = 8.dp)) {
        val slot = size.width / entries.size.coerceAtLeast(1)
        entries.forEachIndexed { i, (_, v) ->
            val h = (v / max * size.height * 0.7f).toFloat()
            val w = 32.dp.toPx()
            val x = i * slot + (slot - w) / 2f
            drawRoundRect(
                color = Color(0xFF76D9FA).copy(alpha = (0.55f + i * 0.06f).coerceAtMost(1f)),
                topLeft = Offset(x, size.height - 20.dp.toPx() - h),
                size = Size(w, h),
                cornerRadius = CornerRadius(6.dp.toPx()),
            )
        }
    }
    Row(Modifier.fillMaxWidth()) {
        entries.forEach { (label, _) ->
            Text(label, color = Color(0xFFAABDD0), fontSize = 8.sp, modifier = Modifier.weight(1f), maxLines = 1)
        }
    }
}

@Composable
fun PersonalMemoryPage(
    filter: String,
    storyPeriod: String,
    bundle: PersonalLoadBundle?,
    previewFixture: Boolean,
    onFilter: (String) -> Unit,
    onStoryPeriod: (String) -> Unit,
    onStory: () -> Unit,
    onAdd: () -> Unit,
    onActivity: () -> Unit,
    onStoryTheme: (String) -> Unit,
    onGear: () -> Unit = {},
    savedStories: List<String> = emptyList(),
    onManageStories: () -> Unit = {},
) {
    val chips = listOf("All") + PersonalActivityFilters.htmlDomains35.keys.toList()
    val periodDate = when (storyPeriod) {
        "Week" -> ActivityDateFilter.Week
        "Year" -> ActivityDateFilter.Year
        else -> ActivityDateFilter.Month
    }
    val periodRows = bundle?.activity.orEmpty().filter { PersonalActivityFilters.matchesDate(it, periodDate) }
    val rows = periodRows.filter {
        filter == "All" || PersonalActivityFilters.htmlDomains35[filter].orEmpty()
            .any { t -> PersonalActivityFilters.typeOf(it).equals(t, true) }
    }
    val milestones = periodRows.filter { PersonalActivityFilters.typeOf(it).equals("Milestone", true) }
    val themes = listOf(
        listOf("All", "My recap", "book", "D5C5F5", "30264B"),
        listOf("Money", "Money", "money", "76D9FA", "102D40"),
        listOf("Fitness", "Fitness", "fitness", "A8E6C7", "173B39"),
        listOf("Experiences", "Experiences", "travel", "FFC3AD", "3B2C29"),
        listOf("Growth", "Growth", "book", "C5E88C", "293322"),
        listOf("Recovery", "Recovery", "moon", "D5C5F5", "30264B"),
        listOf("People", "People", "heart", "EBA7BB", "39283B"),
        listOf("Time", "My Time", "travel", "F4D8AC", "3A3023"),
        listOf("Future", "My Future", "travel", "91A8FF", "252D49"),
    )
    PersonalPage {
        PersonalHeading("Memory", "Your journey, worth remembering.", onGear)
        Row(
            Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(vertical = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            themes.forEach { spec ->
                val key = spec[0]
                val label = spec[1]
                val art = spec[2]
                val tone = Color(("FF" + spec[3]).toLong(16))
                val fill = Color(("FF" + spec[4]).toLong(16))
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    modifier = Modifier
                        .clip(RoundedCornerShape(16.dp))
                        .clickable { onStoryTheme(key) }
                        .padding(4.dp),
                ) {
                    Box(
                        Modifier
                            .size(64.dp)
                            .clip(CircleShape)
                            .background(fill)
                            .border(2.dp, tone, CircleShape),
                        contentAlignment = Alignment.Center,
                    ) {
                        PersonalFloatIllustration(art, label, Modifier.size(36.dp))
                    }
                    Text(label, color = MomentraTokens.Muted, fontSize = 11.sp, modifier = Modifier.padding(top = 4.dp))
                }
            }
        }
        PersonalChipRow(listOf("Week", "Month", "Year"), storyPeriod, onStoryPeriod)
        Column(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(16.dp))
                .background(Color(0xFF30264B))
                .padding(14.dp),
        ) {
            Text("YOUR ${storyPeriod.uppercase()} IN MOMENTS", color = Color(0xFFD5C5F5), fontSize = 12.sp)
            PersonalFloatIllustration("book", "Recap", Modifier.fillMaxWidth().height(72.dp))
            Text(
                if (storyPeriod == "Month") "A month of becoming." else "Look how far you have come.",
                color = MomentraTokens.Text,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Bold,
                fontSize = 22.sp,
            )
            val acts = rows.size.toString()
            val miles = milestones.size.toString()
            if (previewFixture) PersonalMuted("PREVIEW_FIXTURE gallery uses live-shaped rows, never production seeds.")
            Text("$acts activities · $miles milestones", color = Color(0xFFD5C5F5), fontSize = 14.sp)
            Spacer(Modifier.height(8.dp))
            MomentraPrimaryButton(label = "Relive my ${storyPeriod.lowercase()}", onClick = onStory)
        }
        PersonalH2("Saved Stories")
        if (savedStories.isEmpty()) {
            PersonalMuted("Save a Story to keep it here.")
        } else {
            savedStories.forEach { PersonalCard { Text(it, color = MomentraTokens.Text) }; Spacer(Modifier.height(6.dp)) }
            PersonalGhostButton("Manage", onManageStories)
        }
        PersonalH2("Milestones")
        if (milestones.isEmpty()) {
            PersonalMuted("Nothing recorded yet.")
        } else {
            milestones.forEach { row ->
                PersonalHistoryRow(
                    title = row.title,
                    meta = "${PersonalActivityFilters.typeOf(row)} · ${row.occurredAt.take(10)}",
                    trailing = personalHistoryTrailing(row, hideBalances = false),
                    iconId = personalActivityIcon(row),
                    onClick = onActivity,
                )
                Spacer(Modifier.height(6.dp))
            }
        }
        PersonalH2("Little moments")
        val little = rows.filter { PersonalActivityFilters.typeOf(it) in setOf("Memory", "Experience", "Reflection") }
        if (little.isEmpty()) {
            PersonalMuted("Nothing recorded yet.")
        } else {
            little.forEach { row ->
                PersonalHistoryRow(
                    title = row.title,
                    meta = "${PersonalActivityFilters.typeOf(row)} · ${row.occurredAt.take(10)}",
                    trailing = personalHistoryTrailing(row, hideBalances = false),
                    iconId = personalActivityIcon(row),
                    onClick = onActivity,
                )
                Spacer(Modifier.height(6.dp))
            }
        }
        PersonalH2("Activity history")
        PersonalGhostButton("View all recorded activities", onActivity)
    }
}

@Composable
fun PersonalActivityPage(
    rows: List<PersonalActivityRow>,
    search: String,
    typeSelect: String,
    domain: ActivityDomainFilter,
    date: ActivityDateFilter,
    kind: ActivityKindFilter,
    onSearch: (String) -> Unit,
    onType: (String) -> Unit,
    onDomain: (ActivityDomainFilter) -> Unit,
    onDate: (ActivityDateFilter) -> Unit,
    onKind: (ActivityKindFilter) -> Unit,
    onOpen: (PersonalActivityRow) -> Unit,
    onClose: () -> Unit,
) {
    val types = listOf("All") + rows.map { PersonalActivityFilters.typeOf(it) }.distinct()
    val filtered = PersonalActivityFilters.apply(rows, search, typeSelect, domain, date, kind)
    val grouped = filtered.groupBy { PersonalActivityFilters.groupingLabel(it.occurredAt) }
    PersonalSheet(title = "Activity center", onClose = onClose) {
        PersonalField("Search activities", search, onSearch, "Search activities")
        PersonalSelector("All", typeSelect) { }
        PersonalChipRow(types.take(12), typeSelect, onType)
        Text("Domain", color = MomentraTokens.Muted, fontSize = 12.sp, modifier = Modifier.padding(top = 8.dp))
        PersonalChipRow(ActivityDomainFilter.entries.map { it.name }, domain.name) { onDomain(ActivityDomainFilter.valueOf(it)) }
        Text("Date", color = MomentraTokens.Muted, fontSize = 12.sp)
        PersonalChipRow(ActivityDateFilter.entries.map { it.name }, date.name) { onDate(ActivityDateFilter.valueOf(it)) }
        Text("Kind", color = MomentraTokens.Muted, fontSize = 12.sp)
        PersonalChipRow(listOf("Any") + ActivityKindFilter.entries.filter { it != ActivityKindFilter.Any }.map { it.name }, kind.name) {
            onKind(if (it == "Any") ActivityKindFilter.Any else ActivityKindFilter.valueOf(it))
        }
        PersonalCard {
            Text("Insights", color = MomentraTokens.Personal, fontSize = 12.sp)
            PersonalMuted("${filtered.size} records in this filter combination")
        }
        if (filtered.isEmpty()) {
            PersonalEmptyState("No activity recorded", "Log activity to start the timeline.", "Close", onClose)
        }
        grouped.forEach { (label, items) ->
            PersonalH2(label)
            items.forEach { row ->
                PersonalCard(onClick = { onOpen(row) }) {
                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                        PersonalFloatIllustration(personalSceneFor(row.typeLabel.ifBlank { row.title }), row.title, Modifier.size(36.dp))
                        Column(Modifier.weight(1f).padding(start = 10.dp)) {
                            Text(row.title, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                            PersonalMuted("${PersonalActivityFilters.typeOf(row)} · ${row.occurredAt.take(10)}")
                        }
                        row.amountLabel?.let { Text(it, color = MomentraTokens.Text, modifier = Modifier.padding(end = 8.dp)) }
                        Box(
                            Modifier
                                .clip(RoundedCornerShape(12.dp))
                                .background(MomentraTokens.Card)
                                .padding(horizontal = 12.dp, vertical = 8.dp),
                        ) {
                            Text("View", color = MomentraTokens.Text, fontSize = 12.sp)
                        }
                    }
                }
                Spacer(Modifier.height(8.dp))
            }
        }
    }
}

@Composable
fun PersonalMoneyHome(
    bundle: PersonalLoadBundle?,
    hideBalances: Boolean,
    previewFixture: Boolean,
    onOpen: (String) -> Unit,
    onRecord: () -> Unit,
    onBack: () -> Unit,
) {
    val monthRows = PersonalPulseMapper.lifePeriodRows(bundle?.activity.orEmpty(), "Month")
    val primaryCurrency = bundle?.accounts
        ?.map { it.currency.trim().uppercase() }
        ?.groupingBy { it }
        ?.eachCount()
        ?.maxByOrNull { it.value }
        ?.key
        ?: "INR"
    fun rowCurrency(row: PersonalActivityRow): String =
        row.payload["currencyCode"]?.trim()?.uppercase()
            ?: row.amountLabel?.let { label ->
                when {
                    label.contains("₹") || label.contains("INR", true) -> "INR"
                    label.contains("$") || label.contains("USD", true) -> "USD"
                    label.contains("¥") || label.contains("JPY", true) -> "JPY"
                    else -> null
                }
            }
            ?: primaryCurrency
    fun rowAmount(row: PersonalActivityRow): Double =
        row.amountLabel?.filter { ch -> ch.isDigit() || ch == '.' }?.toDoubleOrNull() ?: 0.0
    val incomeAmt = monthRows
        .filter { PersonalActivityFilters.typeOf(it) == "Income" && rowCurrency(it) == primaryCurrency }
        .sumOf { rowAmount(it) }
    val spentTypes = setOf("Expense", "Pay bill")
    val spentGross = monthRows
        .filter {
            PersonalActivityFilters.typeOf(it) in spentTypes &&
                it.payload["status"] != "VOIDED" &&
                rowCurrency(it) == primaryCurrency
        }
        .sumOf { rowAmount(it) }
    val refundAmt = monthRows
        .filter {
            PersonalActivityFilters.typeOf(it).equals("Refund", true) &&
                rowCurrency(it) == primaryCurrency
        }
        .sumOf { rowAmount(it) }
    val spentAmt = (spentGross - refundAmt).coerceAtLeast(0.0)
    val balances = bundle?.accounts.orEmpty().mapNotNull { it.balanceLabel?.filter { ch -> ch.isDigit() || ch == '.' || ch == '-' }?.toDoubleOrNull() }
    val net = when {
        hideBalances -> "••••"
        balances.isNotEmpty() -> com.example.momentra.ui.money.formatGroupedAmount(balances.sum())
        bundle?.accounts.isNullOrEmpty() -> "—"
        else -> "${bundle?.accounts?.size} accounts"
    }
    val income = if (hideBalances) "••••" else if (incomeAmt == 0.0) "—" else com.example.momentra.ui.money.formatGroupedAmount(incomeAmt)
    val spent = if (hideBalances) {
        "••••"
    } else if (spentAmt == 0.0) {
        val hasSpendRows = monthRows.any {
            PersonalActivityFilters.typeOf(it) in spentTypes &&
                it.payload["status"] != "VOIDED" &&
                rowCurrency(it) == primaryCurrency
        }
        if (hasSpendRows) com.example.momentra.ui.money.formatGroupedAmount(0.0) else "—"
    } else {
        com.example.momentra.ui.money.formatGroupedAmount(spentAmt)
    }
    val remaining = bundle?.pulse?.remainingLabel
    val planError = bundle?.errors?.firstOrNull { it.startsWith("budgets ") || it.startsWith("bills ") || it.startsWith("goals ") }
    val plan = when {
        hideBalances -> "••••"
        bundle == null -> "Loading"
        planError != null && (remaining.isNullOrBlank() || remaining == "—" || remaining == "Unavailable") -> "—"
        remaining == "Unavailable" -> "—"
        !remaining.isNullOrBlank() && remaining != "—" -> remaining
        bundle.budgets.isEmpty() -> "—"
        else -> remaining ?: "—"
    }
    PersonalSheet("MyMoney", onBack, scene = "money") {
        if (previewFixture) PersonalMuted("PREVIEW_FIXTURE · gallery composition, not production balances")
        PersonalCard {
            Text("RECORDED NET BALANCE", color = MomentraTokens.Muted, fontSize = 12.sp)
            Text(net, color = MomentraTokens.Personal, fontWeight = FontWeight.Bold, fontSize = 32.sp)
            Row(Modifier.fillMaxWidth().padding(top = 8.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                Column {
                    PersonalMuted("Income this month")
                    Text(income, color = Color(0xFFA8E6C7), fontWeight = FontWeight.Bold, fontSize = 20.sp)
                }
                Column {
                    PersonalMuted("Spent this month")
                    Text(spent, color = Color(0xFFFFC3AD), fontWeight = FontWeight.Bold, fontSize = 20.sp)
                }
            }
            Spacer(Modifier.height(8.dp))
            PersonalMuted("Spending plan · $plan")
        }
        PersonalH2("Your accounts")
        Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            val accounts = bundle?.accounts.orEmpty()
            if (accounts.isEmpty()) {
                PersonalMuted("No accounts yet")
            } else {
                accounts.forEach { acc ->
                    PersonalCard(modifier = Modifier.width(120.dp), onClick = { onOpen("Accounts") }) {
                        MomentraCatalogueIcon(accountIconFor(acc), acc.name, MomentraTokens.Personal, size = 22.dp)
                        Text(acc.name, color = MomentraTokens.Text, maxLines = 1)
                        PersonalMuted(acc.type)
                        Text(
                            if (hideBalances) "••••" else (acc.balanceLabel ?: acc.currency),
                            color = MomentraTokens.Personal,
                            fontWeight = FontWeight.Bold,
                        )
                    }
                }
            }
        }
        PersonalH2("Manage your money")
        val finance = listOf("Accounts", "Transactions", "Budgets", "Bills", "Subscriptions", "Savings", "Investments", "Loans", "Net worth", "Reports", "Money Inbox")
        finance.chunked(2).forEach { row ->
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                row.forEach { name ->
                    PersonalMenuTile(name, personalSurfaceIcon(name), Modifier.weight(1f)) { onOpen(name) }
                }
                if (row.size == 1) Spacer(Modifier.weight(1f))
            }
            Spacer(Modifier.height(10.dp))
        }
        MomentraPrimaryButton(label = "Record money", onClick = onRecord)
    }
}

@Composable
fun PersonalAccountsPage(accounts: List<com.example.momentra.data.repository.PersonalAccount>, hide: Boolean, onAdd: () -> Unit, onBack: () -> Unit) {
    PersonalPage {
        PersonalH1("Accounts")
        if (accounts.isEmpty()) {
            PersonalEmptyState("No accounts yet", "Add account. Money posting requires an eligible account. No fabricated values.", "Add account", onAdd)
        }
        accounts.forEach { acc ->
            PersonalCard {
                Text(acc.name, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                PersonalMuted(acc.type)
                Text(if (hide) "••••" else (acc.balanceLabel ?: acc.currency), color = MomentraTokens.Personal)
            }
            Spacer(Modifier.height(6.dp))
        }
        PersonalGhostButton("Add account", onAdd)
        PersonalGhostButton("Back to MyMoney", onBack)
    }
}

@Composable
fun PersonalMasterPage(kind: String, gated: String, onBack: () -> Unit) {
    PersonalPage {
        PersonalH1(kind)
        PersonalEmptyState("No ${kind.lowercase()} yet", gated, "Back", onBack)
        PersonalField("Name", "", {}, "")
        PersonalField("Amount", "", {}, "")
        PersonalDateRow("Due / target date", "", {})
        PersonalMuted("Create is gated until the matching HEAD route is verified.")
    }
}

@Composable
fun PersonalInboxPage(items: List<String>, onBack: () -> Unit) {
    PersonalPage {
        PersonalH1("Money inbox")
        if (items.isEmpty()) PersonalMuted("No records to review. Gmail ingestion is not a Personal v1 connection.")
        items.forEach { PersonalCard { Text(it, color = MomentraTokens.Text) } }
        PersonalGhostButton("Back", onBack)
    }
}

@Composable
fun PersonalDecisionPage(available: String, onBack: () -> Unit) {
    var cost by remember { mutableStateOf("") }
    PersonalPage {
        PersonalH1("Can I make this happen?")
        PersonalMuted("Illustrative remaining funds use live Pulse money when known. This is not a live AI decision.")
        PersonalMuted("Confirmed funds: $available")
        PersonalField("Purchase cost", cost, { cost = it })
        val avail = available.filter { it.isDigit() || it == '.' }.toDoubleOrNull()
        val c = cost.toDoubleOrNull()
        PersonalCard {
            if (avail == null || c == null) {
                PersonalMuted("Need a live amount and a cost to estimate.")
            } else {
                Text("${avail - c}", color = if (avail >= c) MomentraTokens.Personal else MomentraTokens.Text, fontWeight = FontWeight.Bold, fontSize = 28.sp)
                PersonalMuted("Remaining funds")
            }
        }
        PersonalGhostButton("Back", onBack)
    }
}

@Composable
fun PersonalStoryPage(index: Int, onPrev: () -> Unit, onNext: () -> Unit, onClose: () -> Unit) {
    val slides = listOf(
        "Your captured journey" to "Activities from the live feed",
        "Money" to "Recorded spending from Pulse",
        "Movement" to "Recorded workout minutes",
        "Little wins" to "Growth records",
    )
    val slide = slides[index.coerceIn(0, slides.lastIndex)]
    PersonalPage {
        PersonalH1(slide.first)
        PersonalMuted(slide.second)
        PersonalMuted("${index + 1} / 4")
        PersonalGhostButton("Previous", onPrev)
        PersonalGhostButton("Next", onNext)
        PersonalGhostButton("Close", onClose)
    }
}

@Composable
fun PersonalMomentDetail(moment: PersonalMomentCard, onAdd: () -> Unit, onBack: () -> Unit) {
    PersonalPage {
        PersonalH1(moment.title)
        PersonalMuted(moment.status.ifBlank { "Active" })
        PersonalMuted(moment.typeCode)
        PersonalGhostButton("Add activity", onAdd)
        PersonalGhostButton("Back", onBack)
    }
}

@Composable
fun PersonalNewMomentPage(
    name: String,
    template: String,
    review: Boolean,
    error: String?,
    success: String?,
    onName: (String) -> Unit,
    onTemplate: (String) -> Unit,
    onReview: () -> Unit,
    onActivate: () -> Unit,
    onBack: () -> Unit,
) {
    val templates = listOf("Get healthier", "Plan a trip", "Manage money", "Learn something", "Relationships", "Career", "Personal challenge", "Custom")
    PersonalPage {
        if (!review) {
            PersonalH1("Create a Moment")
            PersonalField("What matters to you?", name, onName)
            PersonalMuted("Template")
            PersonalChipRow(templates, template, onTemplate)
            PersonalGhostButton("Review", onReview)
        } else {
            PersonalH1("Review your Moment")
            PersonalCard {
                Text(name.ifBlank { "Untitled" }, color = MomentraTokens.Text, fontWeight = FontWeight.Bold)
                PersonalMuted(template)
            }
            error?.let { PersonalStatusBanner(it) }
            success?.let { PersonalStatusBanner(it) }
            PersonalGhostButton("Activate", onActivate)
            PersonalGhostButton("Back", onBack)
        }
    }
}

@Composable
fun PersonalActivityDetail(
    row: PersonalActivityRow,
    description: String,
    confirmDelete: Boolean,
    onDescription: (String) -> Unit,
    onSave: () -> Unit,
    onDelete: () -> Unit,
    onConfirmDelete: () -> Unit,
    onBack: () -> Unit,
) {
    PersonalPage {
        PersonalH1("Activity details")
        PersonalCard {
            Text(row.title, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
            PersonalMuted("${row.activityCode} · ${row.occurredAt}")
            PersonalMuted("Source: Manual")
        }
        PersonalField("Description", description, onDescription)
        PersonalGhostButton("Save changes", onSave)
        if (!confirmDelete) {
            PersonalGhostButton("Delete", onDelete)
        } else {
            PersonalCard {
                Text("Delete this record?", color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                PersonalGhostButton("Confirm delete", onConfirmDelete)
                PersonalGhostButton("Cancel", onBack)
            }
        }
        PersonalGhostButton("Back", onBack)
    }
}

@Composable
fun PersonalDomainPage(domain: String, rows: List<PersonalActivityRow>, onCapture: () -> Unit, onMoney: () -> Unit, onBack: () -> Unit) {
    val title = if (domain == "Money") "MyMoney" else "My $domain"
    PersonalSheet(title, onBack, scene = personalSceneFor(title)) {
        PersonalCard {
            Text("CAPTURED IN THIS WORKSPACE", color = MomentraTokens.Muted, fontSize = 12.sp)
            Text("${rows.size}", color = MomentraTokens.Personal, fontWeight = FontWeight.Bold, fontSize = 32.sp)
            PersonalMuted("Records")
        }
        if (domain == "Money") PersonalGhostButton("Open MyMoney", onMoney)
        if (rows.isEmpty()) PersonalMuted("Nothing captured here yet.")
        rows.forEach { PersonalCard { Text(it.title, color = MomentraTokens.Text) }; Spacer(Modifier.height(6.dp)) }
        PersonalGhostButton("Capture something", onCapture)
    }
}

fun previewFixtureActivity(): List<PersonalActivityRow> {
    val today = LocalDate.now().toString()
    return listOf(
        PersonalActivityRow("fx-bday", "PLAN", "Family birthday", "${LocalDate.now().plusDays(5)}T10:00:00Z", "Important date"),
        PersonalActivityRow("fx-dinner", "PLAN", "Dinner with friends", "${LocalDate.now().plusDays(2)}T10:00:00Z", "Plan"),
        PersonalActivityRow("fx-coffee", "PERSONAL_LIFE_EXPENSE", "Coffee", "${today}T08:00:00Z", "Expense", "₹180", mapOf("category" to "Food & Dining")),
        PersonalActivityRow("fx-lunch", "PERSONAL_LIFE_EXPENSE", "Lunch", "${today}T13:00:00Z", "Expense", "₹260", mapOf("category" to "Food & Dining")),
        PersonalActivityRow("fx-taxi", "PERSONAL_LIFE_EXPENSE", "Taxi", "${today}T18:00:00Z", "Expense", "₹140", mapOf("category" to "Transport")),
        PersonalActivityRow("fx-groc", "PERSONAL_LIFE_EXPENSE", "Groceries", "${today}T19:00:00Z", "Expense", "₹100", mapOf("category" to "Food & Dining")),
    )
}
