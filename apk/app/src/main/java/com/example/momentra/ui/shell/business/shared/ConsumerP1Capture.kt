package com.example.momentra.ui.shell.business.shared

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.OperatingMasterDto
import com.example.momentra.data.api.OperatingProjectionDto
import com.example.momentra.ui.shell.business.service.ConsumerCapture
import com.example.momentra.ui.shell.business.service.ConsumerP1
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.ServicesTeal
import java.math.BigDecimal

/*
 * Consumer Services P1 capture extras (BrightCare): Finalize Charge tip / bill discount / split
 * tender / customer credit / package sale + redemption / retail add-on, Booking duration autofill
 * + slot availability, Status cancel / no-show fee + deposit disposition, and the Refund quick
 * action. All values ride in the existing JSON contract — no migration.
 */

@Composable
private fun P1Caption(text: String, color: androidx.compose.ui.graphics.Color = SheetMuted) {
    Text(text, color = color, fontFamily = PlusJakartaSans, fontSize = 12.sp)
}

@Composable
private fun P1Error(text: String?) {
    text?.let { Text(it, color = ServicesTeal.errorSoft, fontFamily = PlusJakartaSans, fontSize = 12.sp) }
}

private fun digits(raw: String): String = raw.filter { it.isDigit() || it == '.' }

/** Selected SERVICE master on the charge / booking (by master id, else by name). */
internal fun consumerServiceMaster(form: CaptureForm, model: OperatingProjectionDto): OperatingMasterDto? =
    ConsumerP1.serviceMaster(model.masters, form.productMasterId ?: form.masterId, form.itemName.ifBlank { form.purpose })

/** Booking: autofill the length from the SERVICE master and show IST slot availability. */
@Composable
internal fun ConsumerBookingP1(form: CaptureForm, model: OperatingProjectionDto) {
    val serviceName = form.purpose.ifBlank { form.itemName }
    LaunchedEffect(serviceName, form.productMasterId) {
        val key = (form.productMasterId ?: "") + "|" + serviceName
        if (form.svc.autoDurationFor != key) {
            ConsumerP1.durationForService(model.masters, form.productMasterId, serviceName)?.let { form.slotMinutes = it }
            form.svc.autoDurationFor = key
        }
    }
    ConsumerP1.durationForService(model.masters, form.productMasterId, serviceName)?.let {
        P1Caption("Length from service master · ${ConsumerCapture.durationLabel(it)}")
    }
    val grid = model.consumerService?.slotGrid
    val check = ConsumerP1.slotAvailability(grid, form.detail, form.roomName, form.slotStartIso, form.slotMinutes)
    check?.message?.let { P1Caption(it, if (check.free) ServicesTeal.lime else ServicesTeal.errorSoft) }
    val free = ConsumerP1.freeSlotLabels(grid, form.detail)
    if (free.isNotEmpty()) P1Caption("Free today (IST): " + free.joinToString(" · "))
}

/** Finalize Charge P1 extras. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun ConsumerChargeP1(form: CaptureForm, model: OperatingProjectionDto, currency: String) {
    val svc = form.svc
    val block = model.consumerService
    val errors = form.fieldErrors
    val service = consumerServiceMaster(form, model)
    val itemized = ConsumerCapture.isItemized(form.entryMode)

    // Package redemption (named client with an active package).
    val packages = ConsumerP1.redeemablePackages(block, form.party)
    if (packages.isNotEmpty()) {
        val none = "No package"
        val selected = packages.firstOrNull { it.grantEventId == svc.redeemGrantEventId }?.let { ConsumerP1.packageLabel(it) } ?: none
        ChoiceBlock("Redeem package", listOf(none) + packages.map { ConsumerP1.packageLabel(it) }, selected, error = errors.containsKey(ConsumerP1.FIELD_PACKAGE)) { label ->
            val pkg = packages.firstOrNull { ConsumerP1.packageLabel(it) == label }
            svc.redeemGrantEventId = pkg?.grantEventId
            svc.redeemNextSession = pkg?.let { ConsumerP1.nextSession(it) }
            if (pkg != null) {
                svc.sellPackage = false
                if (!itemized && form.amount.isBlank()) form.amount = "0"
            }
        }
        P1Error(errors[ConsumerP1.FIELD_PACKAGE])
    }
    // Package sale (SERVICE master with packageSessions).
    if (ConsumerP1.isPackageService(service) && svc.redeemGrantEventId == null) {
        val (sessions, validity) = ConsumerP1.packageDefaults(service)
        ChoiceBlock("Sell as package", listOf("Single visit", "Package"), if (svc.sellPackage) "Package" else "Single visit") {
            svc.sellPackage = it == "Package"
        }
        if (svc.sellPackage) {
            P1Caption("${sessions ?: "—"} sessions" + (validity?.let { " · valid $it days" } ?: "") + " from the service master")
            EditField("Sessions (optional)", svc.packageSessions, sessions?.toString() ?: "Sessions") { svc.packageSessions = digits(it) }
            EditField("Valid until (optional)", svc.packageValidUntil, "YYYY-MM-DD") { svc.packageValidUntil = it.trim() }
            P1Error(errors[ConsumerP1.FIELD_GRANT])
        }
    }
    // Retail add-on lines (itemized charges only).
    val stock = ConsumerP1.stockMasters(model.masters)
    if (stock.isNotEmpty()) {
        ChoiceBlock("Retail add-on", listOf("No", "Add product"), if (svc.retailOn) "Add product" else "No") {
            svc.retailOn = it == "Add product"
            if (svc.retailOn && !itemized) {
                val walk = if (ConsumerCapture.isWalkIn(form.entryMode)) "Walk-in charge" else "From booking"
                form.entryMode = "$walk · Itemized"
            }
        }
        if (svc.retailOn) {
            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                stock.take(24).forEach { m ->
                    val on = svc.retailMasterId == m.id
                    Text(
                        m.name,
                        color = if (on) ServicesTeal.inkOnTeal else ServicesTeal.textBody,
                        fontFamily = PlusJakartaSans,
                        fontSize = 12.sp,
                        modifier = Modifier
                            .clip(ServicesTeal.rPill)
                            .background(if (on) ServicesTeal.teal else ServicesTeal.chip)
                            .border(1.dp, if (on) ServicesTeal.lime else ServicesTeal.chipBorder, ServicesTeal.rPill)
                            .clickable {
                                svc.retailMasterId = m.id
                                if (svc.retailPrice.isBlank()) svc.retailPrice = m.sellPrice.orEmpty()
                            }
                            .padding(horizontal = 10.dp, vertical = 6.dp),
                    )
                }
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                EditField("Qty", svc.retailQty, "1", Modifier.weight(1f)) { svc.retailQty = digits(it) }
                EditField("Price", svc.retailPrice, "Unit price", Modifier.weight(1f)) { svc.retailPrice = digits(it) }
            }
            Text(
                "Add to bill",
                color = ServicesTeal.lime,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.SemiBold,
                fontSize = 13.sp,
                modifier = Modifier.clickable {
                    val master = stock.firstOrNull { it.id == svc.retailMasterId } ?: return@clickable
                    form.savedLines = form.savedLines + ConsumerP1.retailLine(master, svc.retailQty, svc.retailPrice)
                    svc.retailMasterId = null
                    svc.retailQty = "1"
                    svc.retailPrice = ""
                },
            )
            form.savedLines.filter { it.lineKind == "RETAIL" }.forEachIndexed { index, line ->
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                    P1Caption("Retail · ${line.itemName} × ${line.quantity} @ ${line.unitPrice ?: "—"}", ServicesTeal.textBody)
                    Text(
                        "Remove",
                        color = ServicesTeal.errorSoft,
                        fontFamily = PlusJakartaSans,
                        fontSize = 12.sp,
                        modifier = Modifier.clickable {
                            var seen = -1
                            form.savedLines = form.savedLines.filter { l -> if (l.lineKind == "RETAIL") { seen += 1; seen != index } else true }
                        },
                    )
                }
            }
            P1Error(errors[ConsumerP1.FIELD_RETAIL])
        }
    }
    // Bill discount (before GST) and tip (never taxed).
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        EditField("Bill discount", svc.billDiscountAmount, "₹ off", Modifier.weight(1f), error = errors.containsKey(ConsumerP1.FIELD_DISCOUNT)) { svc.billDiscountAmount = digits(it) }
        EditField("Tip", svc.tipAmount, "₹ tip", Modifier.weight(1f), error = errors.containsKey(ConsumerP1.FIELD_TIP)) { svc.tipAmount = digits(it) }
    }
    P1Error(errors[ConsumerP1.FIELD_DISCOUNT] ?: errors[ConsumerP1.FIELD_TIP])
    // Customer credit.
    val credit = ConsumerP1.creditBalance(block, form.party)
    if (credit != null && credit > BigDecimal.ZERO) {
        EditField("Apply customer credit (balance ${formatOperatingAmount(currency, ConsumerP1.money(credit))})", svc.customerCreditApplied, "₹ from credit", error = errors.containsKey(ConsumerP1.FIELD_CREDIT)) {
            svc.customerCreditApplied = digits(it)
        }
        P1Error(errors[ConsumerP1.FIELD_CREDIT])
    }
    // Split tender.
    ChoiceBlock("Payment split", listOf("Single method", "Split"), if (svc.splitOn) "Split" else "Single method") { svc.splitOn = it == "Split" }
    if (svc.splitOn) {
        svc.split.forEachIndexed { index, part ->
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                ChoiceBlock("", ConsumerP1.PAYMENT_METHODS, part.method) { m ->
                    svc.split = svc.split.mapIndexed { i, p -> if (i == index) p.copy(method = m) else p }
                }
            }
            EditField("${part.method} amount", part.amount, "₹", error = errors.containsKey(ConsumerP1.FIELD_SPLIT)) { typed ->
                svc.split = svc.split.mapIndexed { i, p -> if (i == index) p.copy(amount = digits(typed)) else p }
            }
        }
        if (svc.split.size < ConsumerP1.MAX_SPLITS) {
            Text(
                "+ Add method",
                color = ServicesTeal.lime,
                fontFamily = PlusJakartaSans,
                fontSize = 12.sp,
                modifier = Modifier.clickable { svc.split = svc.split + ConsumerP1.SplitPart("CARD", "") },
            )
        }
        P1Error(errors[ConsumerP1.FIELD_SPLIT])
    }
    // Preview: gross − discount + tip; deposit + credit; cash now.
    val gross = ConsumerP1.grossOf(form.amount, form.savedLines)
    val extras = svc.chargeExtras(service?.id)
    val payable = ConsumerP1.payablePreview(gross, extras)
    if (payable != null) {
        val deposit = if (form.advanceApplied) ConsumerP1.depositOn(model.activity, form.parentId) else BigDecimal.ZERO
        val due = ConsumerP1.cashDue(payable, deposit, extras)
        val parts = listOfNotNull(
            "Bill ${formatOperatingAmount(currency, ConsumerP1.money(payable))} + GST",
            deposit.takeIf { it > BigDecimal.ZERO }?.let { "deposit ${formatOperatingAmount(currency, ConsumerP1.money(it))}" },
            due?.let { "collect ${formatOperatingAmount(currency, ConsumerP1.money(it))}" },
        )
        ReadField("Charge preview", parts.joinToString(" · "))
    }
}

/** Status: cancel / no-show fee and deposit disposition. */
@Composable
internal fun ConsumerCancelP1(form: CaptureForm, model: OperatingProjectionDto) {
    val action = ConsumerCapture.statusAction(form.choice)
    if (action != "CANCEL" && action != "NO_SHOW") return
    val svc = form.svc
    val deposit = ConsumerP1.depositOn(model.activity, form.parentId)
    EditField(if (action == "CANCEL") "Cancellation fee" else "No-show fee", svc.fee, "Optional", error = form.fieldErrors.containsKey(ConsumerP1.FIELD_FEE)) {
        svc.fee = digits(it)
    }
    if (deposit > BigDecimal.ZERO) {
        val labels = ConsumerP1.DEPOSIT_DISPOSITIONS.keys.toList()
        val selected = ConsumerP1.DEPOSIT_DISPOSITIONS.entries.firstOrNull { it.value == ConsumerP1.dispositionWire(svc.disposition) }?.key ?: "Choose"
        ChoiceBlock("Deposit ${formatOperatingAmount(model.currency ?: "INR", ConsumerP1.money(deposit))}", labels, selected, error = form.fieldErrors.containsKey(ConsumerP1.FIELD_DISPOSITION)) {
            svc.disposition = it
        }
        val preview = ConsumerP1.feePreview(deposit, ConsumerP1.decimal(svc.fee), svc.disposition)
        P1Caption(
            listOfNotNull(
                "retain ${ConsumerP1.money(preview.retained)}",
                preview.refunded.takeIf { it > BigDecimal.ZERO }?.let { "refund ${ConsumerP1.money(it)}" },
                preview.credited.takeIf { it > BigDecimal.ZERO }?.let { "credit ${ConsumerP1.money(it)}" },
                preview.feeDue.takeIf { it > BigDecimal.ZERO }?.let { "fee due ${ConsumerP1.money(it)}" },
            ).joinToString(" · "),
        )
    } else {
        P1Caption("No deposit on this booking · the fee is recorded as due. Nothing posts to revenue.")
    }
    P1Error(form.fieldErrors[ConsumerP1.FIELD_DISPOSITION] ?: form.fieldErrors[ConsumerP1.FIELD_FEE])
}

internal fun consumerRefundInput(form: CaptureForm, model: OperatingProjectionDto): ConsumerP1.RefundInput {
    val parent = model.activity.firstOrNull { it.id == form.parentId }
    return ConsumerP1.RefundInput(
        parentEventId = form.parentId.ifBlank { null },
        parent = parent,
        amount = form.amount,
        disposition = form.svc.refundDisposition,
        reason = form.returnReason.ifBlank { form.note },
        counterpartyName = form.party.ifBlank { parent?.counterpartyName.orEmpty() },
        method = form.svc.refundMethod,
        idempotencyKey = form.idempotencyKey,
    )
}

/** SVC Refund quick action — RETURN against a charge or a booking deposit. */
@Composable
internal fun ServiceRefundCapture(form: CaptureForm, model: OperatingProjectionDto, currency: String) {
    val svc = form.svc
    val targets = ConsumerP1.refundTargets(model.activity)
    if (targets.isEmpty()) {
        P1Caption("No posted charge or booking deposit to refund yet.")
    } else {
        val label = { row: com.example.momentra.data.api.OperatingActivityDto ->
            listOfNotNull(row.title.ifBlank { row.id }, row.counterpartyName, row.amount?.let { formatOperatingAmount(currency, it) }).joinToString(" · ")
        }
        val selected = targets.firstOrNull { it.id == form.parentId }?.let(label) ?: "Select charge or booking"
        ChoiceBlock("Refund against", targets.map(label), selected, error = form.fieldErrors.containsKey(ConsumerP1.FIELD_REFUND_PARENT)) { picked ->
            val row = targets.firstOrNull { label(it) == picked }
            form.parentId = row?.id.orEmpty()
            if (form.party.isBlank()) form.party = row?.counterpartyName.orEmpty()
        }
    }
    AmountBlock("Refund amount", currency, form.amount, "Up to the refundable amount") { form.amount = it }
    ChoiceBlock("Refund as", ConsumerP1.REFUND_DISPOSITIONS.keys.toList(), svc.refundDisposition, error = form.fieldErrors.containsKey(ConsumerP1.FIELD_REFUND_DISPOSITION)) {
        svc.refundDisposition = it
    }
    if (ConsumerP1.refundDispositionWire(svc.refundDisposition) == "CASH_REFUND") {
        ChoiceBlock("Paid back by", ConsumerP1.PAYMENT_METHODS, svc.refundMethod) { svc.refundMethod = it }
    } else {
        P1Caption("Customer credit is applied on the client's next charge.")
    }
    EditField("Client", form.party, "Named client for credit") { form.party = it }
    EditField("Reason", form.returnReason, "Optional") { form.returnReason = it }
    P1Error(form.fieldErrors.values.firstOrNull())
    ServiceWhyPanel("A refund is a RETURN against the charge or booking: cash refunds pay money back; customer credit becomes a balance. Stock never moves.")
}

/** Consumer master extras: SERVICE duration / SAC / package / recipe, STAFF commission, reorder level. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun ConsumerMasterExtras(
    theme: OperatingSheetTheme,
    kind: String,
    extras: ConsumerP1.MasterExtras,
    onExtras: (ConsumerP1.MasterExtras) -> Unit,
    stock: List<OperatingMasterDto>,
    errors: Map<String, String>,
) {
    val k = kind.uppercase()
    if (k != "SERVICE" && k != "STAFF" && k !in ConsumerP1.REORDER_KINDS) return
    Column(
        Modifier
            .fillMaxWidth()
            .clip(ServicesTeal.rRow)
            .background(theme.surface)
            .border(1.dp, theme.border, ServicesTeal.rRow)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Text("BrightCare", color = theme.accent, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
        @Composable
        fun field(label: String, value: String, hint: String, key: String, onValue: (String) -> Unit) {
            EditField(label, value, hint, error = errors.containsKey(key)) { onValue(it) }
            errors[key]?.let { Text(it, color = theme.negative, fontFamily = PlusJakartaSans, fontSize = 11.sp) }
        }
        when {
            k == "SERVICE" -> {
                field("Duration (minutes)", extras.durationMinutes, "e.g. 45", ConsumerP1.FIELD_DURATION) { onExtras(extras.copy(durationMinutes = it.filter(Char::isDigit))) }
                field("SAC code", extras.sacCode, "e.g. 999721", ConsumerP1.FIELD_SAC) { onExtras(extras.copy(sacCode = it.filter(Char::isDigit).take(8))) }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Column(Modifier.weight(1f)) {
                        field("Package sessions", extras.packageSessions, "Optional", ConsumerP1.FIELD_PACKAGE_SESSIONS) { onExtras(extras.copy(packageSessions = it.filter(Char::isDigit))) }
                    }
                    Column(Modifier.weight(1f)) {
                        field("Validity (days)", extras.packageValidityDays, "Optional", ConsumerP1.FIELD_PACKAGE_VALIDITY) { onExtras(extras.copy(packageValidityDays = it.filter(Char::isDigit))) }
                    }
                }
                Text("Consumables recipe (per service)", color = theme.body, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                extras.recipe.forEachIndexed { index, line ->
                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(line.itemName.ifBlank { line.itemMasterId }, color = theme.ink, fontFamily = PlusJakartaSans, fontSize = 13.sp, modifier = Modifier.weight(1.3f))
                        EditField("", line.qtyPerService, "Qty", Modifier.weight(0.8f)) { typed ->
                            onExtras(extras.copy(recipe = extras.recipe.mapIndexed { i, l -> if (i == index) l.copy(qtyPerService = digits(typed)) else l }))
                        }
                        Text(
                            "Remove",
                            color = theme.negative,
                            fontFamily = PlusJakartaSans,
                            fontSize = 12.sp,
                            modifier = Modifier.clickable { onExtras(extras.copy(recipe = extras.recipe.filterIndexed { i, _ -> i != index })) },
                        )
                    }
                }
                val used = extras.recipe.map { it.itemMasterId }.toSet()
                val available = stock.filter { it.id !in used }
                if (available.isNotEmpty()) {
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        available.take(20).forEach { m ->
                            Text(
                                "+ ${m.name}",
                                color = theme.body,
                                fontFamily = PlusJakartaSans,
                                fontSize = 12.sp,
                                modifier = Modifier
                                    .clip(ServicesTeal.rPill)
                                    .border(1.dp, theme.border, ServicesTeal.rPill)
                                    .clickable { onExtras(extras.copy(recipe = extras.recipe + ConsumerP1.RecipeLine(m.id, m.name, "", m.unit))) }
                                    .padding(horizontal = 10.dp, vertical = 6.dp),
                            )
                        }
                    }
                } else if (extras.recipe.isEmpty()) {
                    Text("Add consumable or retail product masters first.", color = theme.body, fontFamily = PlusJakartaSans, fontSize = 11.sp)
                }
                errors[ConsumerP1.FIELD_RECIPE]?.let { Text(it, color = theme.negative, fontFamily = PlusJakartaSans, fontSize = 11.sp) }
                Text("Each charge for this service issues the recipe from stock.", color = theme.body, fontFamily = PlusJakartaSans, fontSize = 11.sp)
            }
            k == "STAFF" -> {
                field("Commission %", extras.commissionRatePct, "e.g. 10", ConsumerP1.FIELD_COMMISSION) { onExtras(extras.copy(commissionRatePct = digits(it))) }
                ChoiceBlock("Commission on tips", listOf("No", "Yes"), if (extras.commissionOnTips) "Yes" else "No") { onExtras(extras.copy(commissionOnTips = it == "Yes")) }
            }
            else -> {
                field("Reorder level", extras.reorderLevel, "Low-stock alert at", ConsumerP1.FIELD_REORDER) { onExtras(extras.copy(reorderLevel = digits(it))) }
            }
        }
    }
}

/** P1 View-all cards (schedule, slots, staff, low stock, packages, credit, clients, win-back). */
@Composable
internal fun ConsumerP1Cards(cards: List<ConsumerP1.Card>, theme: OperatingSheetTheme) {
    cards.forEach { card ->
        val tone = when (card.tone) {
            "WARNING" -> theme.warning
            "NEGATIVE" -> theme.negative
            else -> theme.accent
        }
        Column(
            Modifier
                .fillMaxWidth()
                .clip(ServicesTeal.rRow)
                .background(theme.inset)
                .border(1.dp, theme.border, ServicesTeal.rRow)
                .padding(horizontal = 12.dp, vertical = 10.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Text(card.title, color = tone, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
            card.rows.forEach { (label, value) ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(label, color = theme.ink, fontFamily = PlusJakartaSans, fontSize = 12.sp, modifier = Modifier.weight(1f))
                    if (value.isNotBlank()) Text(value, color = theme.body, fontFamily = PlusJakartaSans, fontSize = 11.sp, modifier = Modifier.weight(1.2f))
                }
            }
        }
    }
}
