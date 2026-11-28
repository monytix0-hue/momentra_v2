package com.example.momentra.ui.shell.business.shared

import com.example.momentra.data.api.OperatingMasterBody
import com.example.momentra.data.api.OperatingMasterUpdateBody

/**
 * What the master form collects, independent of Compose. Keeping the draft as plain data
 * means the body mapping (trims, blanks-to-null, GST-on-rate) can be unit tested without
 * a running composition.
 */
// Callers: OperatingMastersSheet OperatingMasterForm (SKU save) + OperatingMasterMappingTest.
// Existing draft mapper; writes OperatingMasterBody.conversionToBase. No duplicate purpose.
// Instruction: Pass 1 leftover BS-04 packaging conversion + Pass 2/3 master reuse.
data class OperatingMasterDraft(
    val kind: String,
    val name: String = "",
    val code: String = "",
    val unit: String = "",
    val sellPrice: String = "",
    val purchasePrice: String = "",
    val mrp: String = "",
    val hsn: String = "",
    val gstRate: String = "",
    val salePriceIncludesGst: String = "",
    val purchasePriceIncludesGst: String = "",
    val gstin: String = "",
    val billingState: String = "",
    val parentMasterId: String = "",
    /** BS-04 — packaging units → base unit (e.g. 12 for a dozen carton). */
    val conversionToBase: String = "",
    /** Unit dimension: count | mass | volume | length | area. */
    val dimension: String = "",
    /** First-class barcode (also mirrored into Trading payload). */
    val barcode: String = "",
    /** First-class inventory tracking flag. */
    val tracked: Boolean? = null,
    val momentId: String? = null,
    /** DST-FORM — REGISTERED · COMPOSITION · UNREGISTERED · NOT_SURE (stored in payload). */
    val gstRegistration: String = "",
    /** ACTIVE · INACTIVE; blank leaves the server default / current value. */
    val status: String = "",
    /** Distribution extras merged over the existing payload (never drops retail keys). */
    val payload: Map<String, Any?>? = null,
) {
    /** Blank strings mean "not supplied", never an empty value on the wire. */
    internal fun String.nz(): String? = trim().ifBlank { null }

    /**
     * GST applicability is derived: a rate is the only thing that makes a master taxable.
     * Without a rate the master stays out of the GST position instead of defaulting to 0%.
     */
    val gstApplicable: String? get() = gstRate.nz()?.let { "YES" }

    private fun includesCode(raw: String): String? = when (raw.trim().uppercase()) {
        "YES", "GST INCLUDED IN PRICE", "INCLUSIVE" -> "YES"
        "NO", "GST ADDED SEPARATELY", "EXCLUSIVE" -> "NO"
        else -> null
    }

    fun toCreateBody(): OperatingMasterBody = OperatingMasterBody(
        kind = kind,
        name = name.trim(),
        code = code.nz(),
        momentId = momentId,
        unit = unit.nz(),
        conversionToBase = conversionToBase.nz(),
        dimension = dimension.nz(),
        barcode = barcode.nz(),
        tracked = tracked,
        sellPrice = sellPrice.nz(),
        mrp = mrp.nz(),
        purchasePrice = purchasePrice.nz(),
        gstApplicable = gstApplicable,
        gstRate = gstRate.nz(),
        salePriceIncludesGst = includesCode(salePriceIncludesGst),
        purchasePriceIncludesGst = includesCode(purchasePriceIncludesGst),
        hsn = hsn.nz(),
        gstin = gstin.nz(),
        billingState = billingState.nz(),
        parentMasterId = parentMasterId.nz(),
        gstRegistration = gstRegistration.nz(),
        payload = payload,
        status = status.nz(),
    )

    fun toUpdateBody(expectedVersion: Int): OperatingMasterUpdateBody = OperatingMasterUpdateBody(
        name = name.trim(),
        code = code.nz(),
        unit = unit.nz(),
        conversionToBase = conversionToBase.nz(),
        dimension = dimension.nz(),
        barcode = barcode.nz(),
        tracked = tracked,
        sellPrice = sellPrice.nz(),
        mrp = mrp.nz(),
        purchasePrice = purchasePrice.nz(),
        gstApplicable = gstApplicable,
        gstRate = gstRate.nz(),
        salePriceIncludesGst = includesCode(salePriceIncludesGst),
        purchasePriceIncludesGst = includesCode(purchasePriceIncludesGst),
        hsn = hsn.nz(),
        gstin = gstin.nz(),
        billingState = billingState.nz(),
        parentMasterId = parentMasterId.nz(),
        status = status.nz(),
        payload = payload?.let { extras -> gstRegistration.nz()?.let { extras + ("gstRegistration" to it) } ?: extras },
        expectedVersion = expectedVersion,
    )

    /** A master must be named before it can be saved. */
    val canSave: Boolean get() = name.isNotBlank()
}

/**
 * The operator-facing words must map onto the contract's fixed vocabulary, because a stray
 * literal is a rejected write rather than a validation message the operator can act on.
 */
object OperatingStockReasons {
    /** The only reasons `operating-retail-contract.ts` accepts, in their wire case. */
    val accepted = setOf("opening", "stocktake", "damage", "waste", "return", "correction", "TRANSFER", "loss", "expiry")

    fun reasonCode(label: String): String? {
        val key = label.trim().lowercase()
        if (key.isBlank()) return null
        return when (key) {
            "opening", "opening count", "opening stock" -> "opening"
            "stocktake", "count", "stock count", "cycle count" -> "stocktake"
            "damage", "damaged" -> "damage"
            "waste" -> "waste"
            "return", "returned" -> "return"
            "correction", "replenishment", "replenish" -> "correction"
            "transfer", "move" -> "TRANSFER"
            // DST-QA-06 — loss is approval-gated on the server; expiry writes off a batch.
            "loss", "loss / theft", "theft", "lost" -> "loss"
            "expiry", "expired" -> "expiry"
            else -> "correction"
        }
    }

    /** A transfer's own reason, or the closest accepted code. */
    fun contractCode(label: String): String? = reasonCode(label)

    /** Retail Figma chips use Set current / Add / Reduce; legacy IN / OUT / COUNT still map. */
    fun stockAction(label: String): String {
        val key = label.trim().lowercase()
        return when {
            key == "out" || key == "reduce" || key == "issued" || key.startsWith("reduce") -> "REDUCE"
            key == "set" || key == "count" || key.startsWith("set") -> "SET"
            key == "transfer" || key == "move" || key.startsWith("transfer") -> "TRANSFER"
            key == "in" || key == "add" || key == "received" || key.startsWith("add") -> "ADD"
            else -> "ADD"
        }
    }

    fun ownership(label: String): String =
        if (label.trim().uppercase().startsWith("CONSIGN")) "CONSIGNMENT" else "OWNED"

    fun holdStatus(label: String): String =
        if (label.trim().equals("No hold", ignoreCase = true)) "RELEASED" else "HELD"
}
