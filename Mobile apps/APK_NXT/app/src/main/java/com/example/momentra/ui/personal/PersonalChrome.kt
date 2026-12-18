package com.example.momentra.ui.personal

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import android.provider.Settings
import com.example.momentra.data.repository.PersonalAccount
import com.example.momentra.ui.designsystem.MomentraCatalogueIcon
import com.example.momentra.ui.designsystem.MomentraContextCard
import com.example.momentra.ui.designsystem.MomentraContextChipRow
import com.example.momentra.ui.designsystem.MomentraContextChrome
import com.example.momentra.ui.designsystem.MomentraContextDateRow
import com.example.momentra.ui.designsystem.MomentraContextEmptyState
import com.example.momentra.ui.designsystem.MomentraContextField
import com.example.momentra.ui.designsystem.MomentraContextModeTile
import com.example.momentra.ui.designsystem.MomentraContextProgressBar
import com.example.momentra.ui.designsystem.MomentraContextSelector
import com.example.momentra.ui.designsystem.MomentraContextSheet
import com.example.momentra.ui.designsystem.MomentraContextStatusBanner
import com.example.momentra.ui.designsystem.MomentraFieldLabel
import com.example.momentra.ui.designsystem.MomentraIllustration
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSettingsAction
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.UnifiedObsidian
import java.time.LocalDate

private val PersonalChrome = MomentraContextChrome.Personal

@Composable
fun rememberReduceMotion(): Boolean {
    val context = LocalContext.current
    return remember(context) {
        Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f
    }
}

@Composable
fun PersonalPage(
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit,
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 12.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
        content = content,
    )
}

@Composable
fun PersonalH1(text: String) {
    Text(
        text,
        color = MomentraTokens.Text,
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.Bold,
        fontSize = 28.sp,
    )
}

@Composable
fun PersonalHeading(title: String, subtitle: String, onGear: () -> Unit) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            PersonalH1(title)
            PersonalMuted(subtitle)
        }
        MomentraSettingsAction(contentDescription = "Personal settings", onClick = onGear)
    }
}

@Composable
fun PersonalMuted(text: String) {
    Text(text, color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 14.sp)
}

@Composable
fun PersonalH2(text: String) {
    Text(
        text,
        color = MomentraTokens.Text,
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.Bold,
        fontSize = 20.sp,
        modifier = Modifier.padding(top = 16.dp, bottom = 8.dp),
    )
}

@Composable
fun PersonalFloatIllustration(id: String, desc: String?, modifier: Modifier = Modifier) {
    val reduce = rememberReduceMotion()
    val y = if (reduce) {
        0f
    } else {
        val inf = rememberInfiniteTransition(label = "float")
        inf.animateFloat(
            initialValue = 0f,
            targetValue = -6f,
            animationSpec = infiniteRepeatable(tween(2000, easing = LinearEasing), RepeatMode.Reverse),
            label = "floatY",
        ).value
    }
    val arrived = animateFloatAsState(
        targetValue = 1f,
        animationSpec = tween(if (reduce) 0 else 400, easing = FastOutSlowInEasing),
        label = "floatArrive",
    ).value
    MomentraIllustration(id, desc, modifier.offset(y = y.dp).alpha(arrived))
}

@Composable
fun PersonalCaptureStudioCard(
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(28.dp))
            .background(UnifiedObsidian.Raised)
            .padding(16.dp),
    ) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            PersonalFloatIllustration(
                id = "heart",
                desc = "Capture studio scene",
                Modifier.size(80.dp),
            )
            Column(Modifier.weight(1f).padding(start = 12.dp)) {
                Text(
                    "Little things count.",
                    color = MomentraTokens.Text,
                    fontFamily = PlusJakartaSans,
                    fontWeight = FontWeight.Bold,
                    fontSize = 28.sp,
                )
                Text(
                    "Capture your everyday moments into something worth remembering.",
                    color = MomentraTokens.Muted,
                    fontFamily = PlusJakartaSans,
                    fontSize = 14.sp,
                    lineHeight = 20.sp,
                )
            }
        }
    }
}

@Composable
fun PersonalCard(
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    MomentraContextCard(PersonalChrome, modifier = modifier, onClick = onClick, content = content)
}

@Composable
fun PersonalChipRow(
    labels: List<String>,
    selected: String,
    onSelect: (String) -> Unit,
) {
    MomentraContextChipRow(PersonalChrome, labels, selected, onSelect, verticalPadding = 8.dp)
}

@Composable
fun PersonalGhostButton(label: String, onClick: () -> Unit) {
    Box(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(UnifiedObsidian.Control)
            .clickable(onClick = onClick)
            .padding(vertical = 14.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(label, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
fun PersonalEmptyState(title: String, body: String, action: String, onAction: () -> Unit) {
    MomentraContextEmptyState(PersonalChrome, title, body, action, onAction) {
        Spacer(Modifier.height(8.dp))
        PersonalMuted(body)
    }
}

@Composable
fun PersonalProgressBar(progress: Float, modifier: Modifier = Modifier) {
    MomentraContextProgressBar(progress, fill = Color(0xFFA8E6C7), modifier = modifier, label = "progressBar")
}

@Composable
fun PersonalSheet(
    title: String,
    onClose: () -> Unit,
    scene: String? = null,
    footer: (@Composable () -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    MomentraContextSheet(
        chrome = PersonalChrome,
        title = title,
        onClose = onClose,
        scene = scene,
        footer = footer,
        imePad = true,
        illustration = scene?.let {
            {
                PersonalFloatIllustration(
                    it,
                    title,
                    Modifier
                        .width(105.dp)
                        .height(65.dp),
                )
            }
        },
        content = content,
    )
}

@Composable
fun PersonalField(label: String, value: String, onChange: (String) -> Unit, placeholder: String = "") {
    MomentraContextField(label, value, onChange, placeholder)
}

fun personalLocalDate(raw: String): java.time.LocalDate? {
    val text = raw.trim()
    if (text.isEmpty()) return null
    runCatching { return java.time.LocalDate.parse(text.take(10)) }
    val mdy = Regex("""^(\d{1,2})/(\d{1,2})/(\d{4})$""").matchEntire(text) ?: return null
    return runCatching {
        java.time.LocalDate.of(mdy.groupValues[3].toInt(), mdy.groupValues[1].toInt(), mdy.groupValues[2].toInt())
    }.getOrNull()
}

fun personalIsoLocalDate(raw: String): String? =
    personalLocalDate(raw)?.format(java.time.format.DateTimeFormatter.ISO_LOCAL_DATE)

fun personalOffsetDateTime(raw: String): String? {
    val text = raw.trim()
    if (text.isEmpty()) return null
    if (text.contains("T")) return text
    val day = personalIsoLocalDate(text) ?: return null
    return "${day}T00:00:00.000Z"
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PersonalDateRow(label: String, value: String, onChange: (String) -> Unit) {
    MomentraContextDateRow(
        chrome = PersonalChrome,
        label = label,
        value = personalIsoLocalDate(value) ?: value,
        onChange = onChange,
        display = personalIsoLocalDate(value) ?: value.ifBlank { "Choose" },
    )
}

@Composable
fun PersonalSelector(
    label: String,
    value: String,
    iconId: String = semanticIconFor(value),
    onClick: () -> Unit,
) {
    MomentraContextSelector(PersonalChrome, label, value, iconId, onClick)
}

@Composable
fun PersonalAmountChips(amount: String, onAmount: (String) -> Unit) {
    Row(
        Modifier
            .fillMaxWidth()
            .padding(vertical = 8.dp),
        horizontalArrangement = Arrangement.spacedBy(7.dp),
    ) {
        listOf(100, 200, 500, 1000).forEach { n ->
            Box(
                Modifier
                    .clip(RoundedCornerShape(14.dp))
                    .border(1.dp, UnifiedObsidian.Border, RoundedCornerShape(14.dp))
                    .background(UnifiedObsidian.Control)
                    .clickable {
                        val cur = amount.toDoubleOrNull() ?: 0.0
                        onAmount((cur + n).toString().removeSuffix(".0"))
                    }
                    .padding(horizontal = 12.dp, vertical = 8.dp),
            ) {
                Text("+$n", color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontSize = 12.sp, fontWeight = FontWeight.Bold)
            }
        }
        Box(
            Modifier
                .clip(RoundedCornerShape(14.dp))
                .border(1.dp, UnifiedObsidian.Border, RoundedCornerShape(14.dp))
                .background(UnifiedObsidian.Control)
                .clickable { onAmount("") }
                .padding(horizontal = 12.dp, vertical = 8.dp),
        ) {
            Text("Clear", color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 12.sp, fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
fun PersonalModeGrid(
    modes: List<Pair<String, String>>,
    selected: String,
    columns: Int,
    onMode: (String) -> Unit,
) {
    modes.chunked(columns).forEach { row ->
        Row(Modifier.fillMaxWidth().padding(bottom = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            row.forEach { (type, label) ->
                MomentraContextModeTile(
                    chrome = PersonalChrome,
                    label = label,
                    selected = type == selected,
                    iconId = qaCatalogueId(type),
                    onClick = { onMode(type) },
                    modifier = Modifier.weight(1f),
                )
            }
            repeat(columns - row.size) { Spacer(Modifier.weight(1f)) }
        }
    }
}

@Composable
fun PersonalAddAccountLink(label: String = "+ Add account", onClick: () -> Unit) {
    Text(
        label,
        color = MomentraTokens.Personal,
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.SemiBold,
        modifier = Modifier
            .clickable(onClick = onClick)
            .padding(vertical = 8.dp),
    )
}

@Composable
fun PersonalInlineError(text: String, onRetry: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 4.dp)
            .semantics { contentDescription = text },
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text(
            text,
            color = Color(0xFFFF9CAE),
            fontFamily = PlusJakartaSans,
            fontSize = 12.sp,
            modifier = Modifier.weight(1f, fill = false),
        )
        Text(
            "Retry",
            color = MomentraTokens.Personal,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.SemiBold,
            fontSize = 12.sp,
            modifier = Modifier
                .clickable(onClick = onRetry)
                .padding(vertical = 2.dp)
                .semantics { contentDescription = "Retry" },
        )
    }
}

@Composable
fun PersonalStatusBanner(text: String, tone: Color = MomentraTokens.Personal) {
    MomentraContextStatusBanner(text, tone)
}

fun personalSceneFor(title: String): String = when {
    title.contains("Money", true) || title.contains("Expense", true) || title.contains("Income", true) || title.contains("account", true) -> "money"
    title.contains("Workout", true) || title.contains("Fitness", true) -> "fitness"
    title.contains("Sleep", true) || title.contains("Recovery", true) || title.contains("Meditation", true) -> "moon"
    title.contains("Travel", true) || title.contains("Plan", true) || title.contains("Moment", true) -> "travel"
    title.contains("Mood", true) || title.contains("People", true) || title.contains("Connection", true) -> "heart"
    title.contains("Memory", true) || title.contains("Story", true) -> "book"
    else -> "sun"
}

fun qaCatalogueId(action: String): String = when (action) {
    "Expense" -> "quick-add-expense"
    "Income" -> "quick-add-income"
    "Transfer" -> "quick-add-transfer"
    "Save money" -> "quick-add-save-money"
    "Pay bill" -> "quick-add-pay-bill"
    "Refund" -> "quick-add-refund"
    "Investment" -> "quick-add-investment"
    "Add account" -> "semantic-wallet"
    "Adjust balance" -> "quick-add-adjust-balance"
    "Workout" -> "quick-add-workout"
    "Mood" -> "quick-add-mood"
    "Sleep" -> "quick-add-sleep"
    "Habit" -> "quick-add-habit"
    "Recovery" -> "quick-add-recovery"
    "Meditation" -> "quick-add-meditation"
    "Plan" -> "quick-add-plan"
    "Wishlist" -> "quick-add-wishlist"
    "New goal" -> "quick-add-new-goal"
    "Challenge" -> "quick-add-challenge"
    "Important date" -> "quick-add-important-date"
    "Experience" -> "quick-add-experience"
    "Memory" -> "quick-add-memory"
    "Connection" -> "quick-add-connection"
    "Learning" -> "quick-add-learning"
    "Milestone" -> "quick-add-milestone"
    "Reflection" -> "quick-add-reflection"
    "Gift" -> "semantic-wallet"
    "Travel" -> "quick-add-experience"
    "Hobby" -> "quick-add-learning"
    else -> "quick-add-expense"
}

val liveQaFamilies: List<Triple<String, String, List<String>>> =
    PersonalScreenCatalog.qaFamilies.map { fam ->
        if (fam.first == "Life & memories") {
            fam.copy(third = fam.third.filter { it !in setOf("Gift", "Travel", "Hobby") })
        } else fam
    }

fun qaFamilyIndex(type: String): Int =
    liveQaFamilies.indexOfFirst { type in it.third }.let { if (it < 0) 0 else it }

fun qaFamilyTitle(type: String): String = liveQaFamilies.getOrNull(qaFamilyIndex(type))?.first ?: type

fun qaFamilyScene(type: String): String = when (qaFamilyTitle(type)) {
    "Money" -> "money"
    "My day" -> "fitness"
    "Make a plan" -> "travel"
    "Life & memories" -> "book"
    else -> personalSceneFor(type)
}

fun qaModeLabel(type: String): String = when (type) {
    "Expense" -> "Spent"
    "Income" -> "Received"
    "Save money" -> "Saved"
    "Investment" -> "Invest"
    "Adjust balance" -> "Adjust"
    "Plan" -> "Commitment"
    "New goal" -> "Goal"
    else -> type
}

fun qaFamilyModes(type: String): List<Pair<String, String>> {
    val types = liveQaFamilies.getOrNull(qaFamilyIndex(type))?.third.orEmpty().filter { it != "Add account" }
    return types.map { it to qaModeLabel(it) }
}

fun qaModeColumns(type: String): Int = if (qaFamilyTitle(type) == "Money") 4 else 3

fun accountSelectorLabel(account: PersonalAccount?, hideBalances: Boolean): String {
    if (account == null) return ""
    if (hideBalances) return account.name
    val balance = account.balanceLabel?.takeIf { it.isNotBlank() }
    return if (balance != null) "${account.name} · $balance" else account.name
}

fun semanticIconFor(name: String): String {
    val key = name.lowercase()
    return when {
        key.contains("food") || key.contains("dining") || key.contains("restaurant") -> "semantic-utensils"
        key.contains("grocer") -> "semantic-basket"
        key.contains("coffee") -> "semantic-coffee"
        key.contains("transport") || key.contains("taxi") || key.contains("car") -> "semantic-car"
        key.contains("fuel") -> "semantic-fuel"
        key.contains("home") || key.contains("rent") || key.contains("house") -> "semantic-house"
        key.contains("health") || key.contains("medical") -> "semantic-heart"
        key.contains("shop") || key.contains("cloth") -> "semantic-shirt"
        key.contains("travel") || key.contains("flight") -> "semantic-plane"
        key.contains("entertain") || key.contains("movie") -> "semantic-film"
        key.contains("music") -> "semantic-music"
        key.contains("learn") || key.contains("book") || key.contains("educat") -> "semantic-book"
        key.contains("people") || key.contains("friend") || key.contains("family") -> "semantic-people"
        key.contains("work") || key.contains("salary") || key.contains("brief") -> "semantic-brief"
        key.contains("bank") -> "semantic-bank"
        key.contains("cash") -> "semantic-cash"
        key.contains("card") -> "semantic-card"
        key.contains("wallet") -> "semantic-wallet"
        key.contains("save") || key.contains("pig") -> "semantic-pig"
        key.contains("gift") -> "semantic-gift"
        key.contains("bill") || key.contains("receipt") || key.contains("subscription") || key.contains("inbox") -> "semantic-receipt"
        key.contains("invest") -> "semantic-chart"
        key.contains("walk") -> "semantic-walk"
        key.contains("run") || key.contains("fitness") || key.contains("gym") || key.contains("workout") -> "semantic-fitness"
        key.contains("sleep") || key.contains("bed") -> "semantic-bed"
        key.contains("moon") || key.contains("recovery") -> "semantic-moon"
        key.contains("mood") || key.contains("happy") || key.contains("calm") -> "semantic-heart"
        key.contains("calendar") || key.contains("plan") || key == "time" -> "semantic-calendar"
        key.contains("target") || key.contains("budget") || key.contains("goal") || key.contains("future") -> "semantic-target"
        key.contains("report") -> "semantic-report"
        key.contains("milestone") || key.contains("trophy") -> "semantic-trophy"
        key.contains("experience") -> "semantic-star"
        else -> "semantic-tag"
    }
}

fun personalSurfaceIcon(name: String): String {
    val key = name.lowercase()
    return when (key) {
        "wallet", "money", "mymoney", "accounts", "savings", "loans", "net worth", "connections" -> "semantic-wallet"
        "calendar", "time", "my time" -> "semantic-calendar"
        "workout", "fitness", "my fitness" -> "semantic-fitness"
        "sleep", "recovery", "my recovery" -> if (key == "sleep") "semantic-bed" else "semantic-moon"
        "growth", "learning", "my growth" -> "semantic-sprout"
        "people", "my people", "connection" -> "semantic-people"
        "experiences", "experience", "my experiences" -> "semantic-mountain"
        "future", "my future" -> "semantic-trophy"
        "target" -> "semantic-target"
        "receipt", "action center", "bills", "subscriptions", "money inbox" -> "semantic-receipt"
        "decision studio", "budgets", "investments" -> "semantic-target"
        "transactions", "expense" -> "quick-add-expense"
        "reports" -> "semantic-report"
        else -> {
            val mapped = semanticIconFor(name)
            if (mapped != "semantic-tag") mapped else qaCatalogueId(name).takeIf { name in liveQaFamilies.flatMap { it.third } } ?: "semantic-tag"
        }
    }
}

fun personalActivityIcon(row: PersonalActivityRow): String {
    val type = PersonalActivityFilters.typeOf(row)
    val hint = row.payload["subcategory"]
        ?: row.payload["lifeSubcategoryCode"]
        ?: row.payload["category"]
        ?: row.payload["lifeAreaCode"]
        ?: row.title
    val fromHint = semanticIconFor(hint)
    if (fromHint != "semantic-tag") return fromHint
    val fromType = personalSurfaceIcon(type)
    if (fromType != "semantic-tag") return fromType
    return qaCatalogueId(type)
}

@Composable
fun PersonalCompactAction(label: String, onClick: () -> Unit) {
    Box(
        Modifier
            .clip(RoundedCornerShape(12.dp))
            .background(UnifiedObsidian.Control)
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 10.dp)
            .semantics { contentDescription = label },
        contentAlignment = Alignment.Center,
    ) {
        Text(label, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
    }
}

@Composable
fun PersonalHistoryRow(
    title: String,
    meta: String,
    trailing: String,
    iconId: String,
    onClick: (() -> Unit)? = null,
) {
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(MomentraTokens.Card)
            .then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier)
            .padding(horizontal = 10.dp, vertical = 13.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        MomentraCatalogueIcon(iconId, title, MomentraTokens.Personal, size = 26.dp)
        Column(Modifier.weight(1f)) {
            Text(title, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
            Text(meta, color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 11.sp)
        }
        Text(trailing, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontSize = 13.sp)
    }
}

@Composable
fun PersonalMenuTile(
    title: String,
    iconId: String,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    Column(
        modifier
            .clip(RoundedCornerShape(16.dp))
            .background(MomentraTokens.Card)
            .clickable(onClick = onClick)
            .padding(14.dp)
            .semantics { contentDescription = title },
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        MomentraCatalogueIcon(iconId, title, MomentraTokens.Personal, size = 26.dp)
        Text(title, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 16.sp)
        PersonalGhostButton("Open", onClick)
    }
}

fun personalHistoryTrailing(row: PersonalActivityRow, hideBalances: Boolean): String {
    val amount = row.amountLabel
    if (!amount.isNullOrBlank() && amount != "—") return if (hideBalances && amount.any { it.isDigit() }) "••••" else amount
    val minutes = com.example.momentra.data.repository.PersonalPulseMapper.durationMinutes(row)
    if (minutes != null) return "$minutes min"
    return "›"
}

fun accountIconFor(account: PersonalAccount?): String = when (account?.type?.uppercase()) {
    "CASH" -> "semantic-cash"
    "CARD", "CREDIT" -> "semantic-card"
    "WALLET" -> "semantic-wallet"
    "INVESTMENT" -> "semantic-chart"
    else -> "semantic-bank"
}
