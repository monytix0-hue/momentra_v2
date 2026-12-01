package com.example.momentra.ui.shell.business.shared

/**
 * Mirrored Figma TRD-QA-01…12 copy catalog (SoT with iOS `TradingQuickAddCopy.swift`).
 * Brand prefix is `{brand} Trading · ` where blank brand falls back to `"Trading"`.
 */
object TradingQuickAddCopy {

    const val MORE_DETAILS_LABEL = "More details · notes, attachments, tags"

    fun context(mode: String, brand: String?): String {
        val prefix = brand.orEmpty().ifBlank { "Trading" }
        val suffix = contextSuffix(mode) ?: return "$prefix Trading"
        return "$prefix Trading · $suffix"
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
            "Freezes an open order or dispatch at its current amount. Release explicitly — no auto-unfreeze."
        "TRANSFER" ->
            "Moves quantity between two locations. No sale or purchase — stock only changes place."
        "REPRINT" ->
            "Re-prints a previously posted document. Never posts a new event or changes the original."
        else -> "One capture posts one event. Nothing here rewrites an approved record."
    }

    /** Entry-mode-aware WHY for PURCHASE (Quick cost vs Itemized), matching Distribution's split. */
    fun why(mode: String, entryMode: String?): String {
        if (mode.uppercase() != "PURCHASE") return why(mode)
        return if (entryMode.orEmpty().contains("Item", ignoreCase = true)) PURCHASE_WHY_ITEMIZED else PURCHASE_WHY_QUICK
    }

    const val PURCHASE_WHY_QUICK =
        "Quick cost records the supplier invoice and payable only — no goods state and no stock. Switch to Itemized to receive goods (now / part / later). Payable remains until Payment allocates."
    const val PURCHASE_WHY_ITEMIZED =
        "Part received adds stock only for the received qty per line; pending qty waits for Delivery → Incoming. Payable = supplier invoice total − paid, until Payment allocates."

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
        "HOLD" -> "Hold record"
        "TRANSFER" -> "Confirm transfer"
        "REPRINT" -> "Reprint · duplicate copy"
        else -> "Save"
    }

    /**
     * Sticky footer meta for TRD-QA sheets. Prefer [amountRaw] from typed amount or
     * itemized lines total so money modes always echo ₹ when a total exists.
     */
    fun stickyMeta(
        mode: String,
        currency: String = "INR",
        amountRaw: String? = null,
        receivedRaw: String? = null,
        paymentChoice: String? = null,
        receiptState: String? = null,
        quantity: String? = null,
        unit: String? = null,
        approvalChoice: String? = null,
    ): String {
        val shown = formatStickyAmount(currency, amountRaw)
        val choice = paymentChoice.orEmpty()
        val receipt = receiptState.orEmpty()
        return when (mode.uppercase()) {
            "SALE" -> when {
                choice.equals("Part paid", ignoreCase = true) -> {
                    val total = amountRaw?.toBigDecimalOrNull()
                    val paid = receivedRaw?.toBigDecimalOrNull()
                    if (total != null && paid != null && total > paid) {
                        "Part paid · ${formatStickyAmount(currency, (total - paid).toPlainString())} stays in AR"
                    } else if (shown != "—") {
                        "Part paid · $shown stays in AR"
                    } else {
                        "Part paid · remaining stays in AR"
                    }
                }
                choice.equals("Received", ignoreCase = true) ->
                    if (shown != "—") "Received · $shown · no open AR" else "Received · no open AR"
                else ->
                    if (shown != "—") "Pay later · $shown stays in AR" else "Pay later · full amount stays in AR"
            }
            "PURCHASE" -> {
                val goods = when {
                    receipt.contains("later", ignoreCase = true) ||
                        receipt.contains("Await", ignoreCase = true) ||
                        receipt.contains("pending", ignoreCase = true) -> "goods pending"
                    else -> "goods received now"
                }
                when {
                    choice.equals("Part paid", ignoreCase = true) ->
                        if (shown != "—") "$shown payable · part paid · $goods" else "Part paid · payable remains"
                    choice.equals("Paid", ignoreCase = true) ->
                        if (shown != "—") "Paid · $shown · $goods" else "Paid · $goods"
                    else ->
                        if (shown != "—") "$shown payable · $goods" else "Payable · $goods"
                }
            }
            "COLLECTION", "PAYMENT" -> "Allocated $shown of $shown"
            "SPEND" -> when {
                choice.equals("Paid", ignoreCase = true) ->
                    if (shown != "—") "Paid · $shown · expense + disbursement" else "Paid · posts expense + disbursement"
                else ->
                    if (shown != "—") "Pay later · $shown · needs payee" else "Pay later · needs payee"
            }
            "STOCK" -> {
                val qty = quantity?.ifBlank { null } ?: amountRaw?.ifBlank { null } ?: "—"
                val u = unit?.ifBlank { null } ?: "pc"
                "Prior — → $qty → result $u"
            }
            "RETURN" -> {
                val qty = quantity?.ifBlank { null } ?: "0"
                "Credit $shown · +$qty pc to stock"
            }
            "BUDGET", "TARGET" ->
                if (shown != "—") "Revision $shown · v3 replaces v2 · prior kept" else "v3 replaces v2 · prior kept"
            "UPDATE", "ISSUE" -> "Adds to Needs Attention"
            "APPROVAL" ->
                if (approvalChoice.equals("Reimburse", ignoreCase = true)) {
                    "Reimburse posts a separate payment"
                } else {
                    "Decision only · money is separate"
                }
            "ORDER" -> "Commitment $shown · nothing posted"
            "SHIPMENT", "DELIVERY" -> {
                val qty = quantity?.ifBlank { null } ?: "—"
                "−$qty pc stock · money stays on Collection"
            }
            else -> if (shown != "—") shown else "Draft · Nothing saved yet"
        }
    }

    private fun formatStickyAmount(currency: String, raw: String?): String {
        val value = raw?.trim().orEmpty()
        if (value.isEmpty() || value == "—") return "—"
        return formatOperatingAmount(currency, value, visible = true)
    }

    // ---- Empty source states — trading terminology (dealer/principal, not customer/supplier) ----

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
            "COLLECTION" -> "${who.ifBlank { "This dealer" }} has no unpaid or part-paid sales. Record a sale first, or pick another dealer. Collection never creates a sale."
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
}
