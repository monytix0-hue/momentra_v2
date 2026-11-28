package com.example.momentra.ui.shell.business.service

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.example.momentra.data.api.ConsumerClientHistoryDto
import com.example.momentra.data.api.ConsumerP1ProjectionDto
import com.example.momentra.data.api.ConsumerPackageBalanceDto
import com.example.momentra.data.api.ConsumerPackageGrantBody
import com.example.momentra.data.api.ConsumerPackageRedemptionBody
import com.example.momentra.data.api.ConsumerServiceInvoiceDto
import com.example.momentra.data.api.ConsumerSlotGridDto
import com.example.momentra.data.api.ConsumerSplitPaymentBody
import com.example.momentra.data.api.ConsumerWidgetDetailDto
import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingContractBody
import com.example.momentra.data.api.OperatingLineBody
import com.example.momentra.data.api.OperatingMasterDto
import com.example.momentra.ui.shell.business.shared.OperatingCaptureDraft
import java.math.BigDecimal
import java.math.RoundingMode
import java.time.OffsetDateTime

/**
 * Consumer Services (BrightCare) Phase 2 / P1 — pure, testable rules shared by the capture
 * sheets, master sheets and View-all cards. Mirrors `operating-consumer-service-p1.ts`:
 * service duration / SAC / packages / recipe on SERVICE masters, staff commission, tip + bill
 * discount + split tender + package redemption + retail add-ons on Finalize Charge, cancel /
 * no-show fee with a deposit disposition, RETURN refund / credit note, and the P1 View-all cards.
 *
 * Only Consumer Services calls this object. The server stays authoritative; these checks only
 * stop an obviously invalid save and preview the numbers the server will post.
 */
object ConsumerP1 {
    const val TIME_ZONE = "Asia/Kolkata"
    const val DEFAULT_DURATION_MINUTES = 60
    const val MIN_DURATION = 5
    const val MAX_DURATION = 720
    const val MAX_SPLITS = 6

    const val FIELD_DURATION = "durationMinutes"
    const val FIELD_SAC = "sacCode"
    const val FIELD_PACKAGE_SESSIONS = "packageSessions"
    const val FIELD_PACKAGE_VALIDITY = "packageValidityDays"
    const val FIELD_RECIPE = "consumablesRecipe"
    const val FIELD_COMMISSION = "commissionRatePct"
    const val FIELD_REORDER = "reorderLevel"
    const val FIELD_TIP = "tipAmount"
    const val FIELD_DISCOUNT = "billDiscountAmount"
    const val FIELD_SPLIT = "splitPayments"
    const val FIELD_CREDIT = "customerCreditApplied"
    const val FIELD_PACKAGE = "packageRedemption"
    const val FIELD_GRANT = "packageGrant"
    const val FIELD_DISPOSITION = "depositDisposition"
    const val FIELD_FEE = "cancellationFee"
    const val FIELD_REFUND_DISPOSITION = "refundDisposition"
    const val FIELD_REFUND_AMOUNT = "amount"
    const val FIELD_REFUND_PARENT = "parentEventId"
    const val FIELD_RETAIL = "retailLine"

    val PAYMENT_METHODS: List<String> = listOf("CASH", "UPI", "BANK", "CHEQUE", "CARD", "OTHER")
    val REORDER_KINDS: Set<String> = setOf("CONSUMABLE", "SKU", "PRODUCT", "ITEM", "MATERIAL")
    val RETAIL_KINDS: Set<String> = setOf("SKU", "PRODUCT", "ITEM", "CONSUMABLE")

    /** Cancel / no-show deposit choices (label → wire). */
    val DEPOSIT_DISPOSITIONS: Map<String, String> = linkedMapOf(
        "Forfeit deposit" to "FORFEIT",
        "Refund balance" to "REFUND",
        "Keep as credit" to "CREDIT",
    )

    /** Refund quick action (label → wire). */
    val REFUND_DISPOSITIONS: Map<String, String> = linkedMapOf(
        "Cash refund" to "CASH_REFUND",
        "Customer credit" to "CUSTOMER_CREDIT",
    )

    // ------------------------------------------------------------------ numbers

    fun decimal(raw: String?): BigDecimal? {
        val text = raw?.trim()?.replace(",", "")?.removePrefix("₹")?.trim().orEmpty()
        if (text.isEmpty()) return null
        return text.toBigDecimalOrNull()
    }

    fun money(value: BigDecimal): String = value.setScale(2, RoundingMode.HALF_UP).toPlainString()

    private fun payloadText(payload: Map<String, Any?>?, key: String): String? =
        payload?.get(key)?.toString()?.trim()?.removeSuffix(".0")?.takeIf { it.isNotEmpty() && it != "null" }

    private fun payloadInt(payload: Map<String, Any?>?, key: String): Int? =
        payloadText(payload, key)?.toBigDecimalOrNull()?.toInt()

    // ------------------------------------------------------------------ masters

    data class RecipeLine(
        val itemMasterId: String,
        val itemName: String,
        val qtyPerService: String,
        val unit: String? = null,
    )

    /** SERVICE / STAFF / stock master extras edited on the Consumer master sheets. */
    data class MasterExtras(
        val durationMinutes: String = "",
        val sacCode: String = "",
        val packageSessions: String = "",
        val packageValidityDays: String = "",
        val recipe: List<RecipeLine> = emptyList(),
        val commissionRatePct: String = "",
        val commissionOnTips: Boolean = false,
        val reorderLevel: String = "",
    )

    fun recipeFromPayload(payload: Map<String, Any?>?): List<RecipeLine> {
        val raw = payload?.get(FIELD_RECIPE) as? List<*> ?: return emptyList()
        return raw.mapNotNull { entry ->
            val map = entry as? Map<*, *> ?: return@mapNotNull null
            val id = map["itemMasterId"]?.toString()?.trim().orEmpty()
            if (id.isEmpty()) return@mapNotNull null
            RecipeLine(
                itemMasterId = id,
                itemName = map["itemName"]?.toString()?.trim().orEmpty(),
                qtyPerService = map["qtyPerService"]?.toString()?.trim()?.removeSuffix(".0").orEmpty(),
                unit = map["unit"]?.toString()?.trim()?.ifBlank { null },
            )
        }
    }

    fun extrasFromPayload(payload: Map<String, Any?>?): MasterExtras = MasterExtras(
        durationMinutes = payloadText(payload, FIELD_DURATION).orEmpty(),
        sacCode = payloadText(payload, FIELD_SAC).orEmpty(),
        packageSessions = payloadText(payload, FIELD_PACKAGE_SESSIONS).orEmpty(),
        packageValidityDays = payloadText(payload, FIELD_PACKAGE_VALIDITY).orEmpty(),
        recipe = recipeFromPayload(payload),
        commissionRatePct = payloadText(payload, FIELD_COMMISSION).orEmpty(),
        commissionOnTips = payload?.get("commissionOnTips") == true || payload?.get("commissionOnTips")?.toString() == "true",
        reorderLevel = payloadText(payload, FIELD_REORDER).orEmpty(),
    )

    /** Same rules as `consumerMasterPayloadCheck` on the server, keyed by payload field. */
    fun validateMasterExtras(kind: String, extras: MasterExtras): Map<String, String> {
        val errors = linkedMapOf<String, String>()
        val k = kind.trim().uppercase()
        val service = k == "SERVICE"
        fun intIn(raw: String, min: Int, max: Int): Boolean {
            val v = decimal(raw) ?: return false
            return v.stripTrailingZeros().scale() <= 0 && v >= BigDecimal(min) && v <= BigDecimal(max)
        }
        if (extras.durationMinutes.isNotBlank()) {
            if (!service) errors[FIELD_DURATION] = "Only a service has a duration."
            else if (!intIn(extras.durationMinutes, MIN_DURATION, MAX_DURATION)) errors[FIELD_DURATION] = "Duration must be 5 to 720 minutes."
        }
        if (extras.sacCode.isNotBlank() && !Regex("""^\d{4,8}$""").matches(extras.sacCode.trim())) {
            errors[FIELD_SAC] = "SAC must be 4 to 8 digits."
        }
        if (extras.packageSessions.isNotBlank()) {
            if (!service) errors[FIELD_PACKAGE_SESSIONS] = "Only a service can be sold as a package."
            else if (!intIn(extras.packageSessions, 1, 500)) errors[FIELD_PACKAGE_SESSIONS] = "A package needs 1 to 500 sessions."
        }
        if (extras.packageValidityDays.isNotBlank()) {
            if (!service) errors[FIELD_PACKAGE_VALIDITY] = "Only a service package has a validity."
            else if (!intIn(extras.packageValidityDays, 1, 3650)) errors[FIELD_PACKAGE_VALIDITY] = "Validity must be 1 to 3650 days."
        }
        val recipe = extras.recipe.filter { it.itemMasterId.isNotBlank() || it.qtyPerService.isNotBlank() }
        if (recipe.isNotEmpty()) {
            when {
                !service -> errors[FIELD_RECIPE] = "Only a service carries a consumables recipe."
                recipe.size > 30 -> errors[FIELD_RECIPE] = "A recipe can list at most 30 consumables."
                recipe.any { it.itemMasterId.isBlank() } -> errors[FIELD_RECIPE] = "Pick a consumable for every recipe line."
                recipe.any { (decimal(it.qtyPerService) ?: BigDecimal.ZERO) <= BigDecimal.ZERO } ->
                    errors[FIELD_RECIPE] = "Each recipe line needs a quantity above zero."
                recipe.map { it.itemMasterId }.toSet().size != recipe.size -> errors[FIELD_RECIPE] = "A consumable appears twice in the recipe."
            }
        }
        if (extras.commissionRatePct.isNotBlank()) {
            val rate = decimal(extras.commissionRatePct)
            if (k != "STAFF") errors[FIELD_COMMISSION] = "Only staff earn commission."
            else if (rate == null || rate < BigDecimal.ZERO || rate > BigDecimal(100)) errors[FIELD_COMMISSION] = "Commission must be 0 to 100%."
        }
        if (extras.reorderLevel.isNotBlank()) {
            val level = decimal(extras.reorderLevel)
            if (k !in REORDER_KINDS) errors[FIELD_REORDER] = "Only stock items have a reorder level."
            else if (level == null || level < BigDecimal.ZERO) errors[FIELD_REORDER] = "Reorder level must be zero or more."
        }
        return errors
    }

    /** Payload extras to merge over the stored payload; blank values clear their key. */
    fun masterPayloadExtras(kind: String, extras: MasterExtras): Map<String, Any?> {
        val k = kind.trim().uppercase()
        val service = k == "SERVICE"
        val recipe = extras.recipe.filter { it.itemMasterId.isNotBlank() }
        return linkedMapOf(
            FIELD_DURATION to if (service) decimal(extras.durationMinutes)?.toInt() else null,
            FIELD_SAC to extras.sacCode.trim().ifBlank { null },
            FIELD_PACKAGE_SESSIONS to if (service) decimal(extras.packageSessions)?.toInt() else null,
            FIELD_PACKAGE_VALIDITY to if (service) decimal(extras.packageValidityDays)?.toInt() else null,
            FIELD_RECIPE to if (service && recipe.isNotEmpty()) {
                recipe.map {
                    linkedMapOf<String, Any?>(
                        "itemMasterId" to it.itemMasterId,
                        "itemName" to it.itemName.ifBlank { null },
                        "qtyPerService" to decimal(it.qtyPerService)?.stripTrailingZeros()?.toPlainString(),
                        "unit" to it.unit,
                    ).filterValues { v -> v != null }
                }
            } else null,
            FIELD_COMMISSION to if (k == "STAFF") decimal(extras.commissionRatePct)?.stripTrailingZeros()?.toPlainString() else null,
            "commissionOnTips" to if (k == "STAFF" && extras.commissionOnTips) true else null,
            FIELD_REORDER to if (k in REORDER_KINDS) decimal(extras.reorderLevel)?.stripTrailingZeros()?.toPlainString() else null,
        )
    }

    /** Stock items a service recipe or a retail add-on can draw from. */
    fun stockMasters(masters: List<OperatingMasterDto>?): List<OperatingMasterDto> =
        masters.orEmpty().filter { it.kind.uppercase() in RETAIL_KINDS && !it.status.equals("INACTIVE", true) }

    fun serviceMaster(masters: List<OperatingMasterDto>?, masterId: String?, name: String?): OperatingMasterDto? {
        val list = masters.orEmpty().filter { it.kind.equals("SERVICE", true) }
        return list.firstOrNull { !masterId.isNullOrBlank() && it.id == masterId }
            ?: list.firstOrNull { !name.isNullOrBlank() && it.name.trim().equals(name.trim(), true) }
    }

    /** Booking duration autofill: the SERVICE master's `durationMinutes`, else null (keep current). */
    fun durationForService(masters: List<OperatingMasterDto>?, masterId: String?, name: String?): Int? =
        payloadInt(serviceMaster(masters, masterId, name)?.payload, FIELD_DURATION)?.takeIf { it in MIN_DURATION..MAX_DURATION }

    fun sacForService(masters: List<OperatingMasterDto>?, masterId: String?, name: String?): String? =
        payloadText(serviceMaster(masters, masterId, name)?.payload, FIELD_SAC)

    fun packageDefaults(master: OperatingMasterDto?): Pair<Int?, Int?> =
        payloadInt(master?.payload, FIELD_PACKAGE_SESSIONS) to payloadInt(master?.payload, FIELD_PACKAGE_VALIDITY)

    fun isPackageService(master: OperatingMasterDto?): Boolean = (packageDefaults(master).first ?: 0) > 0

    // ------------------------------------------------------------------ slot availability

    data class SlotCheck(val free: Boolean, val message: String?)

    /**
     * Free / busy check against the IST slot grid for the chosen staff and room. Null when the
     * grid does not cover the requested window (another day) — the server still checks CS06.
     */
    fun slotAvailability(grid: ConsumerSlotGridDto?, staffName: String?, roomName: String?, startIso: String?, minutes: Int): SlotCheck? {
        grid ?: return null
        val start = ConsumerCapture.parseInstant(startIso)?.toInstant() ?: return null
        val end = start.plusSeconds(minutes.coerceAtLeast(1) * 60L)
        fun busy(slots: List<com.example.momentra.data.api.ConsumerSlotDto>): Boolean? {
            val overlapping = slots.filter {
                val s = ConsumerCapture.parseInstant(it.startsAt)?.toInstant() ?: return@filter false
                val e = ConsumerCapture.parseInstant(it.endsAt)?.toInstant() ?: return@filter false
                s < end && e > start
            }
            if (overlapping.isEmpty()) return null
            return overlapping.any { !it.free }
        }
        val staff = staffName?.trim()?.takeIf { it.isNotEmpty() }?.let { name ->
            grid.staff.firstOrNull { it.name.equals(name, true) }?.let { busy(it.slots) }
        }
        val room = roomName?.trim()?.takeIf { it.isNotEmpty() }?.let { name ->
            grid.rooms.firstOrNull { it.name.equals(name, true) }?.let { busy(it.slots) }
        }
        return when {
            staff == true -> SlotCheck(false, ConsumerCapture.STAFF_OVERLAP)
            room == true -> SlotCheck(false, "This room already has an overlapping appointment.")
            staff == false || room == false -> SlotCheck(true, "Slot is free (IST).")
            else -> null
        }
    }

    /** Free IST slot labels (HH:mm) for one staff member, for the booking time hint. */
    fun freeSlotLabels(grid: ConsumerSlotGridDto?, staffName: String?, limit: Int = 8): List<String> {
        val name = staffName?.trim().orEmpty()
        if (grid == null || name.isEmpty()) return emptyList()
        return grid.staff.firstOrNull { it.name.equals(name, true) }?.slots.orEmpty().filter { it.free }.map { it.label }.take(limit)
    }

    // ------------------------------------------------------------------ Finalize Charge extras

    data class SplitPart(val method: String, val amount: String)

    data class ChargeExtras(
        val tipAmount: String = "",
        val billDiscountAmount: String = "",
        val split: List<SplitPart> = emptyList(),
        val customerCreditApplied: String = "",
        val redeemGrantEventId: String? = null,
        val redeemNextSession: Int? = null,
        val sellPackage: Boolean = false,
        val packageMasterId: String? = null,
        val packageSessions: String = "",
        val packageValidUntil: String = "",
    ) {
        val redeeming: Boolean get() = !redeemGrantEventId.isNullOrBlank()
    }

    /** Line total before GST / discount / tip (quantity × unit price, or the quick amount). */
    fun grossOf(amount: String?, lines: List<OperatingLineBody>): BigDecimal? {
        if (lines.isNotEmpty()) {
            return lines.fold(BigDecimal.ZERO) { total, line ->
                val qty = decimal(line.quantity) ?: BigDecimal.ONE
                val price = decimal(line.unitPrice) ?: BigDecimal.ZERO
                total + qty.multiply(price) - (decimal(line.discount) ?: BigDecimal.ZERO)
            }
        }
        return decimal(amount)
    }

    /** Payable preview = gross − bill discount + tip (GST is added by the server on the taxable part). */
    fun payablePreview(gross: BigDecimal?, extras: ChargeExtras): BigDecimal? {
        gross ?: return null
        val discount = decimal(extras.billDiscountAmount) ?: BigDecimal.ZERO
        val tip = decimal(extras.tipAmount) ?: BigDecimal.ZERO
        return (gross - discount).max(BigDecimal.ZERO) + tip
    }

    /** Cash still to collect once deposit and customer credit cover part of the bill. */
    fun cashDue(payable: BigDecimal?, deposit: BigDecimal?, extras: ChargeExtras): BigDecimal? {
        payable ?: return null
        val credit = decimal(extras.customerCreditApplied) ?: BigDecimal.ZERO
        return (payable - (deposit ?: BigDecimal.ZERO) - credit).max(BigDecimal.ZERO)
    }

    fun validateChargeExtras(
        extras: ChargeExtras,
        gross: BigDecimal?,
        paymentState: String?,
        counterpartyName: String?,
        creditBalance: BigDecimal? = null,
        lines: List<OperatingLineBody> = emptyList(),
        itemized: Boolean = true,
    ): Map<String, String> {
        val errors = linkedMapOf<String, String>()
        val tip = extras.tipAmount.takeIf { it.isNotBlank() }?.let { decimal(it) }
        if (extras.tipAmount.isNotBlank() && (tip == null || tip < BigDecimal.ZERO)) errors[FIELD_TIP] = "Tip cannot be negative."
        val discount = extras.billDiscountAmount.takeIf { it.isNotBlank() }?.let { decimal(it) }
        if (extras.billDiscountAmount.isNotBlank()) {
            when {
                discount == null || discount < BigDecimal.ZERO -> errors[FIELD_DISCOUNT] = "Bill discount cannot be negative."
                gross != null && discount > gross -> errors[FIELD_DISCOUNT] = "Bill discount cannot be more than the bill."
            }
        }
        if (lines.any { it.lineKind == "RETAIL" } && !itemized) errors[FIELD_RETAIL] = "Retail add-ons need an itemized charge."
        if (lines.any { it.lineKind == "RETAIL" && (it.itemMasterId.isNullOrBlank() || (decimal(it.quantity) ?: BigDecimal.ZERO) <= BigDecimal.ZERO) }) {
            errors[FIELD_RETAIL] = "Pick the retail product and a quantity."
        }
        val named = !counterpartyName.isNullOrBlank()
        val credit = extras.customerCreditApplied.takeIf { it.isNotBlank() }?.let { decimal(it) }
        if (extras.customerCreditApplied.isNotBlank()) {
            when {
                credit == null || credit < BigDecimal.ZERO -> errors[FIELD_CREDIT] = "Customer credit cannot be negative."
                !named -> errors[FIELD_CREDIT] = "A named client is required to apply customer credit."
                creditBalance != null && credit > creditBalance -> errors[FIELD_CREDIT] = "Customer credit is more than the client balance."
            }
        }
        if (extras.redeeming && extras.sellPackage) errors[FIELD_PACKAGE] = "Sell a package or redeem one, not both."
        if (extras.redeeming && !named) errors[FIELD_PACKAGE] = "Choose the client whose package is redeemed."
        if (extras.sellPackage) {
            if (!named) errors[FIELD_GRANT] = "A named client is required to sell a package."
            val sessions = extras.packageSessions.takeIf { it.isNotBlank() }?.let { decimal(it) }
            if (extras.packageSessions.isNotBlank() && (sessions == null || sessions < BigDecimal.ONE || sessions > BigDecimal(500))) {
                errors[FIELD_GRANT] = "A package needs 1 to 500 sessions."
            }
            if (extras.packageValidUntil.isNotBlank() && !Regex("""^\d{4}-\d{2}-\d{2}$""").matches(extras.packageValidUntil.trim())) {
                errors[FIELD_GRANT] = "Package validity must be a date (YYYY-MM-DD)."
            }
        }
        val parts = extras.split.filter { it.amount.isNotBlank() }
        if (parts.isNotEmpty()) {
            val pay = ConsumerCapture.paymentState(paymentState)
            when {
                parts.size > MAX_SPLITS -> errors[FIELD_SPLIT] = "Use at most $MAX_SPLITS payment methods."
                parts.any { it.method.uppercase() !in PAYMENT_METHODS } -> errors[FIELD_SPLIT] = "Choose a payment method for every split."
                parts.any { (decimal(it.amount) ?: BigDecimal.ZERO) <= BigDecimal.ZERO } -> errors[FIELD_SPLIT] = "Each split needs an amount above zero."
                pay == "PAY_LATER" -> errors[FIELD_SPLIT] = "Pay later takes no payment now."
            }
        }
        return errors
    }

    /** Split total must match the cash taken now (server re-checks against the posted total). */
    fun splitMismatch(extras: ChargeExtras, cashNow: BigDecimal?): String? {
        val parts = extras.split.filter { it.amount.isNotBlank() }
        if (parts.isEmpty() || cashNow == null) return null
        val sum = parts.fold(BigDecimal.ZERO) { t, p -> t + (decimal(p.amount) ?: BigDecimal.ZERO) }
        return if ((sum - cashNow).abs() > BigDecimal("0.005")) "Split payments must add up to the amount received." else null
    }

    /** Merge the P1 charge extras into the Finalize Charge contract (only keys that are set). */
    fun applyChargeExtras(contract: OperatingContractBody, extras: ChargeExtras?, serviceMasterId: String? = null, sacCode: String? = null): OperatingContractBody {
        extras ?: return contract
        val split = extras.split.filter { it.amount.isNotBlank() }.map {
            ConsumerSplitPaymentBody(method = it.method.uppercase(), amount = decimal(it.amount)?.toPlainString() ?: it.amount)
        }
        return contract.copy(
            serviceMasterId = serviceMasterId ?: contract.serviceMasterId,
            sacCode = sacCode ?: contract.sacCode,
            tipAmount = decimal(extras.tipAmount)?.takeIf { it > BigDecimal.ZERO }?.toPlainString(),
            billDiscountAmount = decimal(extras.billDiscountAmount)?.takeIf { it > BigDecimal.ZERO }?.toPlainString(),
            splitPayments = split.takeIf { it.isNotEmpty() },
            paymentMethod = if (split.size == 1) split.first().method else contract.paymentMethod,
            customerCreditApplied = decimal(extras.customerCreditApplied)?.takeIf { it > BigDecimal.ZERO }?.toPlainString(),
            packageRedemption = extras.redeemGrantEventId?.takeIf { it.isNotBlank() }?.let {
                ConsumerPackageRedemptionBody(grantEventId = it, sessionNumber = extras.redeemNextSession)
            },
            packageGrant = if (extras.sellPackage) {
                ConsumerPackageGrantBody(
                    packageMasterId = extras.packageMasterId?.ifBlank { null },
                    totalSessions = decimal(extras.packageSessions)?.toInt(),
                    validUntil = extras.packageValidUntil.trim().ifBlank { null },
                )
            } else null,
        )
    }

    /** Retail add-on line on an itemized charge (posts one ISSUE from the product's stock). */
    fun retailLine(master: OperatingMasterDto, quantity: String, unitPrice: String?): OperatingLineBody = OperatingLineBody(
        itemName = master.name,
        quantity = decimal(quantity)?.stripTrailingZeros()?.toPlainString() ?: "1",
        unit = master.unit?.ifBlank { null } ?: "pc",
        unitPrice = decimal(unitPrice)?.toPlainString() ?: master.sellPrice,
        lineKind = "RETAIL",
        itemMasterId = master.id,
    )

    /** Active, unexpired packages with sessions left for [client]. */
    fun redeemablePackages(block: ConsumerP1ProjectionDto?, client: String?): List<ConsumerPackageBalanceDto> {
        val who = client?.trim()?.lowercase().orEmpty()
        if (who.isEmpty()) return emptyList()
        return block?.packages.orEmpty().filter {
            it.customer?.trim()?.lowercase() == who && !it.expired && it.remainingSessions > 0
        }
    }

    fun nextSession(pkg: ConsumerPackageBalanceDto): Int = pkg.usedSessions + 1

    fun packageLabel(pkg: ConsumerPackageBalanceDto): String =
        "${pkg.title} · session ${nextSession(pkg)} of ${pkg.totalSessions}" + (pkg.validUntil?.let { " · until ${it.take(10)}" } ?: "")

    fun creditBalance(block: ConsumerP1ProjectionDto?, client: String?): BigDecimal? {
        val who = client?.trim()?.lowercase().orEmpty()
        if (who.isEmpty() || block == null) return null
        return block.credits.firstOrNull { it.clientName.trim().lowercase() == who }?.let { decimal(it.balance) } ?: BigDecimal.ZERO
    }

    // ------------------------------------------------------------------ cancel / no-show

    data class CancelExtras(val disposition: String? = null, val fee: String = "")

    data class FeePreview(val retained: BigDecimal, val refunded: BigDecimal, val credited: BigDecimal, val feeDue: BigDecimal)

    fun dispositionWire(label: String?): String? =
        DEPOSIT_DISPOSITIONS[label?.trim()] ?: label?.trim()?.uppercase()?.takeIf { it in DEPOSIT_DISPOSITIONS.values }

    /** Mirrors `applyConsumerDepositDisposition`: what the deposit does with this fee. */
    fun feePreview(deposit: BigDecimal?, fee: BigDecimal?, disposition: String?): FeePreview {
        val held = (deposit ?: BigDecimal.ZERO).max(BigDecimal.ZERO)
        val wire = dispositionWire(disposition)
        val charge = when {
            wire == "FORFEIT" && (fee == null || fee <= BigDecimal.ZERO) -> held
            else -> (fee ?: BigDecimal.ZERO).max(BigDecimal.ZERO)
        }
        if (held <= BigDecimal.ZERO) return FeePreview(BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, charge)
        return when (wire) {
            "FORFEIT" -> FeePreview(held, BigDecimal.ZERO, BigDecimal.ZERO, (charge - held).max(BigDecimal.ZERO))
            "REFUND" -> {
                val kept = charge.min(held)
                FeePreview(kept, held - kept, BigDecimal.ZERO, (charge - kept).max(BigDecimal.ZERO))
            }
            "CREDIT" -> {
                val kept = charge.min(held)
                FeePreview(kept, BigDecimal.ZERO, held - kept, (charge - kept).max(BigDecimal.ZERO))
            }
            else -> FeePreview(BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, charge)
        }
    }

    fun validateCancel(action: String?, extras: CancelExtras, hasDeposit: Boolean): Map<String, String> {
        val errors = linkedMapOf<String, String>()
        val wire = ConsumerCapture.statusAction(action)
        if (wire != "CANCEL" && wire != "NO_SHOW") return errors
        if (extras.fee.isNotBlank()) {
            val fee = decimal(extras.fee)
            if (fee == null || fee < BigDecimal.ZERO) errors[FIELD_FEE] = "The fee cannot be negative."
        }
        if (hasDeposit && dispositionWire(extras.disposition) == null) {
            errors[FIELD_DISPOSITION] = "Choose forfeit, refund or credit for the deposit."
        }
        return errors
    }

    fun applyCancel(contract: OperatingContractBody, action: String?, extras: CancelExtras?): OperatingContractBody {
        extras ?: return contract
        val wire = ConsumerCapture.statusAction(action)
        if (wire != "CANCEL" && wire != "NO_SHOW") return contract
        val fee = decimal(extras.fee)?.takeIf { it >= BigDecimal.ZERO }?.toPlainString()
        return contract.copy(
            depositDisposition = dispositionWire(extras.disposition),
            cancellationFee = if (wire == "CANCEL") fee else null,
            noShowFee = if (wire == "NO_SHOW") fee else null,
        )
    }

    /** Live deposits (COLLECTION) sitting on a booking. */
    fun depositOn(activity: List<OperatingActivityDto>, bookingId: String?): BigDecimal {
        val id = bookingId?.trim().orEmpty()
        if (id.isEmpty()) return BigDecimal.ZERO
        return activity.filter {
            it.eventType.equals("COLLECTION", true) && it.parentEventId == id &&
                !it.approvalStatus.equals("REJECTED", true) &&
                it.status?.uppercase() !in setOf("VOIDED", "VOID", "CANCELLED", "REVERSED")
        }.fold(BigDecimal.ZERO) { t, row -> t + (decimal(row.amount) ?: BigDecimal.ZERO) }
    }

    // ------------------------------------------------------------------ RETURN refund / credit note

    data class RefundInput(
        val parentEventId: String?,
        val parent: OperatingActivityDto? = null,
        val amount: String?,
        val disposition: String?,
        val reason: String? = null,
        val counterpartyName: String? = null,
        val method: String? = null,
        val idempotencyKey: String? = null,
        val occurredAt: String? = null,
    )

    /** Refund targets: posted SERVICE charges and bookings that hold a deposit. */
    fun refundTargets(activity: List<OperatingActivityDto>): List<OperatingActivityDto> = activity.filter { row ->
        val live = !row.approvalStatus.equals("REJECTED", true) &&
            row.status?.uppercase() !in setOf("VOIDED", "VOID", "REVERSED", "SUPERSEDED")
        live && (
            row.eventType.equals("SERVICE", true) ||
                (row.eventType.equals("APPOINTMENT", true) && depositOn(activity, row.id) > BigDecimal.ZERO)
            )
    }

    fun refundDispositionWire(label: String?): String? =
        REFUND_DISPOSITIONS[label?.trim()] ?: label?.trim()?.uppercase()?.takeIf { it in REFUND_DISPOSITIONS.values }

    fun validateRefund(input: RefundInput): Map<String, String> {
        val errors = linkedMapOf<String, String>()
        if (input.parentEventId.isNullOrBlank()) errors[FIELD_REFUND_PARENT] = "Choose the charge or booking to refund."
        val amount = decimal(input.amount)
        if (amount == null || amount <= BigDecimal.ZERO) errors[FIELD_REFUND_AMOUNT] = "Enter a refund amount above zero."
        val parentAmount = decimal(input.parent?.amount)
        if (amount != null && parentAmount != null && input.parent?.eventType.equals("SERVICE", true) && amount > parentAmount) {
            errors[FIELD_REFUND_AMOUNT] = "Refund cannot be more than the refundable amount."
        }
        val wire = refundDispositionWire(input.disposition)
        if (wire == null) errors[FIELD_REFUND_DISPOSITION] = "Choose cash refund or customer credit."
        val client = input.counterpartyName?.trim()?.ifBlank { null } ?: input.parent?.counterpartyName?.trim()?.ifBlank { null }
        if (wire == "CUSTOMER_CREDIT" && client == null) errors[ConsumerCapture.FIELD_COUNTERPARTY] = "A named client is required for customer credit."
        return errors
    }

    /** SVC Refund quick action → RETURN against the charge / booking (never a stock return). */
    fun refundDraft(input: RefundInput): OperatingCaptureDraft? {
        if (validateRefund(input).isNotEmpty()) return null
        val wire = refundDispositionWire(input.disposition)!!
        val client = input.counterpartyName?.trim()?.ifBlank { null } ?: input.parent?.counterpartyName?.trim()?.ifBlank { null }
        return OperatingCaptureDraft(
            eventType = "RETURN",
            title = if (wire == "CASH_REFUND") "Refund" else "Credit note",
            amount = decimal(input.amount)!!.toPlainString(),
            note = input.reason?.trim()?.ifBlank { null },
            channelName = input.parent?.channelName?.trim()?.ifBlank { null } ?: ConsumerCapture.DEFAULT_CHANNEL,
            counterpartyName = client,
            paymentStatus = if (wire == "CASH_REFUND") "PAID" else "NONE",
            occurredAt = input.occurredAt?.trim()?.ifBlank { null } ?: ConsumerCapture.nowIso(),
            parentEventId = input.parentEventId?.trim(),
            contract = OperatingContractBody(
                refundDisposition = wire,
                returnDirection = "CUSTOMER",
                goodsOutcome = "NOT_RETURNED",
                returnReason = input.reason?.trim()?.take(80)?.ifBlank { null },
                paymentMethod = if (wire == "CASH_REFUND") input.method?.trim()?.uppercase()?.takeIf { it in PAYMENT_METHODS } else null,
            ),
            idempotencyKey = input.idempotencyKey,
        )
    }

    // ------------------------------------------------------------------ invoice + View-all cards

    data class Card(val title: String, val rows: List<Pair<String, String>>, val tone: String = "NEUTRAL")

    private fun amountText(currency: String?, raw: String?): String =
        raw?.let { decimal(it) }?.let { "${if (currency.isNullOrBlank() || currency == "INR") "₹" else "$currency "}${money(it)}" } ?: "—"

    /** Reprint extras rendered under the invoice lines (only the parts the invoice carries). */
    fun invoiceRows(invoice: ConsumerServiceInvoiceDto?, currency: String?): List<Pair<String, String>> {
        invoice ?: return emptyList()
        return buildList {
            invoice.invoiceNumber?.let { add("Invoice" to it) }
            invoice.sacCode?.let { add("SAC" to it) }
            invoice.grossAmount?.let { add("Gross" to amountText(currency, it)) }
            invoice.billDiscountAmount?.let { add("Bill discount" to "−" + amountText(currency, it)) }
            invoice.tipAmount?.let { add("Tip (not taxed)" to amountText(currency, it)) }
            invoice.depositApplied?.let { add("Deposit applied" to amountText(currency, it)) }
            invoice.customerCreditApplied?.let { add("Credit applied" to amountText(currency, it)) }
            invoice.splitPayments.forEach { add("Paid · ${it.method}" to amountText(currency, it.amount)) }
            invoice.packageRedemption?.let { add("Package session" to "${it.sessionNumber ?: "—"} of ${it.totalSessions ?: "—"}") }
            invoice.packageGrant?.let { add("Package sold" to "${it.totalSessions ?: "—"} sessions" + (it.validUntil?.let { d -> " · until $d" } ?: "")) }
            invoice.refunded?.let { add("Refunded" to amountText(currency, it)) }
        }
    }

    private fun clientRow(c: ConsumerClientHistoryDto, currency: String?): Pair<String, String> =
        c.clientName to listOfNotNull(
            "${c.visits} visit" + if (c.visits == 1) "" else "s",
            c.lastVisit?.let { "last $it" },
            c.daysSinceLastVisit?.let { "$it d ago" },
            c.totalSpend?.let { amountText(currency, it) },
        ).joinToString(" · ")

    /** P1 View-all cards for one widget; empty when the widget has no P1 extras. */
    fun viewAllCards(detail: ConsumerWidgetDetailDto?, currency: String?): List<Card> {
        detail ?: return emptyList()
        val cards = mutableListOf<Card>()
        detail.schedule?.let { schedule ->
            cards += Card(
                "Today's schedule (IST)",
                if (schedule.isEmpty()) listOf("No bookings today" to "")
                else schedule.map { "${it.startLabel}–${it.endLabel} · ${it.title}" to listOfNotNull(it.clientName, it.staffName, it.roomName).joinToString(" · ") },
            )
        }
        detail.slotGrid?.let { grid ->
            val rows = (grid.staff.map { "Staff · ${it.name}" to "${it.freeSlots} free · ${it.bookedMinutes} min booked" } +
                grid.rooms.map { "Room · ${it.name}" to "${it.freeSlots} free · ${it.bookedMinutes} min booked" })
            if (rows.isNotEmpty()) cards += Card("Slot availability · ${grid.day}", rows)
        }
        detail.staff?.takeIf { it.isNotEmpty() }?.let { staff ->
            cards += Card(
                "Staff utilization & commission",
                staff.map {
                    it.staffName to listOfNotNull(
                        "${it.completedMinutes}/${it.bookedMinutes} min",
                        it.completionPct?.let { p -> "$p% done" },
                        it.commissionEarned?.let { c -> "commission ${amountText(currency, c)}" + (it.commissionRatePct?.let { r -> " @ $r%" } ?: "") },
                        it.tips?.takeIf { t -> (decimal(t) ?: BigDecimal.ZERO) > BigDecimal.ZERO }?.let { t -> "tips ${amountText(currency, t)}" },
                    ).joinToString(" · ")
                },
            )
        }
        detail.lowStock?.takeIf { it.isNotEmpty() }?.let { low ->
            cards += Card(
                "Low stock (reorder level)",
                low.map { it.itemName to "on hand ${plain(it.onHand)}${it.unit?.let { u -> " $u" } ?: ""} · reorder at ${plain(it.reorderLevel)}" },
                tone = "WARNING",
            )
        }
        detail.packages?.takeIf { it.isNotEmpty() }?.let { packages ->
            cards += Card(
                "Packages",
                packages.map { "${it.customer ?: "—"} · ${it.title}" to it.label + (if (it.expired) " · expired" else it.validUntil?.let { d -> " · until ${d.take(10)}" } ?: "") },
            )
        }
        detail.credits?.takeIf { it.isNotEmpty() }?.let { credits ->
            cards += Card("Customer credit", credits.map { it.clientName to amountText(currency, it.balance) })
        }
        detail.deposits?.let { d ->
            val rows = listOfNotNull(
                d.retained?.let { "Deposits retained" to amountText(currency, it) },
                d.refunded?.let { "Deposits refunded" to amountText(currency, it) },
                d.credited?.let { "Deposits credited" to amountText(currency, it) },
                d.feesDue?.let { "Fees due" to amountText(currency, it) },
            )
            if (rows.isNotEmpty()) cards += Card("Cancel / no-show deposits", rows)
        }
        detail.clients?.takeIf { it.isNotEmpty() }?.let { clients ->
            cards += Card("Client visit history", clients.take(20).map { clientRow(it, currency) })
        }
        detail.winBack?.let { wb ->
            if (wb.over30.isNotEmpty()) cards += Card("Win-back · 30+ days", wb.over30.map { clientRow(it, currency) }, tone = "WARNING")
            if (wb.over60.isNotEmpty()) cards += Card("Win-back · 60+ days", wb.over60.map { clientRow(it, currency) }, tone = "NEGATIVE")
        }
        return cards
    }

    private fun plain(value: Double): String = BigDecimal.valueOf(value).stripTrailingZeros().toPlainString()

    /** True when an ISO instant is today on the IST calendar. */
    fun isIstToday(iso: String?, now: OffsetDateTime = OffsetDateTime.now()): Boolean {
        val at = ConsumerCapture.parseInstant(iso) ?: return false
        val zone = java.time.ZoneId.of(TIME_ZONE)
        return at.atZoneSameInstant(zone).toLocalDate() == now.atZoneSameInstant(zone).toLocalDate()
    }
}

/** Compose state for the P1 capture extras; lives on `CaptureForm.svc` (Consumer only). */
class ConsumerP1FormState {
    var tipAmount by mutableStateOf("")
    var billDiscountAmount by mutableStateOf("")
    var splitOn by mutableStateOf(false)
    var split by mutableStateOf(listOf(ConsumerP1.SplitPart("UPI", ""), ConsumerP1.SplitPart("CASH", "")))
    var customerCreditApplied by mutableStateOf("")
    var redeemGrantEventId by mutableStateOf<String?>(null)
    var redeemNextSession by mutableStateOf<Int?>(null)
    var sellPackage by mutableStateOf(false)
    var packageSessions by mutableStateOf("")
    var packageValidUntil by mutableStateOf("")
    var retailOn by mutableStateOf(false)
    var retailMasterId by mutableStateOf<String?>(null)
    var retailQty by mutableStateOf("1")
    var retailPrice by mutableStateOf("")
    var disposition by mutableStateOf<String?>(null)
    var fee by mutableStateOf("")
    var refundDisposition by mutableStateOf("Cash refund")
    var refundMethod by mutableStateOf("CASH")
    var autoDurationFor by mutableStateOf<String?>(null)

    fun chargeExtras(serviceMasterId: String? = null): ConsumerP1.ChargeExtras = ConsumerP1.ChargeExtras(
        tipAmount = tipAmount,
        billDiscountAmount = billDiscountAmount,
        split = if (splitOn) split else emptyList(),
        customerCreditApplied = customerCreditApplied,
        redeemGrantEventId = redeemGrantEventId,
        redeemNextSession = redeemNextSession,
        sellPackage = sellPackage,
        packageMasterId = serviceMasterId,
        packageSessions = packageSessions,
        packageValidUntil = packageValidUntil,
    )

    fun cancelExtras(): ConsumerP1.CancelExtras = ConsumerP1.CancelExtras(disposition = disposition, fee = fee)
}
