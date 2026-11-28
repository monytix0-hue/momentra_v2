package com.example.momentra.data.api

/*
 * Consumer Services (CONSUMER_SERVICE, BrightCare) P1 wire models. Inputs ride in the existing
 * operating contract JSON; read models come from `projection.consumerService`, the widget-sources
 * `consumer` drill-down and the reprint `serviceInvoice` block. No migration — money is a 4-dp
 * string and a null means "not visible / not recorded", never zero.
 */

/** One split-tender instrument (CASH · UPI · BANK · CHEQUE · CARD · OTHER). */
data class ConsumerSplitPaymentBody(
    val method: String,
    val amount: String,
)

/** Package sale on a SERVICE charge — sessions / validity default from the SERVICE master. */
data class ConsumerPackageGrantBody(
    val packageMasterId: String? = null,
    val totalSessions: Int? = null,
    val validUntil: String? = null,
)

/** Package session redeemed on a SERVICE charge; the server stamps the session number. */
data class ConsumerPackageRedemptionBody(
    val grantEventId: String,
    val sessionNumber: Int? = null,
    val totalSessions: Int? = null,
)

data class ConsumerScheduleEntryDto(
    val eventId: String = "",
    val title: String = "",
    val clientName: String? = null,
    val staffName: String? = null,
    val roomName: String? = null,
    val status: String = "",
    val startsAt: String = "",
    val endsAt: String = "",
    val startLabel: String = "",
    val endLabel: String = "",
    val durationMinutes: Int = 0,
)

data class ConsumerSlotDto(
    val startsAt: String = "",
    val endsAt: String = "",
    val label: String = "",
    val free: Boolean = true,
    val eventId: String? = null,
)

data class ConsumerResourceScheduleDto(
    val name: String = "",
    val masterId: String? = null,
    val bookedMinutes: Int = 0,
    val freeSlots: Int = 0,
    val slots: List<ConsumerSlotDto> = emptyList(),
)

data class ConsumerSlotGridDto(
    val day: String = "",
    val timeZone: String = "Asia/Kolkata",
    val slotMinutes: Int = 30,
    val opensAt: String = "",
    val closesAt: String = "",
    val staff: List<ConsumerResourceScheduleDto> = emptyList(),
    val rooms: List<ConsumerResourceScheduleDto> = emptyList(),
)

data class ConsumerStaffPerformanceDto(
    val staffName: String = "",
    val staffMasterId: String? = null,
    val bookedMinutes: Int = 0,
    val completedMinutes: Int = 0,
    val completionPct: Int? = null,
    val charges: Int = 0,
    val commissionBase: String? = null,
    val commissionRatePct: String? = null,
    val commissionEarned: String? = null,
    val tips: String? = null,
)

data class ConsumerLowStockDto(
    val masterId: String = "",
    val itemName: String = "",
    val unit: String? = null,
    val onHand: Double = 0.0,
    val reorderLevel: Double = 0.0,
    val shortBy: Double = 0.0,
)

data class ConsumerPackageBalanceDto(
    val grantEventId: String = "",
    val customer: String? = null,
    val title: String = "",
    val packageMasterId: String? = null,
    val totalSessions: Int = 0,
    val usedSessions: Int = 0,
    val remainingSessions: Int = 0,
    val validUntil: String? = null,
    val expired: Boolean = false,
    val label: String = "",
)

data class ConsumerClientHistoryDto(
    val clientName: String = "",
    val visits: Int = 0,
    val totalSpend: String? = null,
    val lastVisit: String? = null,
    val daysSinceLastVisit: Int? = null,
    val activePackages: List<ConsumerPackageBalanceDto> = emptyList(),
    val creditBalance: String? = null,
)

data class ConsumerWinBackDto(
    val over30: List<ConsumerClientHistoryDto> = emptyList(),
    val over60: List<ConsumerClientHistoryDto> = emptyList(),
)

data class ConsumerCreditDto(
    val clientName: String = "",
    val balance: String = "",
)

data class ConsumerDepositSummaryDto(
    val retained: String? = null,
    val refunded: String? = null,
    val credited: String? = null,
    val feesDue: String? = null,
)

/** `projection.consumerService` — IST schedule, slot grid, staff, stock, packages, clients. */
data class ConsumerP1ProjectionDto(
    val timeZone: String = "Asia/Kolkata",
    val today: String = "",
    val schedule: List<ConsumerScheduleEntryDto> = emptyList(),
    val slotGrid: ConsumerSlotGridDto? = null,
    val staff: List<ConsumerStaffPerformanceDto> = emptyList(),
    val lowStock: List<ConsumerLowStockDto> = emptyList(),
    val packages: List<ConsumerPackageBalanceDto> = emptyList(),
    val clients: List<ConsumerClientHistoryDto> = emptyList(),
    val winBack: ConsumerWinBackDto? = null,
    val credits: List<ConsumerCreditDto> = emptyList(),
    val deposits: ConsumerDepositSummaryDto? = null,
)

/** Widget-sources `consumer` drill-down (L01 / L04 / M02 / M03 / M04 / P02 / ME03). */
data class ConsumerWidgetDetailDto(
    val schedule: List<ConsumerScheduleEntryDto>? = null,
    val slotGrid: ConsumerSlotGridDto? = null,
    val staff: List<ConsumerStaffPerformanceDto>? = null,
    val lowStock: List<ConsumerLowStockDto>? = null,
    val packages: List<ConsumerPackageBalanceDto>? = null,
    val clients: List<ConsumerClientHistoryDto>? = null,
    val winBack: ConsumerWinBackDto? = null,
    val credits: List<ConsumerCreditDto>? = null,
    val deposits: ConsumerDepositSummaryDto? = null,
)

data class ConsumerInvoiceLineSacDto(
    val itemName: String = "",
    val sacCode: String? = null,
    val lineKind: String? = null,
)

/** Reprint `serviceInvoice`: sequential SVC-YYYY-0001 number, SAC, deposit / tip / discount / split. */
data class ConsumerServiceInvoiceDto(
    val invoiceNumber: String? = null,
    val sacCode: String? = null,
    val lineSacCodes: List<ConsumerInvoiceLineSacDto> = emptyList(),
    val grossAmount: String? = null,
    val billDiscountAmount: String? = null,
    val tipAmount: String? = null,
    val depositApplied: String? = null,
    val customerCreditApplied: String? = null,
    val splitPayments: List<ConsumerSplitPaymentBody> = emptyList(),
    val packageGrant: ConsumerPackageGrantBody? = null,
    val packageRedemption: ConsumerPackageRedemptionBody? = null,
    val refunded: String? = null,
)
