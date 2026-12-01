package com.example.momentra.ui.shell.business.shared

/**
 * Trading / Distribution party lists. Role is `operating_master.kind`
 * (BUYER / SUPPLIER / PRINCIPAL / DEALER) — already accepted by the API.
 */
enum class PartyMasterSection {
    SUPPLIERS,
    BUYERS,
    ;

    fun kinds(): Set<String> = when (this) {
        SUPPLIERS -> SUPPLIER_KINDS
        BUYERS -> BUYER_KINDS
    }

    fun title(distribution: Boolean): String = when (this) {
        SUPPLIERS -> if (distribution) "Principals" else "Suppliers"
        BUYERS -> if (distribution) "Dealers" else "Buyers"
    }

    fun singular(distribution: Boolean): String = when (this) {
        SUPPLIERS -> if (distribution) "principal" else "supplier"
        BUYERS -> if (distribution) "dealer" else "buyer"
    }

    fun newCta(distribution: Boolean): String = "+ New ${singular(distribution)}"

    fun formTitle(distribution: Boolean, editingName: String?): String =
        if (editingName != null) "Edit $editingName" else "New ${singular(distribution)}"

    fun saveCta(distribution: Boolean): String = "Save ${singular(distribution)}"

    fun createKind(distribution: Boolean): String = when (this) {
        SUPPLIERS -> if (distribution) "PRINCIPAL" else "SUPPLIER"
        BUYERS -> if (distribution) "DEALER" else "BUYER"
    }

    companion object {
        val SUPPLIER_KINDS = setOf("SUPPLIER", "PRINCIPAL", "VENDOR")
        val BUYER_KINDS = setOf("BUYER", "CUSTOMER", "DEALER")

        fun fromKind(kind: String): PartyMasterSection =
            if (kind.uppercase() in BUYER_KINDS) BUYERS else SUPPLIERS
    }
}
