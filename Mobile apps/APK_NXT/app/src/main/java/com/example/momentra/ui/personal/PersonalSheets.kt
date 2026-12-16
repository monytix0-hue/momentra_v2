package com.example.momentra.ui.personal

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.repository.PersonalAccount
import com.example.momentra.ui.designsystem.MomentraCatalogueIcon
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.ZoneOffset

data class ExpenseDraft(
    val description: String = "",
    val amount: String = "",
    val categoryCode: String = "",
    val categoryLabel: String = "",
    val subcategoryCode: String = "",
    val subcategoryLabel: String = "",
    val accountId: String = "",
    val accountLabel: String = "",
    val date: String = LocalDate.now().toString(),
    val currency: String = "INR",
    val momentLink: String = "None",
    val notes: String = "",
    val moreOpen: Boolean = false,
)

data class GenericDraft(
    val type: String,
    val description: String = "",
    val amount: String = "",
    val accountId: String = "",
    val accountLabel: String = "",
    val toAccountId: String = "",
    val toAccountLabel: String = "",
    val category: String = "",
    val kind: String = "",
    val duration: String = "45",
    val intensity: String = "Moderate",
    val mood: String = "",
    val date: String = LocalDate.now().toString(),
    val notes: String = "",
    val extra: String = "",
    val bedtime: String = "22:30",
    val wake: String = "06:30",
    val quality: String = "Okay",
    val categoryLabel: String = "",
    val moreOpen: Boolean = false,
    val momentLink: String = "None",
)

enum class NestedPicker { None, Category, Subcategory, Account, ToAccount, Kind }

@Composable
fun PersonalExpenseSheet(
    draft: ExpenseDraft,
    categories: List<PersonalCategory>,
    accounts: List<PersonalAccount>,
    htmlVisual: Boolean,
    saving: Boolean,
    error: String?,
    successId: String?,
    nested: NestedPicker,
    hideBalances: Boolean = false,
    onDraft: (ExpenseDraft) -> Unit,
    onNested: (NestedPicker) -> Unit,
    onSubmit: () -> Unit,
    onClose: () -> Unit,
    onMode: (String) -> Unit = {},
    onAddAccount: () -> Unit = {},
) {
    val selectedAccount = accounts.firstOrNull { it.id == draft.accountId }
        ?: accounts.firstOrNull { it.name == draft.accountLabel }
    val accountValue = when {
        draft.accountLabel.isNotBlank() && draft.accountLabel != "Choose" -> draft.accountLabel
        else -> accountSelectorLabel(selectedAccount, hideBalances)
    }
    PersonalSheet(
        title = "Money",
        onClose = onClose,
        scene = "money",
        footer = {
            MomentraPrimaryButton(
                label = if (saving) "Saving…" else "Save Expense",
                enabled = !saving,
                loading = saving,
                onClick = onSubmit,
            )
        },
    ) {
        PersonalModeGrid(qaFamilyModes("Expense"), "Expense", 4, onMode)
        PersonalField(
            label = "What did you buy? (optional)",
            value = draft.description,
            onChange = { onDraft(draft.copy(description = it)) },
            placeholder = "Add a short description",
        )
        PersonalField(
            "Amount · ${draft.currency}",
            draft.amount,
            { onDraft(draft.copy(amount = it.filter { ch -> ch.isDigit() || ch == '.' })) },
        )
        PersonalAmountChips(draft.amount) { onDraft(draft.copy(amount = it)) }
        PersonalSelector(
            "Account",
            accountValue,
            iconId = accountIconFor(selectedAccount),
        ) { onNested(NestedPicker.Account) }
        PersonalAddAccountLink(onClick = onAddAccount)
        PersonalSelector("Category", draft.categoryLabel, iconId = semanticIconFor(draft.categoryLabel)) {
            onNested(NestedPicker.Category)
        }
        PersonalSelector("Subcategory", draft.subcategoryLabel, iconId = semanticIconFor(draft.subcategoryLabel)) {
            onNested(NestedPicker.Subcategory)
        }
        PersonalCard {
            Text("Compact impact", color = MomentraTokens.Personal, fontFamily = PlusJakartaSans, fontSize = 12.sp)
            Text(
                if (draft.amount.isBlank()) {
                    "Enter an amount to estimate impact."
                } else {
                    "This expense of ${draft.currency} ${draft.amount} will post only after the API confirms it."
                },
                color = MomentraTokens.Text,
                fontFamily = PlusJakartaSans,
                fontSize = 14.sp,
            )
        }
        PersonalWhenRow(draft.date) { onDraft(draft.copy(date = it)) }
        PersonalField("Date", draft.date, { onDraft(draft.copy(date = it)) })
        Text(
            if (draft.moreOpen) "More details ▾" else "More details ▸",
            color = MomentraTokens.Text,
            modifier = Modifier.clickable { onDraft(draft.copy(moreOpen = !draft.moreOpen)) }.padding(vertical = 8.dp),
        )
        if (draft.moreOpen) {
            PersonalField("Link to Moment", draft.momentLink, { onDraft(draft.copy(momentLink = it)) })
            PersonalField("Notes", draft.notes, { onDraft(draft.copy(notes = it)) })
        }
        error?.let { PersonalStatusBanner(it, MomentraTokens.Text) }
        if (successId != null) {
            PersonalStatusBanner("Saved · $successId")
        }
        if (htmlVisual) {
            Spacer(Modifier.height(4.dp))
        }
        Spacer(Modifier.height(8.dp))
    }

    when (nested) {
        NestedPicker.Category -> PickerSheet("Choose category", categories.map { it.label }, draft.categoryLabel, { label ->
            val cat = categories.first { it.label == label }
            onDraft(draft.copy(categoryCode = cat.code, categoryLabel = cat.label, subcategoryCode = "", subcategoryLabel = ""))
            onNested(NestedPicker.None)
        }, { onNested(NestedPicker.None) })
        NestedPicker.Subcategory -> {
            val subs = categories.firstOrNull { it.code == draft.categoryCode }?.subcategories.orEmpty()
            PickerSheet("Choose subcategory", subs.map { it.label }, draft.subcategoryLabel, { label ->
                val sub = subs.first { it.label == label }
                onDraft(draft.copy(subcategoryCode = sub.code, subcategoryLabel = sub.label))
                onNested(NestedPicker.None)
            }, { onNested(NestedPicker.None) })
        }
        NestedPicker.Account -> PickerSheet(
            "Choose account",
            accounts.map { accountSelectorLabel(it, hideBalances).ifBlank { it.name } }.ifEmpty { listOf("No eligible account") },
            accountValue,
            { label ->
                val acc = accounts.firstOrNull {
                    accountSelectorLabel(it, hideBalances) == label || it.name == label
                }
                onDraft(
                    draft.copy(
                        accountId = acc?.id.orEmpty(),
                        accountLabel = accountSelectorLabel(acc, hideBalances).ifBlank { label },
                        currency = acc?.currency ?: draft.currency,
                    ),
                )
                onNested(NestedPicker.None)
            },
            { onNested(NestedPicker.None) },
            createLabel = "+ Add account",
            onCreate = {
                onNested(NestedPicker.None)
                onAddAccount()
            },
        )
        else -> Unit
    }
}

@Composable
fun PickerSheet(
    title: String,
    items: List<String>,
    current: String,
    onChoose: (String) -> Unit,
    onClose: () -> Unit,
    createLabel: String? = null,
    onCreate: (() -> Unit)? = null,
) {
    var q by remember { mutableStateOf("") }
    val shown = items.filter { it.contains(q, true) }
    PersonalSheet(title, onClose) {
        PersonalField("Search", q, { q = it }, "Search")
        shown.chunked(3).forEach { row ->
            Row(Modifier.fillMaxWidth().padding(bottom = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                row.forEach { item ->
                    val on = item == current || current.startsWith("$item ·") || item.startsWith("$current")
                    Column(
                        Modifier
                            .weight(1f)
                            .heightIn(min = 74.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .border(if (on) 2.dp else 1.dp, if (on) MomentraTokens.Personal else Color(0xFF304D64), RoundedCornerShape(14.dp))
                            .background(if (on) Color(0xFF193B50) else Color(0xFF223346))
                            .clickable { onChoose(item) }
                            .padding(8.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center,
                    ) {
                        MomentraCatalogueIcon(semanticIconFor(item), item, MomentraTokens.Personal, size = 22.dp)
                        Text(
                            item,
                            color = MomentraTokens.Text,
                            fontFamily = PlusJakartaSans,
                            fontSize = 11.sp,
                        )
                    }
                }
                repeat(3 - row.size) { Spacer(Modifier.weight(1f)) }
            }
        }
        if (createLabel != null && onCreate != null) {
            PersonalAddAccountLink(createLabel, onCreate)
        }
    }
}

@Composable
fun PersonalGenericQaSheet(
    draft: GenericDraft,
    accounts: List<PersonalAccount>,
    htmlVisual: Boolean,
    saving: Boolean,
    error: String?,
    successId: String?,
    gatedReason: String?,
    nested: NestedPicker,
    hideBalances: Boolean = false,
    onDraft: (GenericDraft) -> Unit,
    onNested: (NestedPicker) -> Unit,
    onSubmit: () -> Unit,
    onClose: () -> Unit,
    onMode: (String) -> Unit = {},
    onAddAccount: () -> Unit = {},
) {
    val financial = draft.type in setOf("Income", "Transfer", "Save money", "Pay bill", "Refund", "Investment", "Adjust balance", "Gift")
    val fitness = draft.type in setOf("Workout", "Recovery", "Sleep", "Learning", "Meditation")
    val familyTitle = qaFamilyTitle(draft.type)
    val selectedAccount = accounts.firstOrNull { it.id == draft.accountId }
        ?: accounts.firstOrNull { it.name == draft.accountLabel }
    val toAccount = accounts.firstOrNull { it.id == draft.toAccountId }
        ?: accounts.firstOrNull { it.name == draft.toAccountLabel }
    val currency = selectedAccount?.currency ?: "INR"
    PersonalSheet(
        title = familyTitle,
        onClose = onClose,
        scene = qaFamilyScene(draft.type),
        footer = {
            MomentraPrimaryButton(
                label = if (saving) "Saving…" else "Save ${draft.type}",
                enabled = !saving,
                loading = saving,
                onClick = onSubmit,
            )
        },
    ) {
        PersonalModeGrid(qaFamilyModes(draft.type), draft.type, qaModeColumns(draft.type), onMode)
        val descLabel = when (draft.type) {
            "Income" -> "Income source"
            "Transfer" -> "Transfer note (optional)"
            "Workout" -> "Workout name (optional)"
            "Mood" -> "A note about your mood (optional)"
            "Sleep" -> "Sleep note (optional)"
            "Habit" -> "Which habit?"
            "Plan" -> "What are you planning?"
            "Experience" -> "What did you experience?"
            "Memory" -> "Give your memory a name"
            "Connection" -> "Who did you spend time with?"
            "Learning" -> "What did you learn?"
            "Milestone" -> "What did you achieve?"
            "Reflection" -> "What is on your mind?"
            else -> "Give it a name"
        }
        PersonalField(descLabel, draft.description, { onDraft(draft.copy(description = it)) })
        if (financial) {
            PersonalField("Amount · $currency", draft.amount, { onDraft(draft.copy(amount = it.filter { ch -> ch.isDigit() || ch == '.' })) })
            PersonalAmountChips(draft.amount) { onDraft(draft.copy(amount = it)) }
            PersonalSelector(
                if (draft.type == "Income") "Received into" else "Account",
                draft.accountLabel.ifBlank { accountSelectorLabel(selectedAccount, hideBalances) },
                iconId = accountIconFor(selectedAccount),
            ) { onNested(NestedPicker.Account) }
            PersonalAddAccountLink(onClick = onAddAccount)
            if (draft.type == "Transfer") {
                PersonalSelector(
                    "To account",
                    draft.toAccountLabel.ifBlank { accountSelectorLabel(toAccount, hideBalances) },
                    iconId = accountIconFor(toAccount),
                ) { onNested(NestedPicker.ToAccount) }
                PersonalAddAccountLink("+ Add destination") { onAddAccount() }
            }
            if (draft.type in setOf("Pay bill", "Gift")) {
                PersonalSelector("Category", draft.categoryLabel.ifBlank { draft.category }, iconId = semanticIconFor(draft.categoryLabel.ifBlank { draft.category })) {
                    onNested(NestedPicker.Category)
                }
            }
            if (draft.type == "Save money") {
                PersonalSelector("Saving towards", draft.extra.ifBlank { "Choose" }, iconId = "semantic-pig") { }
            }
        }
        if (draft.type == "Sleep") {
            PersonalField("Bedtime", draft.bedtime, { onDraft(draft.copy(bedtime = it)) })
            PersonalField("Wake time", draft.wake, { onDraft(draft.copy(wake = it)) })
            PersonalSelector("Quality", draft.quality, iconId = "semantic-moon") { onNested(NestedPicker.Kind) }
        } else if (fitness) {
            val kinds = when (draft.type) {
                "Workout" -> listOf("Strength", "Walking", "Running", "Cycling", "Yoga", "Other")
                "Learning" -> listOf("Reading", "Course", "Practice")
                else -> listOf("Rest", "Meditation", "Stretching")
            }
            PersonalSelector("Activity type", draft.kind.ifBlank { kinds.first() }, iconId = semanticIconFor(draft.kind.ifBlank { kinds.first() })) {
                onNested(NestedPicker.Kind)
            }
            PersonalField("Duration (minutes)", draft.duration, { onDraft(draft.copy(duration = it.filter { ch -> ch.isDigit() })) })
            if (draft.type == "Workout") {
                PersonalChipRow(listOf("Light", "Moderate", "Intense"), draft.intensity) { onDraft(draft.copy(intensity = it)) }
            }
        }
        if (draft.type == "Mood") {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
                listOf("Happy", "Calm", "Focused", "Neutral", "Low").forEach { mood ->
                    val on = draft.mood == mood || (draft.mood.isBlank() && mood == "Calm")
                    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.clickable { onDraft(draft.copy(mood = mood)) }) {
                        Box(
                            Modifier
                                .size(44.dp)
                                .clip(CircleShape)
                                .border(if (on) 2.dp else 1.dp, if (on) MomentraTokens.Personal else Color(0xFF304D64), CircleShape)
                                .background(if (on) Color(0xFF193B50) else Color(0xFF223346)),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(mood.take(1), color = if (on) MomentraTokens.Personal else MomentraTokens.Text, fontWeight = FontWeight.Bold)
                        }
                        Text(mood, color = MomentraTokens.Muted, fontSize = 11.sp)
                    }
                }
            }
        } else if (draft.type == "Reflection") {
            PersonalChipRow(listOf("Happy", "Calm", "Focused", "Neutral", "Low"), draft.mood.ifBlank { "Calm" }) {
                onDraft(draft.copy(mood = it))
            }
        }
        if (draft.type in setOf("Experience", "Memory", "Connection", "Learning", "Milestone", "Reflection", "Habit", "Plan", "Challenge", "Important date")) {
            PersonalSelector("Category", draft.categoryLabel, iconId = semanticIconFor(draft.categoryLabel)) { onNested(NestedPicker.Category) }
        }
        if (draft.type == "Habit") {
            PersonalSelector("Frequency", draft.extra.ifBlank { "Daily" }) { }
            PersonalSelector("Completion", draft.kind.ifBlank { "Completed" }) { }
        }
        if (draft.type in setOf("Plan", "Important date", "Challenge", "New goal")) {
            PersonalField("Time (optional)", draft.extra, { onDraft(draft.copy(extra = it)) })
            PersonalField("Target / duration (optional)", draft.duration, { onDraft(draft.copy(duration = it.filter { ch -> ch.isDigit() })) })
        }
        if (draft.type == "Important date") {
            PersonalSelector("Repeat", draft.kind.ifBlank { "Every year" }) { }
        }
        if (draft.type == "Plan") {
            PersonalSelector("Reminder", draft.kind.ifBlank { "None" }) { }
        }
        if (draft.type in setOf("New goal", "Challenge")) {
            PersonalSelector("Target unit", draft.intensity.ifBlank { "Sessions" }) { }
        }
        if (draft.type == "Memory") {
            PersonalMuted("Photo stays local until a media command is mounted.")
        }
        if (!financial && !fitness && draft.type != "Mood" && draft.type != "Reflection") {
            PersonalField("Details", draft.notes, { onDraft(draft.copy(notes = it)) }, "Optional details")
        }
        PersonalWhenRow(draft.date) { onDraft(draft.copy(date = it)) }
        PersonalField("Date", draft.date, { onDraft(draft.copy(date = it)) })
        Text(
            if (draft.moreOpen) "More details ▾" else "More details ▸",
            color = MomentraTokens.Text,
            modifier = Modifier.clickable { onDraft(draft.copy(moreOpen = !draft.moreOpen)) }.padding(vertical = 8.dp),
        )
        if (draft.moreOpen) {
            PersonalField("Link to Moment", draft.momentLink, { onDraft(draft.copy(momentLink = it)) })
            PersonalField("Notes", draft.notes, { onDraft(draft.copy(notes = it)) })
        }
        gatedReason?.let { PersonalStatusBanner(it) }
        error?.let { PersonalStatusBanner(it) }
        successId?.let { PersonalStatusBanner("Saved · $it") }
        if (htmlVisual) Spacer(Modifier.height(4.dp))
    }
    when (nested) {
        NestedPicker.Account -> PickerSheet(
            "Choose account",
            accounts.map { accountSelectorLabel(it, hideBalances).ifBlank { it.name } }.ifEmpty { listOf("No eligible account") },
            draft.accountLabel,
            { name ->
                val acc = accounts.firstOrNull { accountSelectorLabel(it, hideBalances) == name || it.name == name }
                onDraft(draft.copy(accountId = acc?.id.orEmpty(), accountLabel = accountSelectorLabel(acc, hideBalances).ifBlank { name }))
                onNested(NestedPicker.None)
            },
            { onNested(NestedPicker.None) },
            createLabel = "+ Add account",
            onCreate = {
                onNested(NestedPicker.None)
                onAddAccount()
            },
        )
        NestedPicker.ToAccount -> PickerSheet(
            "Choose account",
            accounts.map { accountSelectorLabel(it, hideBalances).ifBlank { it.name } }.ifEmpty { listOf("No eligible account") },
            draft.toAccountLabel,
            { name ->
                val acc = accounts.firstOrNull { accountSelectorLabel(it, hideBalances) == name || it.name == name }
                onDraft(draft.copy(toAccountId = acc?.id.orEmpty(), toAccountLabel = accountSelectorLabel(acc, hideBalances).ifBlank { name }))
                onNested(NestedPicker.None)
            },
            { onNested(NestedPicker.None) },
            createLabel = "+ Add destination",
            onCreate = {
                onNested(NestedPicker.None)
                onAddAccount()
            },
        )
        NestedPicker.Category -> PickerSheet(
            "Choose category",
            listOf("Home", "Health", "People", "Growth", "Experiences", "Future", "Other", "Personal", "Travel", "Fitness", "Learning", "Work"),
            draft.categoryLabel,
            { onDraft(draft.copy(categoryLabel = it, category = it)); onNested(NestedPicker.None) },
            { onNested(NestedPicker.None) },
        )
        NestedPicker.Kind -> {
            val kinds = when (draft.type) {
                "Workout" -> listOf("Strength", "Walking", "Running", "Cycling", "Yoga", "Other")
                "Sleep" -> listOf("Good", "Okay", "Poor", "Great")
                "Learning" -> listOf("Reading", "Course", "Practice")
                else -> listOf("Rest", "Meditation", "Stretching")
            }
            PickerSheet(
                if (draft.type == "Sleep") "Choose quality" else "Choose activity",
                kinds,
                if (draft.type == "Sleep") draft.quality else draft.kind,
                {
                    if (draft.type == "Sleep") onDraft(draft.copy(quality = it)) else onDraft(draft.copy(kind = it))
                    onNested(NestedPicker.None)
                },
                { onNested(NestedPicker.None) },
            )
        }
        else -> Unit
    }
}

@Composable
fun PersonalAddAccountSheet(
    name: String,
    type: String,
    opening: String,
    currency: String,
    saving: Boolean,
    error: String?,
    successId: String?,
    onName: (String) -> Unit,
    onType: (String) -> Unit,
    onOpening: (String) -> Unit,
    onCurrency: (String) -> Unit,
    onSubmit: () -> Unit,
    onClose: () -> Unit,
) {
    PersonalSheet(
        title = "A place for your money",
        onClose = onClose,
        scene = "money",
        footer = {
            MomentraPrimaryButton(
                if (saving) "Saving…" else "Add account",
                enabled = !saving,
                loading = saving,
                onClick = onSubmit,
            )
        },
    ) {
        PersonalMuted("Types include Bank, Cash, Credit card, Wallet, Investment, Loan, Savings, Other.")
        PersonalChipRow(
            listOf("BANK", "CASH", "CARD", "WALLET", "INVESTMENT", "LOAN", "OTHER"),
            type,
            onType,
        )
        PersonalField("Name", name, onName)
        PersonalField("Opening balance", opening, onOpening)
        if (type == "CARD") PersonalField("Credit limit", opening, onOpening)
        PersonalChipRow(listOf("INR", "USD", "JPY"), currency, onCurrency)
        PersonalMuted("Opening balance is captured on the sheet. Live create schema currently persists type, name and currency.")
        error?.let { PersonalStatusBanner(it) }
        successId?.let { PersonalStatusBanner("Saved · $it") }
    }
}

@Composable
fun PersonalWishlistSheet(
    wish: String,
    cost: String,
    saved: String,
    months: String,
    target: String,
    onWish: (String) -> Unit,
    onCost: (String) -> Unit,
    onSaved: (String) -> Unit,
    onMonths: (String) -> Unit,
    onTarget: (String) -> Unit,
    onSave: () -> Unit,
    onClose: () -> Unit,
    onMode: (String) -> Unit = {},
) {
    PersonalSheet(
        title = "Make a plan",
        onClose = onClose,
        scene = "travel",
        footer = {
            MomentraPrimaryButton("Save wishlist", onClick = onSave)
        },
    ) {
        PersonalModeGrid(qaFamilyModes("Wishlist"), "Wishlist", 3, onMode)
        PersonalField("What would you love to do?", wish, onWish)
        PersonalField("Estimated cost", cost, onCost)
        PersonalField("Already saved", saved, onSaved)
        PersonalField("Months to target", months, onMonths)
        PersonalField("Target date", target, onTarget)
        PersonalMuted("Wishlist has no verified Personal command. The wish stays on this device until a route is approved.")
    }
}

@Composable
private fun PersonalWhenRow(date: String, onDate: (String) -> Unit) {
    PersonalMuted("When")
    PersonalChipRow(
        listOf("Today", "Yesterday", "Custom"),
        when {
            date == LocalDate.now().toString() -> "Today"
            date == LocalDate.now().minusDays(1).toString() -> "Yesterday"
            else -> "Custom"
        },
    ) { chip ->
        val next = when (chip) {
            "Today" -> LocalDate.now().toString()
            "Yesterday" -> LocalDate.now().minusDays(1).toString()
            else -> date
        }
        onDate(next)
    }
}

fun isoDate(date: String): String =
    runCatching {
        LocalDate.parse(date)
            .atStartOfDay()
            .atOffset(ZoneOffset.UTC)
            .format(java.time.format.DateTimeFormatter.ISO_OFFSET_DATE_TIME)
    }.getOrElse { OffsetDateTime.now().format(java.time.format.DateTimeFormatter.ISO_OFFSET_DATE_TIME) }

fun amountOk(amount: String, allowZero: Boolean): Boolean {
    if (!amount.matches(Regex("""^\d+(\.\d{1,4})?$"""))) return false
    val n = amount.toDoubleOrNull() ?: return false
    return if (allowZero) n >= 0 else n > 0
}

fun accountUuidOk(accountId: String?): Boolean = !accountId.isNullOrBlank() && accountId.length >= 32
