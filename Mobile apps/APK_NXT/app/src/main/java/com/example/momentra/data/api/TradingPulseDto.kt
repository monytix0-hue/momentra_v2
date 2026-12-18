package com.example.momentra.data.api

/** NXT-B04.1 wire shape for GET /v1/biz/companies/{companyId}/trading-pulse. */
data class TradingPulseProjectionDto(
    val companyId: String? = null,
    val momentId: String? = null,
    val currencyCode: String? = null,
    val sales: TradingPulseMoneyDto? = null,
    val purchases: TradingPulseMoneyDto? = null,
    val expenses: TradingPulseMoneyDto? = null,
    val receivables: TradingPulseObligationDto? = null,
    val payables: TradingPulseObligationDto? = null,
    val collections: TradingPulseMoneyDto? = null,
    val payments: TradingPulseMoneyDto? = null,
    val cashPosition: TradingPulseMoneyDto? = null,
    val activity: TradingPulseActivityDto? = null,
    val gst: TradingPulseGstDto? = null,
    val orders: TradingPulseOrdersDto? = null,
    val stock: TradingPulseStockDto? = null,
)

data class TradingPulseMoneyDto(
    val availability: String? = null,
    val amount: String? = null,
    val currencyCode: String? = null,
    val source: String? = null,
    val reasonCode: String? = null,
)

data class TradingPulseObligationDto(
    val availability: String? = null,
    val openCount: Int? = null,
    val outstandingAmount: String? = null,
    val currencyCode: String? = null,
    val overdueCount: Int? = null,
    val reasonCode: String? = null,
)

data class TradingPulseActivityDto(
    val availability: String? = null,
    val items: List<TradingPulseActivityItemDto>? = null,
    val reasonCode: String? = null,
)

data class TradingPulseActivityItemDto(
    val id: String? = null,
    val eventType: String? = null,
    val title: String? = null,
    val counterparty: String? = null,
    val amount: String? = null,
    val occurredAt: String? = null,
)

data class TradingPulseGstDto(
    val availability: String? = null,
    val outputGst: String? = null,
    val inputGst: String? = null,
    val netGst: String? = null,
    val currencyCode: String? = null,
    val reasonCode: String? = null,
)

data class TradingPulseOrdersDto(
    val availability: String? = null,
    val customerOpenCount: Int? = null,
    val supplierOpenCount: Int? = null,
    val customerDeliveredPct: Int? = null,
    val supplierReceivedPct: Int? = null,
    val ratioAvailability: String? = null,
    val reasonCode: String? = null,
)

data class TradingPulseStockDto(
    val availability: String? = null,
    val onHandQty: String? = null,
    val openingStockRecorded: Boolean? = null,
    val receivedUnits: String? = null,
    val dispatchedUnits: String? = null,
    val reasonCode: String? = null,
)
