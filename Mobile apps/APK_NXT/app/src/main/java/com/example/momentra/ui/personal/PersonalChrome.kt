package com.example.momentra.ui.personal

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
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
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.unit.max
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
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
import com.example.momentra.ui.designsystem.MomentraFieldLabel
import com.example.momentra.ui.designsystem.MomentraIllustration
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSettingsAction
import com.example.momentra.ui.designsystem.MomentraTextInput
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans

private val SheetFill = Color(0xFF101B2B)
private val QaChoiceFill = Color(0xFF223346)
private val QaChoiceOnFill = Color(0xFF193B50)
private val SheetScrim = Color(0x99000000)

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
        modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 4.dp, vertical = 8.dp),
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
    MomentraIllustration(id, desc, modifier.offset(y = y.dp))
}

@Composable
fun PersonalCard(
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    Column(
        modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(MomentraTokens.Sheet)
            .then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier)
            .padding(14.dp),
        content = content,
    )
}

@Composable
fun PersonalChipRow(
    labels: List<String>,
    selected: String,
    onSelect: (String) -> Unit,
) {
    Row(
        Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState())
            .padding(vertical = 8.dp),
        horizontalArrangement = Arrangement.spacedBy(7.dp),
    ) {
        labels.forEach { label ->
            val on = label == selected
            Box(
                Modifier
                    .clip(RoundedCornerShape(12.dp))
                    .background(if (on) MomentraTokens.Personal else MomentraTokens.Card)
                    .clickable { onSelect(label) }
                    .padding(horizontal = 12.dp, vertical = 8.dp)
                    .semantics { contentDescription = label },
            ) {
                Text(
                    label,
                    color = if (on) MomentraTokens.InkOnAccent else MomentraTokens.Text,
                    fontFamily = PlusJakartaSans,
                    fontSize = 12.sp,
                )
            }
        }
    }
}

@Composable
fun PersonalGhostButton(label: String, onClick: () -> Unit) {
    Box(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(MomentraTokens.Card)
            .clickable(onClick = onClick)
            .padding(vertical = 14.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(label, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
fun PersonalEmptyState(title: String, body: String, action: String, onAction: () -> Unit) {
    PersonalCard {
        Text(title, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 18.sp)
        Spacer(Modifier.height(8.dp))
        PersonalMuted(body)
        Spacer(Modifier.height(12.dp))
        MomentraPrimaryButton(label = action, onClick = onAction)
    }
}

@Composable
fun PersonalProgressBar(progress: Float, modifier: Modifier = Modifier) {
    val reduce = rememberReduceMotion()
    val shown by androidx.compose.animation.core.animateFloatAsState(
        targetValue = progress.coerceIn(0f, 1f),
        animationSpec = if (reduce) {
            androidx.compose.animation.core.snap()
        } else {
            androidx.compose.animation.core.tween(400)
        },
        label = "progressBar",
    )
    Box(
        modifier
            .fillMaxWidth()
            .height(6.dp)
            .clip(RoundedCornerShape(99.dp))
            .background(Color(0xFF285853)),
    ) {
        Box(
            Modifier
                .fillMaxWidth(shown)
                .height(6.dp)
                .clip(RoundedCornerShape(99.dp))
                .background(Color(0xFFA8E6C7)),
        )
    }
}

@Composable
fun PersonalSheet(
    title: String,
    onClose: () -> Unit,
    scene: String? = null,
    footer: (@Composable () -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    Dialog(
        onDismissRequest = onClose,
        properties = DialogProperties(
            usePlatformDefaultWidth = false,
            decorFitsSystemWindows = false,
        ),
    ) {
        Box(
            Modifier
                .fillMaxSize()
                .background(SheetScrim)
                .clickable(onClick = onClose),
        ) {
            val reportedNav = WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()
            // Dialog windows often report 0 even when the gesture bar still covers the footer.
            val navBottom = max(reportedNav, 48.dp)
            Column(
                Modifier
                    .align(Alignment.BottomCenter)
                    .fillMaxWidth()
                    .fillMaxHeight(0.88f)
                    .clip(RoundedCornerShape(topStart = 26.dp, topEnd = 26.dp))
                    .background(SheetFill)
                    .clickable(enabled = false, onClick = {})
                    .padding(bottom = navBottom),
            ) {
                Column(
                    Modifier
                        .fillMaxWidth()
                        .background(SheetFill)
                        .padding(horizontal = 16.dp, vertical = 12.dp),
                ) {
                    Box(
                        Modifier
                            .align(Alignment.CenterHorizontally)
                            .width(38.dp)
                            .height(4.dp)
                            .clip(RoundedCornerShape(9.dp))
                            .background(Color(0xFF526B80)),
                    )
                    Spacer(Modifier.height(8.dp))
                    Row(
                        Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(Modifier.weight(1f)) {
                            Text(
                                "PERSONAL / MOMENTRA",
                                color = MomentraTokens.Muted,
                                fontFamily = PlusJakartaSans,
                                fontSize = 11.sp,
                            )
                            Text(
                                title,
                                color = MomentraTokens.Text,
                                fontFamily = PlusJakartaSans,
                                fontWeight = FontWeight.SemiBold,
                                fontSize = 20.sp,
                            )
                        }
                        if (scene != null) {
                            PersonalFloatIllustration(
                                scene,
                                title,
                                Modifier
                                    .width(105.dp)
                                    .height(65.dp),
                            )
                        }
                        Box(
                            Modifier
                                .size(36.dp)
                                .clip(CircleShape)
                                .border(1.dp, Color(0xFF304D64), CircleShape)
                                .background(Color(0xFF19354B))
                                .clickable(onClick = onClose)
                                .semantics { contentDescription = "Close" },
                            contentAlignment = Alignment.Center,
                        ) {
                            Text("✕", color = MomentraTokens.Text, fontSize = 16.sp, fontFamily = PlusJakartaSans)
                        }
                    }
                }
                Column(
                    Modifier
                        .weight(1f)
                        .fillMaxWidth()
                        .verticalScroll(rememberScrollState())
                        .padding(horizontal = 18.dp, vertical = 8.dp),
                    content = content,
                )
                if (footer != null) {
                    Box(
                        Modifier
                            .fillMaxWidth()
                            .background(SheetFill)
                            .padding(horizontal = 18.dp, vertical = 12.dp),
                    ) {
                        footer()
                    }
                }
            }
        }
    }
}

@Composable
fun PersonalField(label: String, value: String, onChange: (String) -> Unit, placeholder: String = "") {
    Column(Modifier.fillMaxWidth().padding(vertical = 6.dp)) {
        MomentraFieldLabel(label)
        MomentraTextInput(value = value, onValueChange = onChange, placeholder = placeholder)
    }
}

@Composable
fun PersonalSelector(
    label: String,
    value: String,
    iconId: String = semanticIconFor(value),
    onClick: () -> Unit,
) {
    Column(Modifier.fillMaxWidth().padding(vertical = 6.dp)) {
        MomentraFieldLabel(label)
        Row(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .border(1.dp, Color(0xFF304D64), RoundedCornerShape(14.dp))
                .background(Color(0xFF19354B))
                .clickable(onClick = onClick)
                .padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            MomentraCatalogueIcon(iconId, label, MomentraTokens.Personal, size = 22.dp)
            Text(
                value.ifBlank { "Choose" },
                color = MomentraTokens.Text,
                fontFamily = PlusJakartaSans,
                modifier = Modifier.weight(1f),
            )
            Text("›", color = MomentraTokens.Muted, fontSize = 18.sp)
        }
    }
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
                    .border(1.dp, Color(0xFF304D64), RoundedCornerShape(14.dp))
                    .background(Color(0xFF19354B))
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
                .border(1.dp, Color(0xFF304D64), RoundedCornerShape(14.dp))
                .background(Color(0xFF19354B))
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
                val on = type == selected
                Column(
                    Modifier
                        .weight(1f)
                        .heightIn(min = 58.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .border(if (on) 2.dp else 1.dp, if (on) MomentraTokens.Personal else Color(0xFF304D64), RoundedCornerShape(14.dp))
                        .background(if (on) QaChoiceOnFill else QaChoiceFill)
                        .clickable { onMode(type) }
                        .padding(vertical = 8.dp, horizontal = 4.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center,
                ) {
                    MomentraCatalogueIcon(
                        qaCatalogueId(type),
                        label,
                        if (on) MomentraTokens.Personal else MomentraTokens.Text,
                        size = 22.dp,
                    )
                    Text(
                        label,
                        color = if (on) MomentraTokens.Personal else MomentraTokens.Text,
                        fontFamily = PlusJakartaSans,
                        fontSize = 11.sp,
                    )
                }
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
fun PersonalStatusBanner(text: String, tone: Color = MomentraTokens.Personal) {
    Text(
        text,
        color = tone,
        fontFamily = PlusJakartaSans,
        fontSize = 12.sp,
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 6.dp),
    )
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
        key.contains("bill") || key.contains("receipt") -> "semantic-receipt"
        key.contains("invest") -> "semantic-chart"
        key.contains("walk") -> "semantic-walk"
        key.contains("run") || key.contains("fitness") || key.contains("gym") || key.contains("workout") -> "semantic-fitness"
        key.contains("sleep") || key.contains("bed") -> "semantic-bed"
        key.contains("moon") -> "semantic-moon"
        key.contains("mood") || key.contains("happy") || key.contains("calm") -> "semantic-heart"
        else -> "semantic-tag"
    }
}

fun accountIconFor(account: PersonalAccount?): String = when (account?.type?.uppercase()) {
    "CASH" -> "semantic-cash"
    "CARD", "CREDIT" -> "semantic-card"
    "WALLET" -> "semantic-wallet"
    "INVESTMENT" -> "semantic-chart"
    else -> "semantic-bank"
}
