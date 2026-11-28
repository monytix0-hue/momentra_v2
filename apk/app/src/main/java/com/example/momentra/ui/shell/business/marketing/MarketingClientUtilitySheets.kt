package com.example.momentra.ui.shell.business.marketing

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingDocumentDto
import com.example.momentra.data.api.OperatingProjectionDto
import com.example.momentra.data.repository.BusinessSliceRepository
import com.example.momentra.ui.shell.business.shared.OperatingLovKind
import com.example.momentra.ui.shell.business.shared.OperatingSheetTheme
import com.example.momentra.ui.shell.business.shared.buildMarketingClientLovOptions
import com.example.momentra.ui.theme.PlusJakartaSans
import java.math.BigDecimal

/** Pure helpers for the Client utilities (Hold `5:32661` · Transfer `5:32839` · Reprint `5:32929`). */
object MarketingClientUtilities {
    const val HOLD = "HOLD"
    const val TRANSFER = "TRANSFER"
    const val REPRINT = "REPRINT"

    fun isUtility(code: String?): Boolean = code?.trim()?.uppercase() in setOf(HOLD, TRANSFER, REPRINT)

    private fun isHoldRow(a: OperatingActivityDto) = a.title.startsWith("Campaign hold", true)
    private fun isResumeRow(a: OperatingActivityDto) = a.title.startsWith("Campaign resumed", true)

    /** Latest hold/resume row wins — server is still the authority (`holdStatus` errors). */
    fun isHeld(activity: List<OperatingActivityDto>): Boolean =
        activity.filter { isHoldRow(it) || isResumeRow(it) }.maxByOrNull { it.occurredAt }?.let { isHoldRow(it) } ?: false

    fun holdSlip(activity: List<OperatingActivityDto>): String = "CH-${activity.count { isHoldRow(it) } + 1}"

    fun transferSlip(activity: List<OperatingActivityDto>): String =
        "TRF-${(activity.count { it.title.startsWith("Budget transfer", true) } + 1).toString().padStart(3, '0')}"

    fun validateHold(reason: String, resume: Boolean): Map<String, String> =
        if (!resume && reason.isBlank()) mapOf("reason" to "Add a reason for the hold.") else emptyMap()

    fun validateTransfer(from: String, to: String, amount: String): Map<String, String> = buildMap {
        if (from.isBlank() || to.isBlank()) put("channel", "Choose the channels for this allocation.")
        else if (from.trim().equals(to.trim(), true)) put("channelMoves", "A channel transfer must net to zero.")
        val a = MarketingClientDrafts.cleanAmount(amount)?.toBigDecimalOrNull()
        if (a == null || a.signum() <= 0) put("amount", "Transfer amount must be more than 0.")
    }

    /** Plain-text duplicate the device shares/prints — same number, same GST split. */
    fun reprintText(doc: OperatingDocumentDto, reason: String): String = buildString {
        appendLine("TAX INVOICE · DUPLICATE COPY")
        appendLine("No. ${doc.documentNumber} · ${doc.issuedAt.take(10)}")
        doc.seller.name?.let { appendLine("From: $it${doc.seller.gstin?.let { g -> " · GSTIN $g" }.orEmpty()}") }
        doc.buyer.name?.let { appendLine("To: $it${doc.buyer.gstin?.let { g -> " · GSTIN $g" }.orEmpty()}") }
        doc.lines.forEach { l ->
            appendLine("• ${l.itemName} ×${l.quantity ?: "1"} · ${MarketingClientDrafts.formatInr(l.unitPrice)}${l.gstRate?.let { " · GST $it%" }.orEmpty()}")
        }
        doc.tax?.let { t ->
            if (!t.igst.isNullOrBlank() && t.igst != "0") appendLine("IGST ${MarketingClientDrafts.formatInr(t.igst)}")
            if (!t.cgst.isNullOrBlank() && t.cgst != "0") appendLine("CGST ${MarketingClientDrafts.formatInr(t.cgst)} · SGST ${MarketingClientDrafts.formatInr(t.sgst)}")
        }
        appendLine("Total ${MarketingClientDrafts.formatInr(doc.totals?.grandTotal ?: doc.grandTotal)}")
        appendLine("Reprint reason: $reason")
        append(MarketingClientQuickAddCopy.REPRINT_STICKY)
    }
}

@Composable
fun MarketingClientHoldSheet(
    model: OperatingProjectionDto,
    theme: OperatingSheetTheme,
    serverErrors: Map<String, String>,
    idempotencyKey: String,
    onDirtyChange: (Boolean) -> Unit,
    onSubmit: (MarketingEventDraft) -> Unit,
    onClose: () -> Unit,
    /** OWN (`5:41750`): real write, read-only held lines, "no spend while held" copy, no SAC / GST. */
    variant: MarketingVariant = MarketingVariant.CLIENT,
) {
    val own = variant.isOwn
    val held = remember(model) { MarketingClientUtilities.isHeld(model.activity) }
    val slip = remember(model) { MarketingClientUtilities.holdSlip(model.activity) }
    val activities = remember(model) { buildMarketingClientLovOptions(OperatingLovKind.OPEN_ACTIVITIES, model) }
    var reason by remember { mutableStateOf("") }
    var heldBy by remember { mutableStateOf("") }
    var notify by remember { mutableStateOf(if (own) MarketingOwnQuickAddCopy.HOLD_NOTIFY.first() else "Account lead") }
    var linkedId by remember { mutableStateOf<String?>(null) }
    var linkedLabel by remember { mutableStateOf("") }
    var errors by remember(serverErrors) { mutableStateOf(serverErrors) }
    LaunchedEffect(reason, heldBy, linkedId) { onDirtyChange(reason.isNotBlank() || heldBy.isNotBlank() || linkedId != null) }

    Column(
        Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = 18.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        MkSheetHeader(
            MarketingVariantRules.title(variant, "HOLD"),
            if (own) MarketingOwnQuickAddCopy.HOLD_SUBTITLE else MarketingClientQuickAddCopy.HOLD_SUBTITLE,
            theme,
            onClose,
        )
        (errors["holdStatus"] ?: errors["server"])?.let { MkInfoCard("Can't save yet", it, theme, MkUi.Danger) }
        val owner = if (own) MarketingOwnQuickAddCopy.OWN_PREFIX else (model.partyName ?: "Client")
        MkInfoCard("Hold slip · ${if (held) "resume" else slip}", "${model.title ?: "Campaign"} · $owner · ${activities.size} open item${if (activities.size == 1) "" else "s"}", theme)
        if (activities.isNotEmpty()) {
            MkSection("Campaign items · ${activities.size} line${if (activities.size == 1) "" else "s"}", theme)
            activities.forEach { a ->
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    Text(a.name, color = theme.ink, fontFamily = PlusJakartaSans, fontSize = 13.sp, modifier = Modifier.weight(1f))
                    Text(if (held) "Held" else "Will hold", color = theme.warning, fontFamily = PlusJakartaSans, fontSize = 11.sp)
                }
            }
        }
        MkLabel("Notify", theme)
        MkChips(if (own) MarketingOwnQuickAddCopy.HOLD_NOTIFY else listOf("Account lead", "Client", "Team"), notify, theme) { notify = it }
        MkSelect("Held by", heldBy, "Pick a team member", buildMarketingClientLovOptions(OperatingLovKind.TEAM_MEMBER, model), theme) { heldBy = it.name }
        MkSelect("Linked activity", linkedLabel, "Optional", activities, theme) { linkedId = it.id; linkedLabel = it.name }
        MkField(if (held) "Resume note" else "Reason (M)", reason, if (own) MarketingOwnQuickAddCopy.HOLD_REASON_HINT else "Client paused approvals", theme, errors["reason"]) {
            reason = it
            errors = errors - "reason"
        }
        MkWhy(MarketingVariantRules.why(variant, "HOLD"), theme)
        MkCta(
            if (held) MarketingClientQuickAddCopy.resumeCta(null) else MarketingClientQuickAddCopy.holdCta(slip),
            theme,
            sticky = if (own) MarketingOwnQuickAddCopy.HOLD_STICKY else MarketingClientQuickAddCopy.HOLD_STICKY,
        ) {
            val e = MarketingClientUtilities.validateHold(reason, held)
            if (e.isNotEmpty()) {
                errors = e
                return@MkCta
            }
            val note = listOfNotNull(reason.trim().ifBlank { null }, "Notify $notify").joinToString(" · ")
            onSubmit(
                MarketingClientDrafts.hold(
                    resume = held,
                    reason = note,
                    heldBy = heldBy,
                    linkedActivityId = linkedId,
                    slip = if (held) null else slip,
                    idempotencyKey = idempotencyKey,
                ),
            )
        }
        Spacer(Modifier.height(12.dp))
    }
}

@Composable
fun MarketingClientTransferSheet(
    model: OperatingProjectionDto,
    theme: OperatingSheetTheme,
    serverErrors: Map<String, String>,
    idempotencyKey: String,
    onDirtyChange: (Boolean) -> Unit,
    onSubmit: (MarketingEventDraft) -> Unit,
    onClose: () -> Unit,
    /** OWN (`5:41933`): real REVISION / CHANNEL_ALLOCATION write; never spend. */
    variant: MarketingVariant = MarketingVariant.CLIENT,
) {
    val own = variant.isOwn
    val slip = remember(model) { MarketingClientUtilities.transferSlip(model.activity) }
    val channels = remember(model) { buildMarketingClientLovOptions(OperatingLovKind.CHANNEL, model) }
    var from by remember { mutableStateOf("") }
    var to by remember { mutableStateOf("") }
    var amount by remember { mutableStateOf("") }
    var note by remember { mutableStateOf("") }
    var errors by remember(serverErrors) { mutableStateOf(serverErrors) }
    LaunchedEffect(from, to, amount, note) { onDirtyChange(from.isNotBlank() || to.isNotBlank() || amount.isNotBlank() || note.isNotBlank()) }
    val amountBd = MarketingClientDrafts.cleanAmount(amount)?.toBigDecimalOrNull() ?: BigDecimal.ZERO

    Column(
        Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = 18.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        MkSheetHeader(
            MarketingVariantRules.title(variant, "TRANSFER"),
            if (own) MarketingOwnQuickAddCopy.TRANSFER_SUBTITLE else MarketingClientQuickAddCopy.TRANSFER_SUBTITLE,
            theme,
            onClose,
        )
        errors["server"]?.let { MkInfoCard("Can't save yet", it, theme, MkUi.Danger) }
        MkInfoCard(
            "Transfer slip · $slip",
            "${from.ifBlank { "From" }} → ${to.ifBlank { "To" }} · 2 lines · effective now",
            theme,
        )
        MkSelect("From channel (M)", from, "Pick a channel", channels, theme, errors["channel"]) { from = it.name; errors = emptyMap() }
        MkSelect("To channel (M)", to, "Pick a channel", channels, theme, errors["channelMoves"]) { to = it.name; errors = emptyMap() }
        MkField("Move amount (M)", amount, "80,000", theme, errors["amount"], numeric = true, prefix = "INR") { amount = it; errors = errors - "amount" }
        MkSection("Budget movement", theme)
        MkInfoCard(null, "Planned allocation only · no spend or GST\n− ${MarketingClientDrafts.formatInr(amountBd)} ${from.ifBlank { "from" }} · + ${MarketingClientDrafts.formatInr(amountBd)} ${to.ifBlank { "to" }}", theme)
        Row(Modifier.fillMaxWidth()) {
            Column(Modifier.weight(1f)) {
                MkLabel("Receiver", theme)
                Text(to.ifBlank { "—" }, color = theme.ink, fontFamily = PlusJakartaSans, fontSize = 14.sp)
            }
            Column(Modifier.weight(1f)) {
                MkLabel("Spend impact", theme)
                Text(MarketingClientQuickAddCopy.TRANSFER_SPEND_IMPACT, color = theme.ink, fontFamily = PlusJakartaSans, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
            }
        }
        MkField("Note", note, "Why this move", theme) { note = it }
        MkWhy(MarketingVariantRules.why(variant, "TRANSFER"), theme)
        MkCta(
            MarketingClientQuickAddCopy.transferCta(if (amountBd.signum() > 0) MarketingClientDrafts.formatInr(amountBd) else null),
            theme,
            sticky = if (own) MarketingOwnQuickAddCopy.TRANSFER_STICKY else MarketingClientQuickAddCopy.TRANSFER_STICKY,
        ) {
            val e = MarketingClientUtilities.validateTransfer(from, to, amount)
            if (e.isNotEmpty()) {
                errors = e
                return@MkCta
            }
            onSubmit(MarketingClientDrafts.transfer(from, to, amount, note, slip, idempotencyKey))
        }
        Spacer(Modifier.height(12.dp))
    }
}

/** Read-only reprint — `GET …/events/:id/documents/INVOICE`; never posts, never changes AR. */
@Composable
fun MarketingClientReprintSheet(
    model: OperatingProjectionDto,
    momentId: String,
    theme: OperatingSheetTheme,
    onClose: () -> Unit,
    repo: BusinessSliceRepository = remember { BusinessSliceRepository() },
) {
    val context = LocalContext.current
    val invoices = remember(model) { buildMarketingClientLovOptions(OperatingLovKind.POSTED_INVOICE, model) }
    var pickedId by remember { mutableStateOf(invoices.firstOrNull()?.id) }
    var pickedLabel by remember { mutableStateOf(invoices.firstOrNull()?.name.orEmpty()) }
    var doc by remember { mutableStateOf<OperatingDocumentDto?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var reason by remember { mutableStateOf(MarketingClientQuickAddCopy.REPRINT_REASONS.first()) }

    LaunchedEffect(pickedId) {
        val id = pickedId ?: return@LaunchedEffect
        doc = null
        repo.getOperatingDocument(momentId, id, "INVOICE").fold(
            onSuccess = { doc = it; error = null },
            onFailure = { error = it.message ?: "Couldn't load this invoice." },
        )
    }

    Column(
        Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = 18.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        MkSheetHeader(MarketingClientQuickAddCopy.title("REPRINT"), MarketingClientQuickAddCopy.REPRINT_SUBTITLE, theme, onClose, chip = MarketingClientQuickAddCopy.CLIENT_ONLY_CHIP)
        MkSelect("Posted invoice (M)", pickedLabel, "Pick a posted invoice", invoices, theme, emptyText = "No posted invoice on this campaign yet.") {
            pickedId = it.id
            pickedLabel = it.name
        }
        error?.let { MkInfoCard("Couldn't load", it, theme, MkUi.Danger) }
        doc?.let { d ->
            val igst = d.tax?.igst?.toBigDecimalOrNull()?.signum() == 1
            MkInfoCard(
                "Tax invoice · ${d.documentNumber}",
                listOfNotNull(
                    d.buyer.name,
                    d.buyer.state?.let { s -> d.seller.state?.let { "$it → $s" } },
                    d.tax?.gstRate?.let { "${if (igst) "IGST" else "CGST+SGST"} $it%" },
                ).joinToString(" · ").ifBlank { "Posted invoice" },
                theme,
            )
            d.lines.forEach { l ->
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(l.itemName, color = theme.ink, fontFamily = PlusJakartaSans, fontSize = 13.sp)
                        Text(
                            listOfNotNull("×${l.quantity ?: "1"}", l.gstRate?.let { "GST $it%" }, "Posted").joinToString(" · "),
                            color = theme.body, fontFamily = PlusJakartaSans, fontSize = 11.sp,
                        )
                    }
                    Text(MarketingClientDrafts.formatInr(l.unitPrice), color = theme.ink, fontFamily = PlusJakartaSans, fontSize = 13.sp)
                }
            }
            MkInfoCard("Total", MarketingClientDrafts.formatInr(d.totals?.grandTotal ?: d.grandTotal), theme)
        }
        MkLabel("Reprint reason", theme)
        MkChips(MarketingClientQuickAddCopy.REPRINT_REASONS, reason, theme) { reason = it }
        MkWhy(MarketingClientQuickAddCopy.why("REPRINT"), theme)
        val invoiceText = doc?.let { MarketingClientUtilities.reprintText(it, reason) }
        MkCta("Reprint invoice", theme, enabled = doc != null, sticky = MarketingClientQuickAddCopy.REPRINT_STICKY) {
            val d = doc ?: return@MkCta
            // Copy to clipboard first
            val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            clipboard.setPrimaryClip(ClipData.newPlainText("invoice-${d.documentNumber}", invoiceText))
            // Open share intent
            val share = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                putExtra(Intent.EXTRA_SUBJECT, "Invoice ${d.documentNumber} · duplicate copy")
                putExtra(Intent.EXTRA_TEXT, invoiceText)
            }
            runCatching { context.startActivity(Intent.createChooser(share, "Reprint invoice").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
        }
        Spacer(Modifier.height(12.dp))
    }
}
