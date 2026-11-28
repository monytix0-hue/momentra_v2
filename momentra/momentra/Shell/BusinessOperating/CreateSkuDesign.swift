import SwiftUI
import UIKit

/// International-standard Create SKU rules: packaging conversion, dimension
/// mapping, and can-save validation. Shared by the form and unit tests.
enum CreateSkuRules {
    private static let packagingCodes: Set<String> = ["PACK", "BOX", "CARTON", "DOZEN"]

    static func unitCode(_ unit: String) -> String {
        let raw = unit.trimmingCharacters(in: .whitespacesAndNewlines)
        if raw.isEmpty { return "" }
        if let hit = OperatingSeedUoms.all.first(where: {
            $0.code.compare(raw, options: .caseInsensitive) == .orderedSame
                || $0.label.compare(raw, options: .caseInsensitive) == .orderedSame
        }) {
            return hit.code.uppercased()
        }
        let n = raw.uppercased()
            .replacingOccurrences(of: " (PC)", with: "")
            .replacingOccurrences(of: "(PC)", with: "")
            .replacingOccurrences(of: " (12 PC)", with: "")
            .replacingOccurrences(of: "(12 PC)", with: "")
            .trimmingCharacters(in: .whitespacesAndNewlines)
        switch n {
        case "PC", "PIECE", "PIECE (PC)", "PCS": return "PC"
        case "SQ FT", "SQFT": return "SQ FT"
        case "SQ M", "SQM": return "SQ M"
        case "FOOT", "FT": return "FOOT"
        default: return n
        }
    }

    static func needsPackConversion(_ unit: String) -> Bool {
        if OperatingSeedUoms.needsPackConversion(unit) { return true }
        return packagingCodes.contains(unitCode(unit))
    }

    static func defaultConversion(_ unit: String) -> String? {
        unitCode(unit) == "DOZEN" ? "12" : nil
    }

    static func conversionAfterSelecting(unit: String, current: String) -> String {
        guard needsPackConversion(unit) else { return current }
        let trimmed = current.trimmingCharacters(in: .whitespacesAndNewlines)
        if !trimmed.isEmpty { return current }
        return defaultConversion(unit) ?? ""
    }

    static func conversionIsValid(unit: String, conversion: String) -> Bool {
        guard needsPackConversion(unit) else { return true }
        let trimmed = conversion.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let value = Double(trimmed), value > 0 else { return false }
        return true
    }

    static func resolvedConversion(unit: String, conversion: String) -> String? {
        guard needsPackConversion(unit) else { return nil }
        let trimmed = conversion.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? nil : trimmed
    }

    static func canSave(name: String, unit: String, conversion: String) -> Bool {
        !name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            && conversionIsValid(unit: unit, conversion: conversion)
    }

    static func dimension(forCategory category: String) -> String {
        switch category.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() {
        case "mass": return "mass"
        case "volume": return "volume"
        case "length": return "length"
        case "area": return "area"
        default: return "count"
        }
    }

    static func category(forUnit unit: String) -> String {
        OperatingSeedUoms.all.first(where: {
            $0.code.compare(unit, options: .caseInsensitive) == .orderedSame
                || $0.label.compare(unit, options: .caseInsensitive) == .orderedSame
        })?.category ?? OperatingSeedUoms.categories.first ?? "Count"
    }

    /// Dark ink `#1C1917` on bright amber / lime / gold; white on deep accents.
    static func onAccent(_ accent: Color) -> Color {
        Color(argb: onAccentARGB(argb(from: accent)))
    }

    static func onAccentARGB(_ accent: UInt32) -> UInt32 {
        let r = Double((accent >> 16) & 0xFF) / 255.0
        let g = Double((accent >> 8) & 0xFF) / 255.0
        let b = Double(accent & 0xFF) / 255.0
        func lin(_ c: Double) -> Double { c <= 0.04045 ? c / 12.92 : pow((c + 0.055) / 1.055, 2.4) }
        let luminance = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
        return luminance > 0.42 ? 0xFF1C1917 : 0xFFFFFFFF
    }

    private static func argb(from color: Color) -> UInt32 {
        #if canImport(UIKit)
        let ui = UIColor(color)
        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
        ui.getRed(&r, green: &g, blue: &b, alpha: &a)
        return (UInt32(a * 255) << 24) | (UInt32(r * 255) << 16) | (UInt32(g * 255) << 8) | UInt32(b * 255)
        #else
        return 0xFFFFFFFF
        #endif
    }
}

struct OperatingMasterPalette: Equatable {
    let subtype: String
    let badge: String
    let accent: UInt32
    let accentSoft: UInt32
    let canvas: UInt32
    let surface: UInt32
    let inset: UInt32
    let border: UInt32
    let ink: UInt32
    let body: UInt32

    var accentColor: Color { Color(argb: accent) }
    var accentSoftColor: Color { Color(argb: accentSoft) }
    var canvasColor: Color { Color(argb: canvas) }
    var surfaceColor: Color { Color(argb: surface) }
    var insetColor: Color { Color(argb: inset) }
    var borderColor: Color { Color(argb: border) }
    var inkColor: Color { Color(argb: ink) }
    var bodyColor: Color { Color(argb: body) }
    var onAccent: Color { Color(argb: CreateSkuRules.onAccentARGB(accent)) }

    static let trading = OperatingMasterPalette(
        subtype: "TRADING_WHOLESALE", badge: "Trading",
        accent: 0xFF10B981, accentSoft: 0xFF34D399,
        canvas: 0xFF090D16, surface: 0xFF0F1623, inset: 0xFF05070B,
        border: 0xFF1E293B, ink: 0xFFFFFFFF, body: 0xFF94A3B8
    )
    static let distribution = OperatingMasterPalette(
        subtype: "DISTRIBUTION_DEALERSHIP", badge: "Distribution",
        accent: 0xFFEA580C, accentSoft: 0xFFFFB598,
        canvas: 0xFF13203A, surface: 0xFF13203A, inset: 0xFF24365A,
        border: 0xFF2A3D63, ink: 0xFFFFFFFF, body: 0xFF94A4B8
    )
    static let retail = OperatingMasterPalette(
        subtype: "RETAIL_STORE", badge: "Retail",
        accent: 0xFFF43F5E, accentSoft: 0xFFFB7185,
        canvas: 0xFF0B0A1F, surface: 0xFF1E293B, inset: 0xFF170D11,
        border: 0x66F43F5E, ink: 0xFFF8FAFC, body: 0xFF94A3B8
    )
    static let restaurant = OperatingMasterPalette(
        subtype: "RESTAURANT_FOOD", badge: "Restaurant",
        accent: 0xFFEA580C, accentSoft: 0xFFFCD34D,
        canvas: 0xFF1C1917, surface: 0xFF1C1917, inset: 0xFF44403C,
        border: 0x14FFFFFF, ink: 0xFFFAFAF9, body: 0xFFA8A29E
    )
    static let consumerService = OperatingMasterPalette(
        subtype: "CONSUMER_SERVICE", badge: "Services",
        accent: 0xFF0D9488, accentSoft: 0xFF84CC16,
        canvas: 0xFF042F2E, surface: 0xFF134E4A, inset: 0xFF042F2E,
        border: 0xFF1E293B, ink: 0xFFF1F5F9, body: 0xFF94A3B8
    )
    static let manufacturing = OperatingMasterPalette(
        subtype: "STANDARD_PRODUCTION", badge: "Production",
        accent: 0xFFF59E0B, accentSoft: 0xFFFBBF24,
        canvas: 0xFF090D16, surface: 0xFF18181B, inset: 0xFF18181B,
        border: 0xFF3F3F46, ink: 0xFFFFFFFF, body: 0xFFA1A1AA
    )
    static let madeToOrder = OperatingMasterPalette(
        subtype: "MADE_TO_ORDER", badge: "Made-to-Order",
        accent: 0xFFFBBF24, accentSoft: 0xFFF59E0B,
        canvas: 0xFF090D16, surface: 0xFF18181B, inset: 0xFF18181B,
        border: 0xFF3F3F46, ink: 0xFFFFFFFF, body: 0xFFA1A1AA
    )
    static let clientCampaign = OperatingMasterPalette(
        subtype: "CLIENT_CAMPAIGN", badge: "Campaign",
        accent: 0xFF6366F1, accentSoft: 0xFF8B5CF6,
        canvas: 0xFF0F172A, surface: 0xFF1E1B4B, inset: 0xFF120F30,
        border: 0x476366F1, ink: 0xFFE0E7FF, body: 0xFFA5B4FC
    )
    static let ownCampaign = OperatingMasterPalette(
        subtype: "OWN_BUSINESS_CAMPAIGN", badge: "Own campaign",
        accent: 0xFFD946EF, accentSoft: 0xFFF59E0B,
        canvas: 0xFF0F172A, surface: 0xFF2A1030, inset: 0xFF18081C,
        border: 0x47D946EF, ink: 0xFFFAE8FF, body: 0xFFF0ABFC
    )

    static func forSubtype(_ subtype: String?) -> OperatingMasterPalette {
        switch (subtype ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased() {
        case "TRADING_WHOLESALE": return .trading
        case "DISTRIBUTION_DEALERSHIP": return .distribution
        case "RETAIL_STORE": return .retail
        case "RESTAURANT_FOOD": return .restaurant
        case "CONSUMER_SERVICE": return .consumerService
        case "STANDARD_PRODUCTION": return .manufacturing
        case "MADE_TO_ORDER": return .madeToOrder
        case "CLIENT_CAMPAIGN": return .clientCampaign
        case "OWN_BUSINESS_CAMPAIGN": return .ownCampaign
        default: return .trading
        }
    }
}

/// Helper used by Create SKU payload tests — maps form fields onto the
/// existing operating-master create / update bodies (no new API fields).
enum CreateSkuPayload {
    static func blankToNil(_ value: String) -> String? {
        let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? nil : trimmed
    }

    static func dimension(category: String) -> String { CreateSkuRules.dimension(forCategory: category) }

    static func applyCatalogueFields(
        to body: inout OperatingMasterCreateBody,
        code: String,
        unit: String,
        category: String,
        conversion: String,
        sellPrice: String,
        purchasePrice: String,
        mrp: String,
        barcode: String,
        tracked: Bool?,
        saleIncludes: String?,
        purchaseIncludes: String?
    ) {
        body.code = blankToNil(code)
        body.unit = blankToNil(unit)
        body.dimension = CreateSkuRules.dimension(forCategory: category)
        body.conversionToBase = CreateSkuRules.resolvedConversion(unit: unit, conversion: conversion)
        body.sellPrice = blankToNil(BusinessSetupAmountFormatting.plainAmount(sellPrice))
        body.purchasePrice = blankToNil(BusinessSetupAmountFormatting.plainAmount(purchasePrice))
        body.mrp = blankToNil(BusinessSetupAmountFormatting.plainAmount(mrp))
        body.barcode = blankToNil(barcode)
        body.tracked = tracked
        body.salePriceIncludesGst = saleIncludes
        body.purchasePriceIncludesGst = purchaseIncludes
    }

    static func applyCatalogueFields(
        to body: inout OperatingMasterUpdateBody,
        code: String,
        unit: String,
        category: String,
        conversion: String,
        sellPrice: String,
        purchasePrice: String,
        mrp: String,
        barcode: String,
        tracked: Bool?,
        saleIncludes: String?,
        purchaseIncludes: String?
    ) {
        body.code = blankToNil(code)
        body.unit = blankToNil(unit)
        body.dimension = CreateSkuRules.dimension(forCategory: category)
        body.conversionToBase = CreateSkuRules.resolvedConversion(unit: unit, conversion: conversion)
        body.sellPrice = blankToNil(BusinessSetupAmountFormatting.plainAmount(sellPrice))
        body.purchasePrice = blankToNil(BusinessSetupAmountFormatting.plainAmount(purchasePrice))
        body.mrp = blankToNil(BusinessSetupAmountFormatting.plainAmount(mrp))
        body.barcode = blankToNil(barcode)
        body.tracked = tracked
        body.salePriceIncludesGst = saleIncludes
        body.purchasePriceIncludesGst = purchaseIncludes
    }
}

extension Color {
    init(argb: UInt32) {
        self.init(
            red: Double((argb >> 16) & 0xFF) / 255.0,
            green: Double((argb >> 8) & 0xFF) / 255.0,
            blue: Double(argb & 0xFF) / 255.0,
            opacity: Double((argb >> 24) & 0xFF) / 255.0
        )
    }
}
