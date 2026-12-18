import SwiftUI

enum BizMasterEntity: String, CaseIterable, Identifiable {
    case products, materials, categories, units, customers, suppliers, locations, accounts

    var id: String { rawValue }

    var title: String {
        switch self {
        case .products: return "Products"
        case .materials: return "Materials"
        case .categories: return "Categories"
        case .units: return "Units"
        case .customers: return "Customers"
        case .suppliers: return "Suppliers"
        case .locations: return "Locations"
        case .accounts: return "Payment accounts"
        }
    }

    var subtitle: String {
        switch self {
        case .products: return "Products and services shared across Moments"
        case .materials: return "Raw and packaging materials"
        case .categories: return "Category and subcategory tree"
        case .units: return "Units of measure and conversions"
        case .customers: return "Canonical party with customer role"
        case .suppliers: return "Canonical party with supplier role"
        case .locations: return "Stores, warehouses, production sites"
        case .accounts: return "Cash, bank, and settlement accounts"
        }
    }

    var accent: Color {
        switch self {
        case .products, .materials: return Color(red: 0.47, green: 0.91, blue: 0.74)
        case .categories: return Color(red: 1.0, green: 0.81, blue: 0.44)
        case .units: return Color(red: 0.46, green: 0.85, blue: 0.98)
        case .customers, .suppliers: return Color(red: 0.74, green: 0.66, blue: 0.98)
        case .locations: return Color(red: 1.0, green: 0.61, blue: 0.20)
        case .accounts: return MomentraTokens.business
        }
    }

    var formFields: [String] {
        switch self {
        case .products: return ["Product name", "Category", "Subcategory", "Unit", "Selling price", "GST %", "HSN"]
        case .materials: return ["Material name", "Category", "Unit", "Purchase cost", "GST %", "HSN"]
        case .categories: return ["Category name", "Parent category"]
        case .units: return ["Unit name", "Symbol", "Base unit", "Conversion factor"]
        case .customers: return ["Customer name", "Phone", "Email", "GSTIN", "Address"]
        case .suppliers: return ["Supplier name", "Phone", "Email", "GSTIN", "Address"]
        case .locations: return ["Location name", "Type", "Address"]
        case .accounts: return ["Account name", "Type", "Currency", "Opening balance"]
        }
    }

    var createCommand: String? {
        switch self {
        case .products: return "CreateProduct"
        case .materials: return "CreateMaterial"
        case .categories: return "CreateCategory"
        case .units: return "CreateUnitConversion"
        case .customers: return "CreateCustomer"
        case .suppliers: return "CreateSupplier"
        case .locations: return "CreateLocation"
        case .accounts: return nil
        }
    }
}
