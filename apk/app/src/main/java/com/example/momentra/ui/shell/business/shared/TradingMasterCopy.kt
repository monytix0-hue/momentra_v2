package com.example.momentra.ui.shell.business.shared

/**
 * Trading · Northstar masters copy + form extras (TRD-MASTER / TRD-FORM).
 *
 * Figma `rknfN9EikSCdqmqXogR29o`: party `5:17995`, godown / branch `5:18086`, SKU `5:18165`,
 * price list `5:18290`. Extras persist in `operating_master.payload` (backend
 * `DISTRIBUTION_MASTER_PAYLOAD_KEYS`, no migration). iOS twin: `TradingMasterExtras` in
 * `DistributionMasterExtras.swift`.
 */
object TradingMasterCopy {

    fun tabTitle(tab: OperatingMasterTab): String = when (tab) {
        OperatingMasterTab.Principals -> "Suppliers & buyers"
        OperatingMasterTab.Catalogue -> "Catalogue & SKU"
        OperatingMasterTab.Locations -> "Godowns & branches"
        OperatingMasterTab.PriceLists -> "Price lists"
        OperatingMasterTab.Invite -> "Invite & QR"
    }

    fun tabSubtitle(tab: OperatingMasterTab): String = when (tab) {
        OperatingMasterTab.Principals -> "Party master · GSTIN drives ITC on GRN"
        OperatingMasterTab.Catalogue -> "SKU master · supplier, HSN, GST, MRP + case size before it appears in SO / PO"
        OperatingMasterTab.Locations -> "Warehouse, depot or route · stock point + beat"
        OperatingMasterTab.PriceLists -> "Buyer price list · SKU rates, scheme %, valid dates before a Sales Order can use it"
        OperatingMasterTab.Invite -> "Invite grants a role and its access. Joining ≠ approval ≠ payment."
    }

    fun tabNote(tab: OperatingMasterTab): String = when (tab) {
        OperatingMasterTab.Principals ->
            "Party is a master write. GSTIN state code decides CGST+SGST vs IGST on GRN / invoice. PO save is commitment only."
        OperatingMasterTab.Catalogue ->
            "Create SKU is a master write. SO and PO only pick saved SKUs; GST posts on invoice / GRN, not on save."
        OperatingMasterTab.Locations ->
            "Warehouses are stock points; routes are beats. SKUs pick a default warehouse; transfers move stock between them."
        OperatingMasterTab.PriceLists ->
            "Price list is a master write. Sales Orders pick rates from it; stock and ledger move only on dispatch and invoice."
        OperatingMasterTab.Invite -> "Invite grants a role and its access. Joining ≠ approval ≠ payment."
    }

    fun newCta(tab: OperatingMasterTab): String = when (tab) {
        OperatingMasterTab.Principals -> "+ New supplier / buyer"
        OperatingMasterTab.Catalogue -> "+ New SKU"
        OperatingMasterTab.Locations -> "+ New godown / branch"
        OperatingMasterTab.PriceLists -> "+ New price list"
        OperatingMasterTab.Invite -> "Done"
    }

    fun formTitle(tab: OperatingMasterTab, editingName: String?): String = when {
        editingName != null -> "Edit $editingName"
        tab == OperatingMasterTab.Principals -> "New supplier / buyer"
        tab == OperatingMasterTab.Catalogue -> "Create SKU"
        tab == OperatingMasterTab.Locations -> "Add godown / branch"
        tab == OperatingMasterTab.PriceLists -> "Create price list"
        else -> "New ${tab.singular}"
    }

    fun saveCta(tab: OperatingMasterTab): String = when (tab) {
        OperatingMasterTab.Principals -> "Save party"
        OperatingMasterTab.Catalogue -> "Save SKU"
        OperatingMasterTab.Locations -> "Save godown / branch"
        OperatingMasterTab.PriceLists -> "Save price list"
        OperatingMasterTab.Invite -> "Done"
    }

    fun saveFootnote(tab: OperatingMasterTab): String = when (tab) {
        OperatingMasterTab.Principals -> "Party saved · available in PO / SO"
        OperatingMasterTab.Catalogue -> "Master saved · now in Products and the SKU browser"
        OperatingMasterTab.Locations -> "Saved · beat ready"
        OperatingMasterTab.PriceLists -> "Master saved · now in Products and the SKU browser"
        OperatingMasterTab.Invite -> "Roles apply on join"
    }

    // ---- TRD-FORM party `5:17995` ----

    /** Figma: Regular / Composition / Unregistered (Regular = REGISTERED on the wire). */
    val gstRegistrations = listOf(
        "Regular" to "REGISTERED",
        "Composition" to "COMPOSITION",
        "Unregistered" to "UNREGISTERED",
    )

    val partyCategories = listOf("Staples", "Personal care", "Snacks", "Home care")

    val paymentTerms = listOf("Cash", "Net 7 days", "Net 15 days", "Net 30 days")

    /** Status chips: Active / Preferred / Inactive. Preferred is ACTIVE + `payload.preferred`. */
    val partyStatuses = listOf("Active" to "ACTIVE", "Preferred" to "PREFERRED", "Inactive" to "INACTIVE")

    fun partyStatusChip(status: String?, preferred: Boolean): String = when {
        status.equals("INACTIVE", ignoreCase = true) -> "INACTIVE"
        preferred -> "PREFERRED"
        else -> "ACTIVE"
    }

    /** Chip → (wire status, preferred flag). */
    fun partyStatusWire(chip: String): Pair<String, Boolean> = when (chip.uppercase()) {
        "INACTIVE" -> "INACTIVE" to false
        "PREFERRED" -> "ACTIVE" to true
        else -> "ACTIVE" to false
    }

    // ---- TRD-FORM godown / branch `5:18086` ----

    val challanPrinters = listOf("DC printer 1", "Label printer", "Van app only")

    val holdsStock = listOf("Staples", "Beverages", "Personal care", "Home care", "Snacks")

    /** Figma: Active / Paused. Paused stores INACTIVE (no stock moves to or from it). */
    val locationStatuses = listOf("Active" to "ACTIVE", "Paused" to "INACTIVE")

    // ---- TRD-FORM SKU `5:18165` ----

    val skuCategories = listOf("Staples", "Beverages", "Personal care", "Home care", "Snacks")

    val trackBatchOptions = listOf("On · FEFO on dispatch" to "ON", "Off" to "OFF")

    val statuses = listOf("Active" to "ACTIVE", "Inactive" to "INACTIVE")

    // ---- TRD-FORM price list `5:18290` ----

    val priceListChannels = listOf("Retail", "Wholesale", "Modern trade", "HoReCa", "Institutional", "Online")

    fun payloadList(payload: Map<String, Any?>?, key: String): List<String> =
        (payload?.get(key) as? List<*>)?.mapNotNull { it?.toString()?.takeIf { s -> s.isNotBlank() } }.orEmpty()

    /** Toggle [value] in a multi-select chip list (Holds stock). */
    fun toggle(current: List<String>, value: String): List<String> =
        if (current.any { it.equals(value, ignoreCase = true) }) current.filterNot { it.equals(value, ignoreCase = true) } else current + value

    fun isTrading(subtype: String?): Boolean = subtype.equals("TRADING_WHOLESALE", ignoreCase = true)
}
