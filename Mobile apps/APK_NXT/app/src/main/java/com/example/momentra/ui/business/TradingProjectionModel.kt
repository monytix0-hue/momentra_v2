package com.example.momentra.ui.business

import com.example.momentra.data.api.BizApprovalRequestDto
import com.example.momentra.data.api.BizCategoryDto
import com.example.momentra.data.api.BizChannelDto
import com.example.momentra.data.api.BizLocationDto
import com.example.momentra.data.api.BizMomentCapabilitiesDto
import com.example.momentra.data.api.BizMomentDto
import com.example.momentra.data.api.BizObligationDto
import com.example.momentra.data.api.BizPartyDto
import com.example.momentra.data.api.BizProductDto
import com.example.momentra.data.api.TradingPulseActivityDto
import com.example.momentra.data.api.TradingPulseGstDto
import com.example.momentra.data.api.TradingPulseMoneyDto
import com.example.momentra.data.api.TradingPulseObligationDto
import com.example.momentra.data.api.TradingPulseOrdersDto
import com.example.momentra.data.api.TradingPulseProjectionDto
import com.example.momentra.data.api.TradingPulseStockDto
import com.example.momentra.data.repository.BusinessApiError
import com.example.momentra.data.repository.BusinessRepository
import com.example.momentra.ui.money.formatGroupedAmount
import com.google.gson.JsonObject
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import java.math.BigDecimal

/**
 * V5 Trading & Distribution reporting periods for Memory & Story entry data contracts.
 */
enum class TradingReportingPeriod(val apiCode: String, val label: String, val subtitle: String) {
    THIS_MONTH("THIS_MONTH", "This month", "Current operating month"),
    LAST_MONTH("LAST_MONTH", "Last month", "Previous closed month"),
    THIS_QUARTER("THIS_QUARTER", "This quarter", "Quarter to date"),
    FY_CURRENT("FY_CURRENT", "FY 2026–27", "Current financial year"),
}

/**
 * Story entry for the native eight-page live preview.
 * Persistence stays blocked until an approved snapshot schema exists.
 */
data class TradingStoryEntryContract(
    val companyId: String,
    val momentId: String,
    val period: TradingReportingPeriod,
    val pageCount: Int = 8,
    val available: Boolean = true,
    val eyebrow: String = "YOUR BUSINESS CHAPTER",
    val title: String = "Generate Business Story",
    val subtitle: String = "Eight pages · live preview",
    val unavailableReason: String = "Live preview is ready. Snapshot persistence is pending schema approval.",
)

/**
 * Explicit status for server-projected metrics so client code never invents numbers.
 */
enum class ProjectionAvailability {
    LIVE,
    INSUFFICIENT_DATA,
    PROJECTION_UNAVAILABLE,
    RESTRICTED,
}

data class TradingObligationBucket(
    val availability: ProjectionAvailability,
    val openCount: Int = 0,
    val totalOutstanding: String? = null,
    val overdueCount: Int = 0,
    val hasDueDates: Boolean = false,
)

/**
 * Optional server-provided projection DTOs. When backend projection endpoints are not yet
 * mounted under /v1/biz/, these stay null and widgets render explicit unavailable/insufficient-data
 * states rather than fabricating revenue, cash, or inventory figures.
 */
data class TradingFinanceProjectionDto(
    val recognisedSales: String? = null,
    val purchases: String? = null,
    val expenses: String? = null,
    val collectedCash: String? = null,
    val paidCash: String? = null,
    val netCashMovement: String? = null,
    val salesAvailability: String? = null,
    val purchasesAvailability: String? = null,
    val expensesAvailability: String? = null,
    val collectionsAvailability: String? = null,
    val paymentsAvailability: String? = null,
    val cashAvailability: String? = null,
)

data class TradingTargetBudgetProjectionDto(
    val targetConfigured: Boolean = false,
    val targetAmount: String? = null,
    val targetProgress: String? = null,
    val budgetConfigured: Boolean = false,
    val budgetAmount: String? = null,
    val budgetSpent: String? = null,
)

data class TradingGstProjectionDto(
    val outputGst: String? = null,
    val inputGst: String? = null,
    val netDifference: String? = null,
    val availability: String? = null,
)

data class TradingOrdersProjectionDto(
    val customerOpenCount: Int? = null,
    val customerHeadline: String? = null,
    val customerDeliveredPct: Int? = null,
    val supplierOpenCount: Int? = null,
    val supplierHeadline: String? = null,
    val supplierReceivedPct: Int? = null,
    val pendingDispatchLabel: String? = null,
    val pendingReceiveLabel: String? = null,
)

data class TradingStockProjectionDto(
    val receivedUnits: String? = null,
    val dispatchedUnits: String? = null,
    val openingStockRecorded: Boolean = false,
    val onHandQty: String? = null,
    val availability: String? = null,
)

data class TradingActivityRowDto(
    val id: String,
    val eventType: String,
    val title: String,
    val counterparty: String? = null,
    val amount: String? = null,
    val occurredLabel: String? = null,
)

data class TradingDistributionPatternsDto(
    val avgFulfilmentDays: Int? = null,
    val onTimePct: Int? = null,
    val reorderDone: Int? = null,
    val reorderTotal: Int? = null,
)

data class TradingProjectionSnapshot(
    val companyId: String,
    val momentId: String,
    val momentName: String,
    val lifecycleStatus: String,
    val operatingModel: String?,
    val currencyCode: String,
    val enabledCapabilities: Set<String> = emptySet(),
    val hasDistributionCapability: Boolean = false,
    val hasTaxCapability: Boolean = false,
    // Live /v1/biz read-backed facts
    val receivables: TradingObligationBucket = TradingObligationBucket(ProjectionAvailability.PROJECTION_UNAVAILABLE),
    val payables: TradingObligationBucket = TradingObligationBucket(ProjectionAvailability.PROJECTION_UNAVAILABLE),
    val pendingApprovals: List<BizApprovalRequestDto> = emptyList(),
    val approvalsAvailability: ProjectionAvailability = ProjectionAvailability.PROJECTION_UNAVAILABLE,
    val parties: List<BizPartyDto> = emptyList(),
    val dealers: List<BizPartyDto> = emptyList(),
    val customers: List<BizPartyDto> = emptyList(),
    val products: List<BizProductDto> = emptyList(),
    val categories: List<BizCategoryDto> = emptyList(),
    val locations: List<BizLocationDto> = emptyList(),
    val channels: List<BizChannelDto> = emptyList(),
    // Server projection slots (null = server projection endpoint not yet mounted)
    val financeProjection: TradingFinanceProjectionDto? = null,
    val targetBudgetProjection: TradingTargetBudgetProjectionDto? = null,
    val gstProjection: TradingGstProjectionDto? = null,
    val ordersProjection: TradingOrdersProjectionDto? = null,
    val stockProjection: TradingStockProjectionDto? = null,
    val activityProjection: List<TradingActivityRowDto>? = null,
    val distributionPatterns: TradingDistributionPatternsDto? = null,
    val loading: Boolean = false,
    val loadError: String? = null,
) {
    fun storyContract(period: TradingReportingPeriod): TradingStoryEntryContract =
        TradingStoryEntryContract(
            companyId = companyId,
            momentId = momentId,
            period = period,
        )
}

object TradingCapabilityResolver {
    private val distributionCodes = setOf("DISTRIBUTE", "DEALERSHIP", "DISTRIBUTION_DEALERSHIP")
    private val taxCapabilityCodes = setOf("SETUP_GST", "TAX_PROFILE", "GST")

    fun resolveDistributionCapability(
        enabledCapabilities: Collection<String>,
        setupConfig: Map<String, Any?>?,
        operatingModel: String?,
    ): Boolean {
        val normalized = collectCapabilities(enabledCapabilities, setupConfig)
        if (normalized.any { it in distributionCodes }) return true
        val model = operatingModel?.uppercase().orEmpty()
        return model.contains("DISTRIBUT") || model.contains("DEALER")
    }

    fun resolveTaxCapability(
        enabledCapabilities: Collection<String>,
        setupConfig: Map<String, Any?>?,
    ): Boolean {
        val normalized = collectCapabilities(enabledCapabilities, setupConfig)
        if (normalized.any { it in taxCapabilityCodes }) return true
        if (setupConfig == null) return false
        val gstTracking = setupConfig["gstTracking"]?.toString()?.trim()?.uppercase()
        if (gstTracking == "YES" || gstTracking == "TRUE" || gstTracking == "ENABLED") return true
        if (gstTracking == "NO" || gstTracking == "FALSE" || gstTracking == "NONE") return false
        val taxFlag = setupConfig["tax"]
        if (taxFlag is Boolean) return taxFlag
        val taxNote = setupConfig["taxNote"]?.toString()?.trim().orEmpty()
        if (taxNote.isNotEmpty() && !taxNote.equals("none", ignoreCase = true) &&
            !taxNote.equals("no", ignoreCase = true) && !taxNote.equals("not applicable", ignoreCase = true)
        ) {
            return true
        }
        return false
    }

    fun collectCapabilities(
        enabledCapabilities: Collection<String>,
        setupConfig: Map<String, Any?>?,
    ): Set<String> {
        val out = linkedSetOf<String>()
        enabledCapabilities.forEach { code ->
            val clean = code.trim().uppercase()
            if (clean.isNotEmpty()) out += clean
        }
        val raw = setupConfig?.get("capabilities")
        if (raw is List<*>) {
            raw.forEach { item ->
                val clean = item?.toString()?.trim()?.uppercase().orEmpty()
                if (clean.isNotEmpty()) out += clean
            }
        }
        return out
    }

    fun aggregateObligations(
        obligations: List<BizObligationDto>?,
        kind: String,
        restricted: Boolean = false,
    ): TradingObligationBucket {
        if (restricted) return TradingObligationBucket(ProjectionAvailability.RESTRICTED)
        if (obligations == null) return TradingObligationBucket(ProjectionAvailability.PROJECTION_UNAVAILABLE)
        val open = obligations.filter { row ->
            row.obligationKind.equals(kind, ignoreCase = true) &&
                !row.status.equals("SETTLED", ignoreCase = true) &&
                !row.status.equals("CANCELLED", ignoreCase = true) &&
                !row.status.equals("REVERSED", ignoreCase = true)
        }
        if (open.isEmpty()) {
            return TradingObligationBucket(
                availability = ProjectionAvailability.INSUFFICIENT_DATA,
                openCount = 0,
                totalOutstanding = null,
            )
        }
        var sum = BigDecimal.ZERO
        var anyValid = false
        var hasDue = false
        open.forEach { row ->
            val amount = (row.outstandingAmount ?: row.originalAmount)?.trim()?.toBigDecimalOrNull()
            if (amount != null) {
                sum = sum.add(amount)
                anyValid = true
            }
            if (!row.dueOn.isNullOrBlank()) hasDue = true
        }
        return TradingObligationBucket(
            availability = if (anyValid) ProjectionAvailability.LIVE else ProjectionAvailability.INSUFFICIENT_DATA,
            openCount = open.size,
            totalOutstanding = if (anyValid) sum.stripTrailingZeros().toPlainString() else null,
            hasDueDates = hasDue,
        )
    }

    fun formatMoney(raw: String?, currencyCode: String): String {
        val clean = raw?.trim().orEmpty()
        if (clean.isEmpty()) return "Not recorded"
        val decimal = clean.toBigDecimalOrNull() ?: return "Not recorded"
        val prefix = when (currencyCode.uppercase()) {
            "INR" -> "₹"
            "USD" -> "$"
            "EUR" -> "€"
            "GBP" -> "£"
            else -> "${currencyCode.uppercase()} "
        }
        val negative = decimal.signum() < 0
        val grouped = formatGroupedAmount(decimal.abs().toDouble())
        return if (negative) "-$prefix$grouped" else "$prefix$grouped"
    }

    fun filterDealers(parties: List<BizPartyDto>): List<BizPartyDto> =
        parties.filter { p ->
            p.roles.orEmpty().any { r ->
                r.contains("DEALER", ignoreCase = true) ||
                    r.contains("DISTRIBUTOR", ignoreCase = true) ||
                    r.contains("STOCKIST", ignoreCase = true)
            }
        }

    fun filterCustomers(parties: List<BizPartyDto>): List<BizPartyDto> =
        parties.filter { p ->
            p.roles.orEmpty().any { r ->
                r.contains("CUSTOMER", ignoreCase = true) ||
                    r.contains("BUYER", ignoreCase = true) ||
                    r.contains("DEALER", ignoreCase = true)
            }
        }
}

object TradingProjectionLoader {
    suspend fun load(
        repo: BusinessRepository,
        companyId: String,
        moment: BizMomentDto,
        currencyCode: String = "INR",
    ): TradingProjectionSnapshot = coroutineScope {
        val capsJob = async { repo.getMomentCapabilities(companyId, moment.momentId) }
        val pulseJob = async { repo.getTradingPulse(companyId, moment.momentId) }
        val obligationsJob = async { repo.listObligations(companyId, momentId = moment.momentId) }
        val approvalsJob = async { repo.listApprovalQueue(companyId, momentId = moment.momentId) }
        val partiesJob = async { repo.searchParties(companyId, moment.momentId) }
        val productsJob = async { repo.searchProducts(companyId, moment.momentId) }
        val categoriesJob = async { repo.searchCategories(companyId, moment.momentId) }
        val locationsJob = async { repo.searchLocations(companyId, moment.momentId) }
        val channelsJob = async { repo.listChannels(companyId, moment.momentId) }
        val targetsJob = async { repo.listBusinessTargets(companyId, moment.momentId, includeSuperseded = false) }

        val caps: BizMomentCapabilitiesDto? = capsJob.await().getOrNull()
        val pulse = pulseJob.await().getOrNull()
        val obligationsResult = obligationsJob.await()
        val approvalsResult = approvalsJob.await()
        val parties = partiesJob.await().getOrDefault(emptyList())
        val products = productsJob.await().getOrDefault(emptyList())
        val categories = categoriesJob.await().getOrDefault(emptyList())
        val locations = locationsJob.await().getOrDefault(emptyList())
        val channels = channelsJob.await().getOrDefault(emptyList())
        val targetsEnvelope = targetsJob.await().getOrNull()
        val targetBudgetFromRegistry = targetsEnvelope?.let { mapTargetsToBudgetProjection(it, currencyCode) }
        val enabledCaps = TradingCapabilityResolver.collectCapabilities(
            enabledCapabilities = caps?.enabledCapabilities.orEmpty(),
            setupConfig = moment.setupConfig,
        )
        val hasDistribution = TradingCapabilityResolver.resolveDistributionCapability(
            enabledCapabilities = enabledCaps,
            setupConfig = moment.setupConfig,
            operatingModel = moment.operatingModel,
        )
        val hasTax = TradingCapabilityResolver.resolveTaxCapability(
            enabledCapabilities = enabledCaps,
            setupConfig = moment.setupConfig,
        )

        val obligationsRestricted = obligationsResult.exceptionOrNull() is BusinessApiError.Unauthorized
        val obligationsList = obligationsResult.getOrNull()

        val approvalsRestricted = approvalsResult.exceptionOrNull() is BusinessApiError.Unauthorized
        val approvalsList = approvalsResult.getOrNull()
        val approvalsAvailability = when {
            approvalsRestricted -> ProjectionAvailability.RESTRICTED
            approvalsList == null -> ProjectionAvailability.PROJECTION_UNAVAILABLE
            approvalsList.isEmpty() -> ProjectionAvailability.INSUFFICIENT_DATA
            else -> ProjectionAvailability.LIVE
        }

        TradingProjectionSnapshot(
            companyId = companyId,
            momentId = moment.momentId,
            momentName = moment.displayName?.ifBlank { "Trading & Distribution" } ?: "Trading & Distribution",
            lifecycleStatus = moment.lifecycleStatus ?: "ACTIVE",
            operatingModel = moment.operatingModel,
            currencyCode = currencyCode.ifBlank { "INR" },
            enabledCapabilities = enabledCaps,
            hasDistributionCapability = hasDistribution,
            hasTaxCapability = hasTax,
            receivables = pulseObligation(pulse?.receivables) ?: TradingCapabilityResolver.aggregateObligations(
                obligations = obligationsList,
                kind = "RECEIVABLE",
                restricted = obligationsRestricted,
            ),
            payables = pulseObligation(pulse?.payables) ?: TradingCapabilityResolver.aggregateObligations(
                obligations = obligationsList,
                kind = "PAYABLE",
                restricted = obligationsRestricted,
            ),
            pendingApprovals = approvalsList.orEmpty(),
            approvalsAvailability = approvalsAvailability,
            parties = parties,
            dealers = TradingCapabilityResolver.filterDealers(parties),
            customers = TradingCapabilityResolver.filterCustomers(parties),
            products = products,
            categories = categories,
            locations = locations,
            channels = channels,
            financeProjection = pulseFinance(pulse),
            targetBudgetProjection = targetBudgetFromRegistry,
            gstProjection = pulseGst(pulse?.gst),
            ordersProjection = pulseOrders(pulse?.orders),
            stockProjection = pulseStock(pulse?.stock),
            activityProjection = pulseActivity(pulse?.activity),
            loading = false,
            loadError = null,
        )
    }

    /**
     * Bind V141 ACTIVE targets into the Pulse Target & budget card.
     * Progress stays null until an authoritative operational projection posts actuals —
     * never invent 0% progress.
     */
    private fun mapTargetsToBudgetProjection(
        envelope: JsonObject,
        currencyCode: String,
    ): TradingTargetBudgetProjectionDto? {
        val items = envelope.getAsJsonArray("items") ?: return null
        if (items.size() == 0) return null
        fun rowMetric(obj: JsonObject): String =
            obj.get("metric_code")?.takeIf { !it.isJsonNull }?.asString
                ?: obj.get("metricCode")?.takeIf { !it.isJsonNull }?.asString
                ?: ""
        fun rowValue(obj: JsonObject): String? =
            obj.get("target_value")?.takeIf { !it.isJsonNull }?.asString
                ?: obj.get("targetValue")?.takeIf { !it.isJsonNull }?.asString
        fun rowStatus(obj: JsonObject): String =
            obj.get("status")?.takeIf { !it.isJsonNull }?.asString ?: ""

        val active = items.mapNotNull { el ->
            el.takeIf { it.isJsonObject }?.asJsonObject?.takeIf { rowStatus(it).equals("ACTIVE", true) }
        }
        if (active.isEmpty()) return null

        val sales = active.firstOrNull { rowMetric(it).equals("SALES_REVENUE", true) }
        val expenseCap = active.firstOrNull { rowMetric(it).equals("EXPENSE_CAP", true) }
        val any = sales ?: expenseCap ?: active.first()

        return TradingTargetBudgetProjectionDto(
            targetConfigured = true,
            targetAmount = rowValue(sales ?: any),
            targetProgress = null, // do not invent progress
            budgetConfigured = expenseCap != null,
            budgetAmount = expenseCap?.let { rowValue(it) },
            budgetSpent = null,
        )
    }

    private fun recordedAmount(slot: TradingPulseMoneyDto?): String? {
        val fact = slot ?: return null
        if (fact.availability != "live" && fact.availability != "zero") return null
        return fact.amount
    }

    private fun pulseFinance(pulse: TradingPulseProjectionDto?): TradingFinanceProjectionDto? {
        if (pulse == null) return null
        val sales = recordedAmount(pulse.sales)
        val purchases = recordedAmount(pulse.purchases)
        val expenses = recordedAmount(pulse.expenses)
        val collected = recordedAmount(pulse.collections)
        val paid = recordedAmount(pulse.payments)
        val cash = recordedAmount(pulse.cashPosition)
        if (sales == null && purchases == null && expenses == null && collected == null && paid == null && cash == null) {
            return null
        }
        return TradingFinanceProjectionDto(
            recognisedSales = sales,
            purchases = purchases,
            expenses = expenses,
            collectedCash = collected,
            paidCash = paid,
            netCashMovement = cash,
            salesAvailability = pulse.sales?.availability,
            purchasesAvailability = pulse.purchases?.availability,
            expensesAvailability = pulse.expenses?.availability,
            collectionsAvailability = pulse.collections?.availability,
            paymentsAvailability = pulse.payments?.availability,
            cashAvailability = pulse.cashPosition?.availability,
        )
    }

    private fun pulseObligation(slot: TradingPulseObligationDto?): TradingObligationBucket? {
        val fact = slot ?: return null
        return when (fact.availability) {
            "live" -> TradingObligationBucket(
                availability = ProjectionAvailability.LIVE,
                openCount = fact.openCount ?: 0,
                totalOutstanding = fact.outstandingAmount,
                overdueCount = fact.overdueCount ?: 0,
            )
            "zero" -> TradingObligationBucket(
                availability = ProjectionAvailability.INSUFFICIENT_DATA,
                openCount = 0,
                totalOutstanding = fact.outstandingAmount,
            )
            "insufficient_data" -> TradingObligationBucket(
                availability = ProjectionAvailability.INSUFFICIENT_DATA,
                openCount = fact.openCount ?: 0,
            )
            "forbidden" -> TradingObligationBucket(ProjectionAvailability.RESTRICTED)
            else -> null
        }
    }

    private fun pulseGst(slot: TradingPulseGstDto?): TradingGstProjectionDto? {
        val fact = slot ?: return null
        if (fact.availability != "live" && fact.availability != "zero") return null
        return TradingGstProjectionDto(
            outputGst = fact.outputGst,
            inputGst = fact.inputGst,
            netDifference = fact.netGst,
            availability = fact.availability,
        )
    }

    private fun pulseOrders(slot: TradingPulseOrdersDto?): TradingOrdersProjectionDto? {
        val fact = slot ?: return null
        if (fact.availability != "live" && fact.availability != "zero") return null
        val ratioKnown = fact.ratioAvailability == "live" || fact.ratioAvailability == "zero"
        return TradingOrdersProjectionDto(
            customerOpenCount = fact.customerOpenCount,
            supplierOpenCount = fact.supplierOpenCount,
            customerDeliveredPct = if (ratioKnown) fact.customerDeliveredPct else null,
            supplierReceivedPct = if (ratioKnown) fact.supplierReceivedPct else null,
        )
    }

    private fun pulseStock(slot: TradingPulseStockDto?): TradingStockProjectionDto? {
        val fact = slot ?: return null
        if (fact.availability != "live" && fact.availability != "zero") return null
        return TradingStockProjectionDto(
            receivedUnits = fact.receivedUnits,
            dispatchedUnits = fact.dispatchedUnits,
            openingStockRecorded = fact.openingStockRecorded == true,
            onHandQty = fact.onHandQty,
            availability = fact.availability,
        )
    }

    private fun pulseActivity(slot: TradingPulseActivityDto?): List<TradingActivityRowDto>? {
        val fact = slot ?: return null
        if (fact.availability != "live" && fact.availability != "zero") return null
        return fact.items.orEmpty().mapNotNull { row ->
            val id = row.id ?: return@mapNotNull null
            TradingActivityRowDto(
                id = id,
                eventType = row.eventType ?: "EVENT",
                title = row.title ?: row.eventType ?: "Activity",
                counterparty = row.counterparty,
                amount = row.amount,
                occurredLabel = row.occurredAt,
            )
        }
    }
}
