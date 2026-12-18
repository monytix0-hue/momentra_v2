package com.example.momentra.ui.business

import androidx.compose.ui.graphics.Color

/**
 * Shared master-data entities from momentra_shared_master_data_v1.html.
 * Field lists are coverage from the pack — not invented required columns.
 */
enum class BizMasterEntity(
    val title: String,
    val subtitle: String,
    val accent: Color,
    val formFields: List<String>,
    val createCommand: String?,
) {
    PRODUCTS(
        "Products",
        "Products and services shared across Moments",
        Color(0xFF79E9BC),
        listOf("Product name", "Category", "Subcategory", "Unit", "Selling price", "GST %", "HSN"),
        "CreateProduct",
    ),
    MATERIALS(
        "Materials",
        "Raw and packaging materials",
        Color(0xFF79E9BC),
        listOf("Material name", "Category", "Unit", "Purchase cost", "GST %", "HSN"),
        "CreateMaterial",
    ),
    CATEGORIES(
        "Categories",
        "Category and subcategory tree",
        Color(0xFFFFCF71),
        listOf("Category name", "Parent category"),
        "CreateCategory",
    ),
    UNITS(
        "Units",
        "Units of measure and conversions",
        Color(0xFF76D9FA),
        listOf("Unit name", "Symbol", "Base unit", "Conversion factor"),
        "CreateUnitConversion",
    ),
    CUSTOMERS(
        "Customers",
        "Canonical party with customer role",
        Color(0xFFBCA8FA),
        listOf("Customer name", "Phone", "Email", "GSTIN", "Address"),
        "CreateCustomer",
    ),
    SUPPLIERS(
        "Suppliers",
        "Canonical party with supplier role",
        Color(0xFFBCA8FA),
        listOf("Supplier name", "Phone", "Email", "GSTIN", "Address"),
        "CreateSupplier",
    ),
    LOCATIONS(
        "Locations",
        "Stores, warehouses, production sites",
        Color(0xFFFF9B32),
        listOf("Location name", "Type", "Address"),
        "CreateLocation",
    ),
    ACCOUNTS(
        "Payment accounts",
        "Cash, bank, and settlement accounts",
        Color(0xFF00DCA0),
        listOf("Account name", "Type", "Currency", "Opening balance"),
        null, // enable via RecordOpeningCash/Bank; list via GET accounts
    ),
}

object BusinessMasterCatalog {
    val entities: List<BizMasterEntity> = BizMasterEntity.entries
}
