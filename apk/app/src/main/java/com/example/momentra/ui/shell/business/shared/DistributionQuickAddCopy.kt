package com.example.momentra.ui.shell.business.shared

/**
 * Mirrored Figma DST-QA-01…12 copy catalog (SoT with iOS `DistributionQuickAddCopy.swift`).
 * Brand prefix is `{brand} Distribution · ` where blank brand falls back to `"Distribution"`.
 *
 * Core context/WHY/CTA strings match Trading Figma (verified on DST frames). HOLD / TRANSFER /
 * REPRINT WHY bodies are Distribution-specific from DST-QA-HOLD / TRANSFER / REPRINT.
 */
object DistributionQuickAddCopy {

    const val MORE_DETAILS_LABEL = "More details · notes, attachments, tags"

    fun context(mode: String, brand: String?): String {
        val prefix = brand.orEmpty().ifBlank { "Distribution" }
        val suffix = contextSuffix(mode) ?: return "$prefix Distribution"
        return "$prefix Distribution · $suffix"
    }

    fun contextSuffix(mode: String): String? = when (mode.uppercase()) {
        "SALE" -> "Sale ≠ receipt · stock only on dispatch"
        "PURCHASE" -> "Purchase ≠ payment · stock only when received"
        "COLLECTION" -> "Never posts a new sale · allocates to open AR"
        "PAYMENT", "REIMBURSE" -> "Never posts a new purchase · allocates to open AP"
        "SPEND" -> "Expense ≠ payment · payable if unpaid"
        "STOCK" -> "Reconciliation/adjustment — not a purchase"
        "RETURN" -> "Reversal only · stock changes need explicit goods movement"
        "BUDGET", "TARGET" -> "Versioned plan · never mutates past actuals"
        "UPDATE", "ISSUE" -> "Operational only — never money or stock by inference"
        "APPROVAL" -> "Approval ≠ disbursement · maker-checker aware"
        "ORDER" -> "Commitment only — no sale, purchase, stock, or money"
        "SHIPMENT", "DELIVERY" -> "Physical movement only — not a new sale or purchase"
        "HOLD" -> "Freeze open order or dispatch"
        "TRANSFER" -> "Move qty between locations"
        "REPRINT" -> "Read only · never posts"
        else -> null
    }

    fun why(mode: String): String = when (mode.uppercase()) {
        "SALE" ->
            "Mode chips re-render the form — item fields hidden in Quick amount. Part paid posts one sale + linked partial receipt + remaining AR. Itemized total is read-only sum of lines."
        "PURCHASE" ->
            "Itemized + received-now adds stock; receive-later leaves goods pending for Delivery → Incoming. Payable remains until Payment allocates."
        "COLLECTION" ->
            "Single-source default; multi-allocation only when enabled. Allocations must equal collection amount — no over-allocation."
        "PAYMENT", "REIMBURSE" ->
            "Only unpaid/part-paid posted purchase/expense sources. Sum of allocations must equal payment."
        "SPEND" ->
            "Paid posts expense + linked disbursement once. Pay later requires payee and due date when policy demands."
        "STOCK" ->
            "Set current reconciles to a target qty. Never invents a purchase or sale. Amount-only sales do not move stock."
        "RETURN" ->
            "Credit cannot exceed eligible source. Stock changes only when goods movement is explicit — not inferred from credit amount."
        "BUDGET", "TARGET" ->
            "Preserves prior version. Pulse Target & Budget uses the effective version for the selected period."
        "UPDATE", "ISSUE" ->
            "Issue fields appear only for Issue mode. Creates Needs Attention + Activity entries, not financial facts."
        "APPROVAL" ->
            "Only role-authorized actions shown. Self-approval blocked when maker-checker enabled. Reimburse posts payment separately from approval."
        "ORDER" ->
            "Save creates commitment. Record Sale / Record Purchase select eligible orders and prefill unexecuted lines. Direct sale without order remains allowed."
        "SHIPMENT", "DELIVERY" ->
            "Outgoing reduces undelivered sale qty + stock once. Incoming reduces unreceived purchase qty + increases stock. Money settlement stays on Collection/Payment."
        "HOLD" ->
            "Hold pauses a delivery order. No dispatch, no stock move and no GST; resume continues the same DO."
        "TRANSFER" ->
            "Transfer moves stock between warehouses at cost: − from, + to on confirm. No revenue, no AP, and no GST within the same GSTIN (inter-state branch transfer needs an e-way bill)."
        "REPRINT" ->
            "Reprint re-renders the posted invoice with the same number and GST split (IGST for inter-state dealers). No new sale, no stock or AR change."
        else -> "One capture posts one event. Nothing here rewrites an approved record."
    }

    /** DST-QA-02 — Quick cost (`5:7204`) vs Itemized (`5:12093`) carry different WHY bodies. */
    fun why(mode: String, entryMode: String?): String {
        if (mode.uppercase() != "PURCHASE") return why(mode)
        return if (entryMode.orEmpty().contains("Item", ignoreCase = true)) PURCHASE_WHY_ITEMIZED else PURCHASE_WHY_QUICK
    }

    const val PURCHASE_WHY_QUICK =
        "Quick cost records the supplier invoice and payable only — no goods state and no stock. Switch to Itemized to receive goods (now / part / later). Payable remains until Payment allocates."
    const val PURCHASE_WHY_ITEMIZED =
        "Part received adds stock only for the received qty per line; pending qty waits for Delivery → Incoming. Payable = supplier invoice total − paid, until Payment allocates."

    /** Approval sheet: Reimburse hands off to Record Payment (`DST-QA-APPROVAL`). */
    fun cta(mode: String, approvalChoice: String?): String =
        if (mode.uppercase() == "APPROVAL" && approvalChoice.equals("Reimburse", ignoreCase = true)) {
            "Continue to Record Payment"
        } else {
            cta(mode)
        }

    fun stickyApproval(choice: String?): String = when {
        choice.equals("Reimburse", ignoreCase = true) -> "Approval ≠ payment · posts in Record Payment"
        choice.equals("Reject", ignoreCase = true) -> "Reject · reason required · nothing posts"
        else -> "Decision only · maker-checker aware"
    }

    // ---- Empty source states (`39:15815`, `44:17101`, `44:17159`) ----

    fun emptyTitle(mode: String): String? = when (mode.uppercase()) {
        "COLLECTION" -> "NOTHING TO COLLECT"
        "PAYMENT", "REIMBURSE" -> "NOTHING TO PAY"
        "RETURN" -> "NOTHING TO RETURN"
        "SHIPMENT", "DELIVERY" -> "NOTHING TO DELIVER"
        else -> null
    }

    fun emptyBody(mode: String, party: String? = null, returnDirection: String? = null): String {
        val who = party?.trim().orEmpty()
        return when (mode.uppercase()) {
            "COLLECTION" -> "${who.ifBlank { "This customer" }} has no unpaid or part-paid sales. Record a sale first, or pick another customer. Collection never creates a sale."
            "PAYMENT", "REIMBURSE" -> "${who.ifBlank { "This supplier" }} has no unpaid or part-paid purchases or expenses. Record a purchase first, or pick another supplier. Payment never creates a purchase."
            "RETURN" -> {
                val supplier = returnDirection?.contains("Supplier", ignoreCase = true) == true
                if (supplier) {
                    "${who.ifBlank { "This party" }} has no posted purchase with returnable qty or amount. A return needs an eligible source — no free-standing debit note."
                } else {
                    "${who.ifBlank { "This party" }} has no posted sale with returnable qty or amount. A return needs an eligible source — no free-standing credit note."
                }
            }
            "SHIPMENT", "DELIVERY" -> "${who.ifBlank { "This party" }} has no undelivered sale or unreceived purchase qty. Delivery never creates a sale or purchase."
            else -> "Nothing is open for this Quick Add."
        }
    }

    fun stickyEmpty(mode: String): String = when (mode.uppercase()) {
        "COLLECTION" -> "Nothing to allocate"
        else -> "Nothing to record"
    }

    // ---- Sticky footers ----

    const val SALE_CUSTOMER_REQUIRED = "Customer is required for Pay later — anonymous only for fully received sales."

    /** `5:7126` / `44:17332` / `34:16767` sale footers. */
    fun saleFooter(paymentChoice: String?, amountRaw: String?, receivedRaw: String?): String? {
        val amount = parse(amountRaw)
        val received = parse(receivedRaw)
        return when {
            paymentChoice.equals("Part paid", ignoreCase = true) -> {
                if (amount == null || amount.signum() <= 0) return "Part paid · balance stays in AR"
                val open = (amount - (received ?: java.math.BigDecimal.ZERO)).max(java.math.BigDecimal.ZERO)
                "Part paid · ${inr(open)} stays in AR"
            }
            paymentChoice.equals("Received", ignoreCase = true) || paymentChoice.equals("Walk-in", ignoreCase = true) ->
                if (amount == null || amount.signum() <= 0) "Received · settled · no AR" else "Received · ${inr(amount)} settled · no AR"
            paymentChoice.equals("Pay later", ignoreCase = true) -> "Pay later · full amount stays in AR"
            else -> null
        }
    }

    fun validationFooter(count: Int): String =
        if (count == 1) "1 field needs attention · draft kept" else "$count fields need attention · draft kept"

    /** DST-QA-06 `5:7447` — "Prior 184 → +16 → 200 pc". */
    fun stockFooter(action: String?, priorRaw: String?, quantityRaw: String?, unit: String?): String? {
        val prior = parse(priorRaw) ?: return null
        val qty = parse(quantityRaw) ?: return null
        val key = action.orEmpty().lowercase()
        val result = when {
            key.startsWith("set") -> qty
            key.startsWith("reduce") -> prior - qty
            else -> prior + qty
        }
        val delta = result - prior
        val sign = if (delta.signum() >= 0) "+" else "−"
        val u = unit.orEmpty().ifBlank { "pc" }
        return "Prior ${plain(prior)} → $sign${plain(delta.abs())} → ${plain(result)} $u"
    }

    /** DST-QA-08 `5:6839` budget preview — header, delta, and footnote. */
    fun budgetPreviewTitle(fromVersion: Int, period: String): String =
        "PREVIEW · V$fromVersion → V${fromVersion + 1} · ${period.uppercase()}"

    fun budgetDelta(previousRaw: String?, newRaw: String?): String? {
        val previous = parse(previousRaw) ?: return null
        val next = parse(newRaw) ?: return null
        val delta = next - previous
        val sign = if (delta.signum() >= 0) "+" else "−"
        val pct = if (previous.signum() == 0) null else delta.abs().multiply(java.math.BigDecimal(100))
            .divide(previous, 0, java.math.RoundingMode.HALF_UP)
        return "$sign${inr(delta.abs())}" + (pct?.let { " ($sign$it%)" } ?: "")
    }

    fun budgetFootnote(fromVersion: Int): String = "v${fromVersion + 1} replaces v$fromVersion · prior kept"

    /** DST-QA-07 supplier return `5:12352` — "Debit ₹12,000 · +10 pc to stock". */
    fun supplierReturnFooter(amountRaw: String?, quantityRaw: String?, unit: String?, toStock: Boolean): String? {
        val amount = parse(amountRaw) ?: return null
        val qty = parse(quantityRaw)
        val goods = if (toStock && qty != null && qty.signum() > 0) " · +${plain(qty)} ${unit.orEmpty().ifBlank { "pc" }} to stock" else ""
        return "Debit ${inr(amount)}$goods"
    }

    fun customerReturnFooter(amountRaw: String?, quantityRaw: String?, unit: String?, toStock: Boolean): String? {
        val amount = parse(amountRaw) ?: return null
        val qty = parse(quantityRaw)
        val goods = if (toStock && qty != null && qty.signum() > 0) " · +${plain(qty)} ${unit.orEmpty().ifBlank { "pc" }} to stock" else ""
        return "Credit ${inr(amount)}$goods"
    }

    // ---- Payment method (`43:16820`) ----

    val PAYMENT_METHODS = listOf("Cash", "UPI", "Bank", "Cheque")

    fun paymentMethodCode(label: String?): String? = when (label?.trim()?.lowercase()) {
        null, "" -> null
        "cash" -> "CASH"
        "upi" -> "UPI"
        "bank", "bank transfer", "neft", "rtgs", "imps" -> "BANK"
        "cheque", "check" -> "CHEQUE"
        "card" -> "CARD"
        else -> "OTHER"
    }

    fun referenceRequired(methodLabel: String?): Boolean =
        paymentMethodCode(methodLabel).let { it == "UPI" || it == "CHEQUE" }

    fun referenceLabel(methodLabel: String?): String = when (paymentMethodCode(methodLabel)) {
        "UPI" -> "UPI reference (M)"
        "CHEQUE" -> "Cheque no. (M)"
        else -> "Reference (O)"
    }

    fun referenceMissing(methodLabel: String?): String =
        if (paymentMethodCode(methodLabel) == "CHEQUE") "Cheque number is required." else "UPI reference is required."

    // ---- formatting ----

    internal fun parse(raw: String?): java.math.BigDecimal? =
        raw?.filter { it.isDigit() || it == '.' || it == '-' }?.takeIf { it.isNotBlank() }?.toBigDecimalOrNull()

    private fun plain(value: java.math.BigDecimal): String = value.stripTrailingZeros().toPlainString()

    /** ₹ with Indian grouping: 120000 → ₹1,20,000; keeps paise only when present. */
    fun inr(value: java.math.BigDecimal): String {
        val scaled = value.setScale(2, java.math.RoundingMode.HALF_UP)
        val whole = scaled.toBigInteger().abs().toString()
        val paise = scaled.remainder(java.math.BigDecimal.ONE).abs().movePointRight(2).toInt()
        val grouped = if (whole.length <= 3) whole else {
            val head = whole.dropLast(3)
            val tail = whole.takeLast(3)
            head.reversed().chunked(2).joinToString(",").reversed() + "," + tail
        }
        val sign = if (scaled.signum() < 0) "−" else ""
        return "$sign₹$grouped" + if (paise != 0) ".%02d".format(paise) else ""
    }

    fun cta(mode: String): String = when (mode.uppercase()) {
        "SALE" -> "Save sale"
        "PURCHASE" -> "Save purchase"
        "COLLECTION" -> "Save collection"
        "PAYMENT" -> "Save payment"
        "SPEND" -> "Save expense"
        "STOCK" -> "Save stock update"
        "RETURN" -> "Save return"
        "BUDGET", "TARGET" -> "Save revision"
        "UPDATE", "ISSUE" -> "Post"
        "APPROVAL" -> "Confirm action"
        "ORDER" -> "Save order"
        "SHIPMENT", "DELIVERY" -> "Save delivery"
        "HOLD" -> "Hold DO"
        "TRANSFER" -> "Confirm transfer"
        "REPRINT" -> "Reprint · duplicate copy"
        else -> "Save"
    }
}
