package com.example.momentra.ui.shell.business.shared

object OperatingLovKindMatch {

    private val productKinds = setOf("PRODUCT", "SKU", "BATCH", "PART", "MATERIAL", "RAW", "BOM", "ITEM")

    private val buyerKinds = setOf("BUYER", "CUSTOMER", "PRINCIPAL", "DEALER", "PARTY", "CONTACT")

    private val supplierKinds = setOf("SUPPLIER", "VENDOR", "PRINCIPAL", "DEALER", "PARTY", "CONTACT")

    private val payeeKinds = setOf("VENDOR", "SUPPLIER", "PRINCIPAL", "PAYEE", "PARTY", "STAFF", "CONTACT")

    private val staffKinds = setOf("STAFF", "PERSON", "PEOPLE", "TEAM", "EMPLOYEE", "CONTACT")

    private val locationKinds = setOf("WAREHOUSE", "LOCATION", "DEPOT", "GODOWN", "ROUTE", "SITE")

    private val channelKinds = setOf("CHANNEL", "ROUTE", "BEAT")

    private val partyKindsForSupplySet =
        setOf("CUSTOMER", "BUYER", "SUPPLIER", "PRINCIPAL", "DEALER", "VENDOR")

    fun masterMatchesLovKind(pickerKind: String, masterKind: String): Boolean {
        val picker = pickerKind.uppercase()
        val master = masterKind.uppercase()
        return when (picker) {
            "PRODUCT" -> master in productKinds || master.isBlank()
            "UOM", "UNIT" -> master in setOf("UOM", "UNIT") || master in productKinds
            "BUYER", "CUSTOMER" -> master in buyerKinds
            "SUPPLIER" -> master in supplierKinds
            "PAYEE" -> master in payeeKinds
            "STAFF" -> master in staffKinds
            "LOCATION" -> master in locationKinds
            "CHANNEL" -> master in channelKinds
            "CARRIER" -> master in setOf("CARRIER", "TRANSPORTER", "ROUTE", "VEHICLE")
            "EXPENSE_TYPE", "EXPENSE_CATEGORY" ->
                master in setOf("EXPENSE_CATEGORY", "EXPENSE_TYPE", "CATEGORY")
            else -> master == picker
        }
    }

    fun partyKindsForSupply(): Set<String> = partyKindsForSupplySet
}

fun resolveOperatingCompanyId(
    selectedCompanyId: String?,
    momentCompanyId: String?,
    projectionCompanyId: String?,
): String? = sequenceOf(selectedCompanyId, momentCompanyId, projectionCompanyId)
    .mapNotNull { it?.takeIf(String::isNotBlank) }
    .firstOrNull()