package com.example.momentra.data.api

/*
 * Manufacturing P1 read models (`projection.manufacturing` and the widget-sources
 * `manufacturing` drill-down). Money is a 2-dp string, quantities are numbers, and a null
 * means "not recorded" — the UI never turns a null into a zero.
 */

data class ManufacturingQuotesDto(
    val open: Int? = null,
    val openValue: String? = null,
    val expired: Int? = null,
    val superseded: Int? = null,
    val validityDays: Int? = null,
)

data class ManufacturingStockLocationDto(
    val locationId: String? = null,
    val locationName: String? = null,
    val onHand: Double? = null,
)

data class ManufacturingStockDto(
    val item: String = "",
    val unit: String? = null,
    val kind: String? = null,
    val onHand: Double? = null,
    val masterId: String? = null,
    val locations: List<ManufacturingStockLocationDto>? = null,
)

data class ManufacturingLowStockDto(
    val masterId: String? = null,
    val name: String = "",
    val kind: String? = null,
    val unit: String? = null,
    val onHand: Double? = null,
    val reorderPoint: Double? = null,
    val minStock: Double? = null,
    val severity: String? = null,
)

data class ManufacturingWarehousePositionDto(
    val item: String = "",
    val unit: String? = null,
    val kind: String? = null,
    val masterId: String? = null,
    val onHand: Double? = null,
)

data class ManufacturingWarehouseDto(
    val locationId: String? = null,
    val locationName: String? = null,
    val positions: List<ManufacturingWarehousePositionDto> = emptyList(),
)

data class ManufacturingShortageLineDto(
    val materialMasterId: String? = null,
    val materialName: String = "",
    val unit: String? = null,
    val required: Double? = null,
    val onHand: Double? = null,
    val shortage: Double? = null,
)

data class ManufacturingShortageDto(
    val jobId: String? = null,
    val orderId: String? = null,
    val productName: String = "",
    val productMasterId: String? = null,
    val plannedQuantity: Double? = null,
    val lines: List<ManufacturingShortageLineDto> = emptyList(),
)

data class ManufacturingMaterialCostDto(
    val masterId: String? = null,
    val item: String = "",
    val unit: String? = null,
    val averageUnitCost: String? = null,
    val purchasedQuantity: Double? = null,
)

data class ManufacturingBatchCostDto(
    val eventId: String = "",
    val occurredAt: String? = null,
    val productName: String = "",
    val productMasterId: String? = null,
    val batchNumber: String? = null,
    val parentEventId: String? = null,
    val output: Double? = null,
    val accepted: Double? = null,
    val materialCost: String? = null,
    val linkedExpenseCost: String? = null,
    val batchTotalCost: String? = null,
    val unitCost: String? = null,
    val yieldPercent: Double? = null,
    val scrapRatePercent: Double? = null,
)

data class ManufacturingSaleCostDto(
    val eventId: String = "",
    val occurredAt: String? = null,
    val revenue: String? = null,
    val cogs: String? = null,
    val grossMargin: String? = null,
    val grossMarginPercent: Double? = null,
)

data class ManufacturingJobPnlDto(
    val orderId: String = "",
    val title: String = "",
    val counterpartyName: String? = null,
    val status: String? = null,
    val quoted: String? = null,
    val invoiced: String? = null,
    val materialCost: String? = null,
    val expenseCost: String? = null,
    val grossMargin: String? = null,
)

data class ManufacturingCostingTotalsDto(
    val materialCost: String? = null,
    val expenseCost: String? = null,
    val revenue: String? = null,
    val cogs: String? = null,
    val grossMargin: String? = null,
    val grossMarginPercent: Double? = null,
)

data class ManufacturingCostingDto(
    val materials: List<ManufacturingMaterialCostDto> = emptyList(),
    val batches: List<ManufacturingBatchCostDto> = emptyList(),
    val sales: List<ManufacturingSaleCostDto> = emptyList(),
    val jobs: List<ManufacturingJobPnlDto> = emptyList(),
    val totals: ManufacturingCostingTotalsDto? = null,
)

/** `projection.manufacturing` — null for non-manufacturing moments. */
data class ManufacturingProjectionDto(
    val quotes: ManufacturingQuotesDto? = null,
    val stock: List<ManufacturingStockDto> = emptyList(),
    val lowStock: List<ManufacturingLowStockDto> = emptyList(),
    val warehouses: List<ManufacturingWarehouseDto> = emptyList(),
    val shortages: List<ManufacturingShortageDto> = emptyList(),
    /** Null when finance is hidden for the viewer's role. */
    val costing: ManufacturingCostingDto? = null,
)

/** Widget-sources `manufacturing` drill-down (L01 / L04 / P02 / P04 / M03 / M04 only). */
data class ManufacturingWidgetDetailDto(
    val lowStock: List<ManufacturingLowStockDto>? = null,
    val shortages: List<ManufacturingShortageDto>? = null,
    val warehouses: List<ManufacturingWarehouseDto>? = null,
    /** Costing totals only (null when finance is hidden). */
    val costing: ManufacturingCostingTotalsDto? = null,
    val batches: List<ManufacturingBatchCostDto>? = null,
    val jobs: List<ManufacturingJobPnlDto>? = null,
    val quotes: ManufacturingQuotesDto? = null,
)

/** CHALLAN reprint metadata (itemized DELIVERY only). */
data class OperatingDocumentChallanDto(
    val deliveryStatus: String? = null,
    val orderId: String? = null,
    val saleId: String? = null,
    val customerName: String? = null,
    val batchNumbers: List<String> = emptyList(),
)
