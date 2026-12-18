package com.example.momentra.ui.business

import com.example.momentra.data.api.TradingPulseActivityDto
import com.example.momentra.data.api.TradingPulseMoneyDto
import com.example.momentra.data.api.TradingPulseObligationDto
import com.example.momentra.data.api.TradingPulseProjectionDto
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

/**
 * Builds an eight-page Business Story from projection fields already on the device.
 * Missing slots stay insufficient or unavailable. Margins, growth, and Quick Sale product
 * performance are never calculated here.
 */
object BusinessStoryComposer {
    fun composeTrading(
        snapshot: TradingProjectionSnapshot,
        period: TradingReportingPeriod,
        userId: String?,
        detail: BusinessStoryDetail = BusinessStoryDetail.SUMMARY,
    ): BusinessStoryDocument {
        val titles = BusinessStoryCatalog.pageTitles(BusinessStoryKind.TRADING)
        val currency = snapshot.currencyCode.ifBlank { "INR" }
        val finance = snapshot.financeProjection
        val sales = moneyMetric(
            label = "Recognised sales",
            raw = finance?.recognisedSales,
            availability = finance?.salesAvailability,
            currency = currency,
            sourceRef = "trading.finance.recognisedSales",
            missingWhenNullProjection = finance == null,
        )
        val purchases = moneyMetric(
            label = "Purchases",
            raw = finance?.purchases,
            availability = finance?.purchasesAvailability,
            currency = currency,
            sourceRef = "trading.finance.purchases",
            missingWhenNullProjection = finance == null,
        )
        val collections = moneyMetric(
            label = "Collections",
            raw = finance?.collectedCash,
            availability = finance?.collectionsAvailability,
            currency = currency,
            sourceRef = "trading.finance.collections",
            missingWhenNullProjection = finance == null,
        )
        val payments = moneyMetric(
            label = "Payments",
            raw = finance?.paidCash,
            availability = finance?.paymentsAvailability,
            currency = currency,
            sourceRef = "trading.finance.payments",
            missingWhenNullProjection = finance == null,
        )
        val cash = moneyMetric(
            label = "Net cash movement",
            raw = finance?.netCashMovement,
            availability = finance?.cashAvailability,
            currency = currency,
            sourceRef = "trading.finance.netCashMovement",
            missingWhenNullProjection = finance == null,
        )
        val receivables = obligationMetric(
            label = "Open receivables",
            bucket = snapshot.receivables,
            currency = currency,
            sourceRef = "biz.obligations.receivable",
        )
        val payables = obligationMetric(
            label = "Open payables",
            bucket = snapshot.payables,
            currency = currency,
            sourceRef = "biz.obligations.payable",
        )
        val customerOrders = countMetric(
            label = "Open customer orders",
            count = snapshot.ordersProjection?.customerOpenCount,
            sourceRef = "trading.orders.customerOpenCount",
        )
        val supplierOrders = countMetric(
            label = "Open supplier orders",
            count = snapshot.ordersProjection?.supplierOpenCount,
            sourceRef = "trading.orders.supplierOpenCount",
        )
        val delivered = percentMetric(
            label = "Customer dispatch",
            pct = snapshot.ordersProjection?.customerDeliveredPct,
            sourceRef = "trading.orders.customerDeliveredPct",
        )
        val receivedPct = percentMetric(
            label = "Supplier receipt",
            pct = snapshot.ordersProjection?.supplierReceivedPct,
            sourceRef = "trading.orders.supplierReceivedPct",
        )
        val onHand = textMetric(
            label = "Stock on hand",
            raw = snapshot.stockProjection?.onHandQty,
            availability = snapshot.stockProjection?.availability,
            sourceRef = "trading.stock.onHandQty",
            unit = "units",
        )
        val receivedUnits = textMetric(
            label = "Goods received",
            raw = snapshot.stockProjection?.receivedUnits,
            availability = snapshot.stockProjection?.availability,
            sourceRef = "trading.stock.receivedUnits",
            unit = "units",
        )
        val dispatchedUnits = textMetric(
            label = "Goods dispatched",
            raw = snapshot.stockProjection?.dispatchedUnits,
            availability = snapshot.stockProjection?.availability,
            sourceRef = "trading.stock.dispatchedUnits",
            unit = "units",
        )
        val quickSale = StoryMetric(
            label = "Quick Sale",
            value = "Not applicable",
            coverage = StoryMetricCoverage.UNAVAILABLE,
            sourceRef = "trading.quickSale",
        )
        val people = listMetric(
            label = "Counterparties",
            count = snapshot.parties.size,
            emptyLabel = "Not recorded",
            sourceRef = "biz.parties",
        )
        val channels = listMetric(
            label = "Channels",
            count = snapshot.channels.size,
            emptyLabel = "Not recorded",
            sourceRef = "biz.channels",
        )
        val approvals = when (snapshot.approvalsAvailability) {
            ProjectionAvailability.LIVE -> StoryMetric(
                label = "Pending approvals",
                value = snapshot.pendingApprovals.size.toString(),
                coverage = StoryMetricCoverage.LIVE,
                sourceRef = "biz.approvals",
            )
            ProjectionAvailability.RESTRICTED -> StoryMetric(
                label = "Pending approvals",
                value = "Restricted",
                coverage = StoryMetricCoverage.RESTRICTED,
                sourceRef = "biz.approvals",
            )
            ProjectionAvailability.INSUFFICIENT_DATA -> StoryMetric(
                label = "Pending approvals",
                value = "Insufficient data",
                coverage = StoryMetricCoverage.INSUFFICIENT,
                sourceRef = "biz.approvals",
            )
            ProjectionAvailability.PROJECTION_UNAVAILABLE -> StoryMetric(
                label = "Pending approvals",
                value = "Unavailable",
                coverage = StoryMetricCoverage.UNAVAILABLE,
                sourceRef = "biz.approvals",
            )
        }
        val target = targetMetric(snapshot)
        val timeline = rowTimeline(snapshot.activityProjection)
        val periodLabel = period.label
        val anyLive = listOf(sales, purchases, collections, payments, cash, receivables, payables, onHand)
            .any { it.coverage == StoryMetricCoverage.LIVE }

        val pages = listOf(
            page(
                index = 1,
                title = titles[0],
                eyebrow = "YOUR BUSINESS CHAPTER",
                hero = sales,
                cards = listOf(quickSale, people),
                narrative = narrate(
                    "This chapter is ${snapshot.momentName} for $periodLabel. Recognised sales are a posting, not cash collected and not stock on hand. Quick Sale does not apply to trading.",
                    detail,
                    sales.coverage == StoryMetricCoverage.LIVE,
                ),
                narrativeKind = kindFor(sales),
                timeline = timeline,
                milestones = listOf("Period ${period.apiCode}", "Live preview — persistence not confirmed"),
            ),
            page(
                index = 2,
                title = titles[1],
                eyebrow = "IN MOTION",
                hero = if (timelineHasEvents(snapshot.activityProjection)) {
                    StoryMetric(
                        label = "Posted activity",
                        value = snapshot.activityProjection.orEmptyCount().toString(),
                        coverage = StoryMetricCoverage.LIVE,
                        sourceRef = "trading.activity",
                    )
                } else {
                    StoryMetric(
                        label = "Posted activity",
                        value = "Insufficient data",
                        coverage = StoryMetricCoverage.INSUFFICIENT,
                        sourceRef = "trading.activity",
                    )
                },
                cards = listOf(customerOrders, supplierOrders),
                narrative = narrate(
                    "Motion on this page is posted activity and open orders for $periodLabel. It is not a settlement total and not an inventory balance.",
                    detail,
                    timelineHasEvents(snapshot.activityProjection),
                ),
                narrativeKind = if (timelineHasEvents(snapshot.activityProjection)) StoryNarrativeKind.MEASURED else StoryNarrativeKind.INSUFFICIENT,
                timeline = timeline,
                milestones = emptyList(),
            ),
            page(
                index = 3,
                title = titles[2],
                eyebrow = "SALES POSTINGS",
                hero = sales,
                cards = listOf(customerOrders, delivered, quickSale),
                narrative = narrate(
                    "Sales and orders stay on the posting side. Collections are not repeated here as if they were the same figure. Quick Sale is not applicable, so no product quantities are inferred.",
                    detail,
                    sales.coverage == StoryMetricCoverage.LIVE,
                ),
                narrativeKind = kindFor(sales),
                timeline = timeline,
                milestones = emptyList(),
            ),
            page(
                index = 4,
                title = titles[3],
                eyebrow = "SETTLEMENTS",
                hero = cash,
                cards = listOf(collections, payments, receivables, payables),
                narrative = narrate(
                    "Money on this page is settlements and open obligations for $periodLabel. It is not recognised sales and not goods on hand.",
                    detail,
                    cash.coverage == StoryMetricCoverage.LIVE || collections.coverage == StoryMetricCoverage.LIVE,
                ),
                narrativeKind = when {
                    cash.coverage == StoryMetricCoverage.LIVE -> StoryNarrativeKind.MEASURED
                    collections.coverage == StoryMetricCoverage.UNAVAILABLE && payments.coverage == StoryMetricCoverage.UNAVAILABLE ->
                        StoryNarrativeKind.UNAVAILABLE
                    else -> StoryNarrativeKind.INSUFFICIENT
                },
                timeline = emptyList(),
                milestones = emptyList(),
            ),
            page(
                index = 5,
                title = titles[4],
                eyebrow = "GOODS",
                hero = if (purchases.coverage == StoryMetricCoverage.LIVE) purchases else onHand,
                cards = listOf(purchases, receivedUnits, dispatchedUnits, onHand),
                narrative = narrate(
                    "Purchases are commercial postings. Received, dispatched, and on-hand quantities are inventory. Cash paid to suppliers is not reused as stock.",
                    detail,
                    purchases.coverage == StoryMetricCoverage.LIVE || onHand.coverage == StoryMetricCoverage.LIVE,
                ),
                narrativeKind = when {
                    purchases.coverage == StoryMetricCoverage.LIVE || onHand.coverage == StoryMetricCoverage.LIVE ->
                        StoryNarrativeKind.MEASURED
                    snapshot.stockProjection == null && finance == null -> StoryNarrativeKind.INSUFFICIENT
                    else -> StoryNarrativeKind.INSUFFICIENT
                },
                timeline = emptyList(),
                milestones = emptyList(),
            ),
            page(
                index = 6,
                title = titles[5],
                eyebrow = "PEOPLE",
                hero = people,
                cards = listOf(
                    channels,
                    listMetric("Dealers", snapshot.dealers.size, "Not recorded", "biz.parties.dealers"),
                    listMetric("Customers", snapshot.customers.size, "Not recorded", "biz.parties.customers"),
                ),
                narrative = narrate(
                    "People and channels are records already stored for this Moment. Repeat-order rates are not estimated.",
                    detail,
                    people.coverage == StoryMetricCoverage.LIVE,
                ),
                narrativeKind = if (people.coverage == StoryMetricCoverage.LIVE) StoryNarrativeKind.DERIVED else StoryNarrativeKind.INSUFFICIENT,
                timeline = emptyList(),
                milestones = emptyList(),
            ),
            page(
                index = 7,
                title = titles[6],
                eyebrow = "ATTENTION",
                hero = approvals,
                cards = listOf(receivables, payables, target),
                narrative = narrate(
                    "Attention uses approvals, open obligations, and any recorded target. Target progress is shown only when a projection supplies it. No overdue amount is guessed.",
                    detail,
                    approvals.coverage == StoryMetricCoverage.LIVE,
                ),
                narrativeKind = kindFor(approvals),
                timeline = emptyList(),
                milestones = emptyList(),
            ),
            page(
                index = 8,
                title = titles[7],
                eyebrow = "SO FAR",
                hero = null,
                cards = listOf(sales, cash, onHand),
                narrative = narrate(
                    "The story so far for ${snapshot.momentName} repeats only recorded slots for $periodLabel. Missing finance, orders, or stock stay insufficient or unavailable. No margin or growth rate is added.",
                    detail,
                    anyLive,
                ),
                narrativeKind = if (anyLive) StoryNarrativeKind.REFLECTION else StoryNarrativeKind.INSUFFICIENT,
                timeline = timeline,
                milestones = listOf(
                    if (anyLive) "At least one projection slot is live" else "No live finance slot in this preview",
                    "Snapshot not persisted",
                ),
            ),
        )
        return document(
            companyId = snapshot.companyId,
            momentId = snapshot.momentId,
            momentName = snapshot.momentName,
            kind = BusinessStoryKind.TRADING,
            period = period,
            currencyCode = currency,
            userId = userId,
            pages = pages,
            notes = listOf(
                "Live preview. Snapshot persistence is pending an approved schema.",
                "Postings, settlements, and inventory are kept on separate pages.",
                "Quick Sale is not applicable for Trading & Distribution.",
                "Margins and growth rates are not calculated.",
                if (finance == null) "Finance projection was not provided." else "Finance projection slots were mapped where present.",
            ),
        )
    }

    fun composeRetail(
        companyId: String,
        momentId: String,
        momentName: String,
        currencyCode: String,
        period: TradingReportingPeriod,
        pulse: TradingPulseProjectionDto?,
        userId: String?,
        operatingModel: String? = null,
        detail: BusinessStoryDetail = BusinessStoryDetail.SUMMARY,
    ): BusinessStoryDocument {
        if (BusinessStoryCatalog.isRestaurantOrServices(operatingModel)) {
            return unavailableDocument(
                companyId = companyId,
                momentId = momentId,
                momentName = momentName,
                kind = BusinessStoryKind.RETAIL,
                period = period,
                currencyCode = currencyCode,
                userId = userId,
                reason = "Restaurant and Services are outside Retail Story scope. No retail chapter was generated.",
            )
        }
        val titles = BusinessStoryCatalog.pageTitles(BusinessStoryKind.RETAIL)
        val sales = pulseMoney("Recognised sales", pulse?.sales, currencyCode, "retail.pulse.sales")
        val expenses = pulseMoney("Expenses", pulse?.expenses, currencyCode, "retail.pulse.expenses")
        val collections = pulseMoney("Collections", pulse?.collections, currencyCode, "retail.pulse.collections")
        val payments = pulseMoney("Payments", pulse?.payments, currencyCode, "retail.pulse.payments")
        val cash = pulseMoney("Cash position", pulse?.cashPosition, currencyCode, "retail.pulse.cashPosition")
        val purchases = pulseMoney("Purchases", pulse?.purchases, currencyCode, "retail.pulse.purchases")
        val receivables = pulseObligation("Open receivables", pulse?.receivables, currencyCode, "retail.pulse.receivables", restrictWhenUnknown = false)
        val payables = pulseObligation("Open payables", pulse?.payables, currencyCode, "retail.pulse.payables", restrictWhenUnknown = false)
        val stock = stockMetric(pulse, "retail.pulse.stock")
        val quickSale = StoryMetric(
            label = "Quick Sale product performance",
            value = "Not applicable",
            coverage = StoryMetricCoverage.INSUFFICIENT,
            sourceRef = "retail.quickSale",
        )
        val timeline = activityTimeline(pulse?.activity)
        val anyLive = listOf(sales, expenses, collections, cash, stock).any { it.coverage == StoryMetricCoverage.LIVE }
        val motion = motionMetric(pulse?.activity, "retail.pulse.activity")
        val pages = listOf(
            page(1, titles[0], "STORE CHAPTER", sales, listOf(quickSale, stock), narrate(
                "This retail chapter is $momentName for ${period.label}. Amount-only Quick Sales are excluded from product performance. No margin is shown.",
                detail, sales.coverage == StoryMetricCoverage.LIVE,
            ), kindFor(sales), timeline, listOf("Live preview")),
            page(2, titles[1], "IN MOTION", motion, listOf(sales, stock), narrate(
                "Motion is posted activity already on the pulse. Nothing is filled in when that feed is missing.",
                detail, motion.coverage == StoryMetricCoverage.LIVE,
            ), kindFor(motion), timeline, emptyList()),
            page(3, titles[2], "EARNED", sales, listOf(quickSale, expenses), narrate(
                "What the business earned uses recognised sales when the pulse records them. Product-level earnings are not invented from Quick Sale.",
                detail, sales.coverage == StoryMetricCoverage.LIVE,
            ), kindFor(sales), emptyList(), emptyList()),
            page(4, titles[3], "MONEY MOVING", cash, listOf(collections, payments, receivables, payables), narrate(
                "Money moving is cash, collections, payments, and open obligations. It is not the same figure as recognised sales.",
                detail, cash.coverage == StoryMetricCoverage.LIVE,
            ), kindFor(cash), emptyList(), emptyList()),
            page(5, titles[4], "THE WORK", purchases, listOf(stock, expenses), narrate(
                "Work behind the counter is purchases, stock, and expenses when those slots exist. Coverage gaps stay labeled.",
                detail, purchases.coverage == StoryMetricCoverage.LIVE || stock.coverage == StoryMetricCoverage.LIVE,
            ), if (purchases.coverage == StoryMetricCoverage.LIVE || stock.coverage == StoryMetricCoverage.LIVE) StoryNarrativeKind.MEASURED else StoryNarrativeKind.INSUFFICIENT, emptyList(), emptyList()),
            page(6, titles[5], "PEOPLE", insufficient("People on the floor", "retail.pulse.people"), emptyList(), narrate(
                "People behind this store are not on the trading pulse used here. The page does not invent a team count.",
                detail, false,
            ), StoryNarrativeKind.INSUFFICIENT, emptyList(), emptyList()),
            page(7, titles[6], "CARRIES FORWARD", receivables, listOf(payables, stock), narrate(
                "What carries forward is open obligations and stock still recorded. No forward estimate is added.",
                detail, receivables.coverage == StoryMetricCoverage.LIVE,
            ), kindFor(receivables), emptyList(), emptyList()),
            page(8, titles[7], "SO FAR", null, listOf(sales, cash), narrate(
                "The story so far repeats pulse fields for ${period.label}. Insufficient slots stay insufficient.",
                detail, anyLive,
            ), if (anyLive) StoryNarrativeKind.REFLECTION else StoryNarrativeKind.INSUFFICIENT, timeline, listOf("Snapshot not persisted")),
        )
        return document(
            companyId, momentId, momentName, BusinessStoryKind.RETAIL, period, currencyCode, userId, pages,
            listOf(
                "Live preview. Snapshot persistence is pending an approved schema.",
                "Restaurant and Services are outside this Retail Story.",
                "Quick Sale lines are not turned into product performance.",
                if (pulse == null) "Pulse projection was not available." else "Pulse slots were mapped where present.",
            ),
        )
    }

    fun composeManufacturing(
        companyId: String,
        momentId: String,
        momentName: String,
        currencyCode: String,
        period: TradingReportingPeriod,
        pulse: TradingPulseProjectionDto?,
        userId: String?,
        operatingModel: String? = null,
        detail: BusinessStoryDetail = BusinessStoryDetail.SUMMARY,
    ): BusinessStoryDocument {
        val titles = BusinessStoryCatalog.pageTitles(BusinessStoryKind.MANUFACTURING)
        val sales = pulseMoney("Recognised sales", pulse?.sales, currencyCode, "mfg.pulse.sales")
        val expenses = pulseMoney("Expenses", pulse?.expenses, currencyCode, "mfg.pulse.expenses")
        val cash = pulseMoney("Cash position", pulse?.cashPosition, currencyCode, "mfg.pulse.cashPosition")
        val purchases = pulseMoney("Purchases", pulse?.purchases, currencyCode, "mfg.pulse.purchases")
        val stock = stockMetric(pulse, "mfg.pulse.stock")
        val made = insufficient("Output accepted", "mfg.output")
        val promised = insufficient("Open promises", "mfg.promises")
        val materials = insufficient("Materials consumed", "mfg.materials")
        val timeline = activityTimeline(pulse?.activity)
        val motion = motionMetric(pulse?.activity, "mfg.pulse.activity")
        val modelMetric = if (operatingModel.isNullOrBlank()) {
            StoryMetric(
                label = "Operating model",
                value = "Not recorded",
                coverage = StoryMetricCoverage.INSUFFICIENT,
                sourceRef = "moment.operatingModel",
            )
        } else {
            StoryMetric(
                label = "Operating model",
                value = operatingModel,
                coverage = StoryMetricCoverage.LIVE,
                sourceRef = "moment.operatingModel",
            )
        }
        val anyLive = listOf(sales, expenses, cash, stock).any { it.coverage == StoryMetricCoverage.LIVE }
        val pages = listOf(
            page(1, titles[0], "MANUFACTURING", sales, listOf(modelMetric), narrate(
                "This manufacturing chapter is $momentName for ${period.label}. Standard production and make-to-order share this story. Efficiency is not calculated.",
                detail, sales.coverage == StoryMetricCoverage.LIVE,
            ), kindFor(sales), timeline, listOf("Model ${modelMetric.value}")),
            page(2, titles[1], "IN MOTION", motion, listOf(stock), narrate(
                "The period in motion uses posted activity only. A missing feed is not filled with a production count.",
                detail, motion.coverage == StoryMetricCoverage.LIVE,
            ), kindFor(motion), timeline, emptyList()),
            page(3, titles[2], "MADE AND PROMISED", made, listOf(promised, stock), narrate(
                "Output accepted and open promises are not on this pulse. Stock on hand is shown only when recorded. Nothing is estimated.",
                detail, false,
            ), StoryNarrativeKind.INSUFFICIENT, emptyList(), emptyList()),
            page(4, titles[3], "MONEY", cash, listOf(sales, expenses, purchases), narrate(
                "The money story maps sales, purchases, expenses, and cash when the pulse has them. Margin is not derived.",
                detail, cash.coverage == StoryMetricCoverage.LIVE || sales.coverage == StoryMetricCoverage.LIVE,
            ), if (anyLive) StoryNarrativeKind.MEASURED else StoryNarrativeKind.INSUFFICIENT, emptyList(), emptyList()),
            page(5, titles[4], "MATERIALS", materials, listOf(stock, purchases), narrate(
                "Materials-to-delivery consumption is not a separate pulse slot. Purchases and stock are shown only when present.",
                detail, stock.coverage == StoryMetricCoverage.LIVE,
            ), StoryNarrativeKind.INSUFFICIENT, emptyList(), emptyList()),
            page(6, titles[5], "PEOPLE", insufficient("People behind production", "mfg.people"), emptyList(), narrate(
                "People behind production are not on this pulse. No headcount is invented.",
                detail, false,
            ), StoryNarrativeKind.INSUFFICIENT, emptyList(), emptyList()),
            page(7, titles[6], "ATTENTION", insufficient("Open attention", "mfg.attention"), listOf(stock, expenses), narrate(
                "What still needs attention stays empty when the pulse has no approval or exception feed.",
                detail, false,
            ), StoryNarrativeKind.INSUFFICIENT, emptyList(), emptyList()),
            page(8, titles[7], "SO FAR", null, listOf(sales, stock, cash), narrate(
                "The story so far for $momentName repeats recorded pulse slots for ${period.label}. Missing production facts stay insufficient.",
                detail, anyLive,
            ), if (anyLive) StoryNarrativeKind.REFLECTION else StoryNarrativeKind.INSUFFICIENT, timeline, listOf("Snapshot not persisted")),
        )
        return document(
            companyId, momentId, momentName, BusinessStoryKind.MANUFACTURING, period, currencyCode, userId, pages,
            listOf(
                "Live preview. Snapshot persistence is pending an approved schema.",
                "Standard and make-to-order share these eight titles.",
                "No efficiency, yield, or margin is calculated.",
                if (pulse == null) "Pulse projection was not available." else "Pulse slots were mapped where present.",
            ),
        )
    }

    fun composeClientCampaign(
        companyId: String,
        momentId: String,
        momentName: String,
        currencyCode: String,
        period: TradingReportingPeriod,
        pulse: TradingPulseProjectionDto?,
        userId: String?,
        detail: BusinessStoryDetail = BusinessStoryDetail.SUMMARY,
    ): BusinessStoryDocument {
        val titles = BusinessStoryCatalog.pageTitles(BusinessStoryKind.CLIENT_CAMPAIGN)
        val expenses = pulseMoney("Delivery spend", pulse?.expenses, currencyCode, "client.pulse.expenses")
        val cash = pulseMoney("Cash position", pulse?.cashPosition, currencyCode, "client.pulse.cashPosition")
        val billing = pulseMoney("Recorded billing", pulse?.sales, currencyCode, "client.pulse.sales")
        val receivables = pulseObligation(
            label = "Authorized receivables",
            slot = pulse?.receivables,
            currency = currencyCode,
            sourceRef = "client.pulse.receivables",
            restrictWhenUnknown = true,
        )
        val results = insufficient("Campaign results", "client.results")
        val timeline = activityTimeline(pulse?.activity)
        val motion = motionMetric(pulse?.activity, "client.pulse.activity")
        val anyLive = listOf(expenses, cash, billing).any { it.coverage == StoryMetricCoverage.LIVE }
        val pages = listOf(
            page(1, titles[0], "CLIENT CAMPAIGN", billing, listOf(expenses), narrate(
                "This is the client campaign $momentName for ${period.label}. Billing is shown only when sales are on the pulse.",
                detail, billing.coverage == StoryMetricCoverage.LIVE,
            ), kindFor(billing), timeline, listOf("Live preview")),
            page(2, titles[1], "EXECUTION", motion, emptyList(), narrate(
                "From brief to execution uses posted activity. Brief text is not invented when it is absent.",
                detail, motion.coverage == StoryMetricCoverage.LIVE,
            ), kindFor(motion), timeline, emptyList()),
            page(3, titles[2], "RESULTS", results, emptyList(), narrate(
                "Delivered results are not on this pulse. No reach, attribution, or performance number is added.",
                detail, false,
            ), StoryNarrativeKind.INSUFFICIENT, emptyList(), emptyList()),
            page(4, titles[3], "ECONOMICS", expenses, listOf(billing, cash, receivables), narrate(
                "Economics of delivery uses spend, billing, cash, and authorized receivables. Unknown receivables stay restricted. Profit is not calculated.",
                detail, expenses.coverage == StoryMetricCoverage.LIVE,
            ), kindFor(expenses), emptyList(), emptyList()),
            page(5, titles[4], "WHERE IT WORKED", insufficient("Channel response", "client.channels"), emptyList(), narrate(
                "Where the campaign worked is not projected here. No channel winner is chosen.",
                detail, false,
            ), StoryNarrativeKind.INSUFFICIENT, emptyList(), emptyList()),
            page(6, titles[5], "PEOPLE", insufficient("People on the campaign", "client.people"), emptyList(), narrate(
                "People behind the campaign are not on this pulse.",
                detail, false,
            ), StoryNarrativeKind.INSUFFICIENT, emptyList(), emptyList()),
            page(7, titles[6], "STILL OPEN", receivables, listOf(expenses), narrate(
                "What remains open may include an authorized receivable summary. When that figure is unknown it is restricted, not estimated.",
                detail, receivables.coverage == StoryMetricCoverage.LIVE,
            ), if (receivables.coverage == StoryMetricCoverage.RESTRICTED) StoryNarrativeKind.UNAVAILABLE else kindFor(receivables), emptyList(), emptyList()),
            page(8, titles[7], "CHAPTER", null, listOf(billing, expenses), narrate(
                "The campaign chapter repeats recorded slots for ${period.label}. Missing results stay insufficient.",
                detail, anyLive,
            ), if (anyLive) StoryNarrativeKind.REFLECTION else StoryNarrativeKind.INSUFFICIENT, timeline, listOf("Snapshot not persisted")),
        )
        return document(
            companyId, momentId, momentName, BusinessStoryKind.CLIENT_CAMPAIGN, period, currencyCode, userId, pages,
            listOf(
                "Live preview. Snapshot persistence is pending an approved schema.",
                "Unknown receivable summaries are restricted.",
                "No attribution or profitability is calculated.",
                if (pulse == null) "Pulse projection was not available." else "Pulse slots were mapped where present.",
            ),
        )
    }

    fun composeOwnCampaign(
        companyId: String,
        momentId: String,
        momentName: String,
        currencyCode: String,
        period: TradingReportingPeriod,
        pulse: TradingPulseProjectionDto?,
        userId: String?,
        detail: BusinessStoryDetail = BusinessStoryDetail.SUMMARY,
    ): BusinessStoryDocument {
        val titles = BusinessStoryCatalog.pageTitles(BusinessStoryKind.OWN_BUSINESS_CAMPAIGN)
        val spend = pulseMoney("Recorded spend", pulse?.expenses, currencyCode, "own.pulse.expenses")
        val cash = pulseMoney("Cash position", pulse?.cashPosition, currencyCode, "own.pulse.cashPosition")
        val response = insufficient("Audience response", "own.response")
        val plan = insufficient("Plan actions recorded", "own.plan")
        val connection = insufficient("What connected", "own.connection")
        val timeline = ownSafeTimeline(pulse?.activity)
        val motion = ownMotion(pulse?.activity)
        val anyLive = spend.coverage == StoryMetricCoverage.LIVE || cash.coverage == StoryMetricCoverage.LIVE
        val pages = listOf(
            page(1, titles[0], "OWN CAMPAIGN", spend, listOf(cash), narrate(
                "This growth chapter is $momentName for ${period.label}. It is the business's own campaign. Client billing is not part of this story.",
                detail, spend.coverage == StoryMetricCoverage.LIVE,
            ), kindFor(spend), timeline, listOf("Live preview")),
            page(2, titles[1], "PLAN TO ACTION", plan, listOf(motion), narrate(
                "Turning the plan into action needs a campaign-action projection. None is invented from spend.",
                detail, false,
            ), StoryNarrativeKind.INSUFFICIENT, timeline, emptyList()),
            page(3, titles[2], "RESPONSE", response, emptyList(), narrate(
                "Audience response is not on this pulse. No reach or conversion figure is added.",
                detail, false,
            ), StoryNarrativeKind.INSUFFICIENT, emptyList(), emptyList()),
            page(4, titles[3], "INVESTMENT", spend, listOf(cash), narrate(
                "Investment behind growth is recorded spend and cash position when the pulse has them. It is not client billing.",
                detail, spend.coverage == StoryMetricCoverage.LIVE,
            ), kindFor(spend), emptyList(), emptyList()),
            page(5, titles[4], "CONNECTION", connection, emptyList(), narrate(
                "What connected with the audience is not projected. No creative winner is selected.",
                detail, false,
            ), StoryNarrativeKind.INSUFFICIENT, emptyList(), emptyList()),
            page(6, titles[5], "PEOPLE", insufficient("People who made it happen", "own.people"), emptyList(), narrate(
                "The people who made it happen are not on this pulse.",
                detail, false,
            ), StoryNarrativeKind.INSUFFICIENT, emptyList(), emptyList()),
            page(7, titles[6], "ATTENTION", insufficient("Open attention", "own.attention"), listOf(spend), narrate(
                "What still needs attention stays insufficient when no exception feed is present. Client balances are not listed.",
                detail, false,
            ), StoryNarrativeKind.INSUFFICIENT, emptyList(), emptyList()),
            page(8, titles[7], "TAUGHT US", null, listOf(spend, response), narrate(
                "What this campaign taught us repeats recorded spend for ${period.label} and leaves response unmarked when it was not supplied.",
                detail, anyLive,
            ), if (anyLive) StoryNarrativeKind.REFLECTION else StoryNarrativeKind.INSUFFICIENT, timeline, listOf("Snapshot not persisted")),
        )
        return document(
            companyId, momentId, momentName, BusinessStoryKind.OWN_BUSINESS_CAMPAIGN, period, currencyCode, userId, pages,
            listOf(
                "Live preview. Snapshot persistence is pending an approved schema.",
                "Own-business stories omit client invoices, collections, and receivables.",
                if (pulse == null) "Pulse projection was not available." else "Spend and cash were mapped where present.",
            ),
        )
    }

    /** Ordered plain-text share. Omits ids, tokens, and restricted metrics. */
    fun shareSummary(document: BusinessStoryDocument): String {
        val uuid = Regex("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}")
        val lines = buildList {
            add(document.momentName)
            add(document.periodLabel)
            add(if (document.persistedStoryId.isNullOrBlank()) "Live preview" else "Saved historical")
            document.pages.sortedBy { it.index }.forEach { page ->
                add("")
                add("${page.index}. ${page.title}")
                add(page.narrative)
                (listOfNotNull(page.heroMetric) + page.cards)
                    .filter { it.coverage != StoryMetricCoverage.RESTRICTED }
                    .forEach { metric -> add("${metric.label}: ${metric.value}") }
                if (page.timeline.isNotEmpty()) {
                    add("Timeline")
                    page.timeline.forEach { add("• $it") }
                }
                if (page.milestones.isNotEmpty()) {
                    add("Milestones")
                    page.milestones.forEach { add("• $it") }
                }
            }
        }
        var text = lines.joinToString("\n")
        text = uuid.replace(text, "")
        text = text.replace(document.companyId, "")
        text = text.replace(document.momentId, "")
        document.authorizedUserId?.let { text = text.replace(it, "") }
        document.persistedStoryId?.let { text = text.replace(it, "") }
        return text
    }

    private fun document(
        companyId: String,
        momentId: String,
        momentName: String,
        kind: BusinessStoryKind,
        period: TradingReportingPeriod,
        currencyCode: String,
        userId: String?,
        pages: List<StoryPageModel>,
        notes: List<String>,
    ): BusinessStoryDocument = BusinessStoryDocument(
        companyId = companyId,
        momentId = momentId,
        momentName = momentName,
        kind = kind,
        periodLabel = period.label,
        periodApiCode = period.apiCode,
        currencyCode = currencyCode.ifBlank { "INR" },
        generatedAtIso = nowIso(),
        authorizedUserId = userId,
        pages = pages,
        dataCoverageNotes = notes,
        isLivePreview = true,
        persistedStoryId = null,
    )

    private fun unavailableDocument(
        companyId: String,
        momentId: String,
        momentName: String,
        kind: BusinessStoryKind,
        period: TradingReportingPeriod,
        currencyCode: String,
        userId: String?,
        reason: String,
    ): BusinessStoryDocument {
        val titles = BusinessStoryCatalog.pageTitles(kind)
        val pages = titles.mapIndexed { index, title ->
            page(
                index = index + 1,
                title = title,
                eyebrow = "OUT OF SCOPE",
                hero = StoryMetric(title, "Unavailable", coverage = StoryMetricCoverage.UNAVAILABLE, sourceRef = null),
                cards = emptyList(),
                narrative = reason,
                narrativeKind = StoryNarrativeKind.UNAVAILABLE,
                timeline = emptyList(),
                milestones = emptyList(),
            )
        }
        return document(
            companyId, momentId, momentName, kind, period, currencyCode, userId, pages,
            listOf(reason, "Live preview. Snapshot persistence is pending an approved schema."),
        )
    }

    private fun page(
        index: Int,
        title: String,
        eyebrow: String,
        hero: StoryMetric?,
        cards: List<StoryMetric>,
        narrative: String,
        narrativeKind: StoryNarrativeKind,
        timeline: List<String>,
        milestones: List<String>,
    ): StoryPageModel = StoryPageModel(
        index = index,
        title = title,
        eyebrow = eyebrow,
        heroMetric = hero,
        cards = cards,
        narrative = narrative,
        narrativeKind = narrativeKind,
        timeline = timeline,
        milestones = milestones,
    )

    private fun narrate(summary: String, detail: BusinessStoryDetail, measured: Boolean): String {
        if (detail == BusinessStoryDetail.SUMMARY) return summary
        val extra = if (measured) {
            " Detailed reading only restates slots already shown. No extra total is introduced."
        } else {
            " Detailed reading does not add figures. Missing slots stay insufficient or unavailable."
        }
        return summary + extra
    }

    private fun kindFor(metric: StoryMetric): StoryNarrativeKind = when (metric.coverage) {
        StoryMetricCoverage.LIVE -> StoryNarrativeKind.MEASURED
        StoryMetricCoverage.UNAVAILABLE -> StoryNarrativeKind.UNAVAILABLE
        StoryMetricCoverage.RESTRICTED -> StoryNarrativeKind.UNAVAILABLE
        StoryMetricCoverage.INSUFFICIENT -> StoryNarrativeKind.INSUFFICIENT
    }

    private fun moneyMetric(
        label: String,
        raw: String?,
        availability: String?,
        currency: String,
        sourceRef: String,
        missingWhenNullProjection: Boolean,
    ): StoryMetric {
        if (missingWhenNullProjection && raw.isNullOrBlank()) {
            return StoryMetric(label, "Insufficient data", coverage = StoryMetricCoverage.INSUFFICIENT, sourceRef = sourceRef)
        }
        return scopedMoney(label, raw, availability, currency, sourceRef)
    }

    private fun scopedMoney(
        label: String,
        raw: String?,
        availability: String?,
        currency: String,
        sourceRef: String,
    ): StoryMetric {
        val coverage = coverageFor(raw, availability)
        val value = when (coverage) {
            StoryMetricCoverage.LIVE -> TradingCapabilityResolver.formatMoney(raw, currency)
            StoryMetricCoverage.INSUFFICIENT -> "Insufficient data"
            StoryMetricCoverage.UNAVAILABLE -> "Unavailable"
            StoryMetricCoverage.RESTRICTED -> "Restricted"
        }
        if (coverage == StoryMetricCoverage.LIVE && (raw.isNullOrBlank() || TradingCapabilityResolver.formatMoney(raw, currency) == "Not recorded")) {
            return StoryMetric(label, "Insufficient data", coverage = StoryMetricCoverage.INSUFFICIENT, sourceRef = sourceRef)
        }
        return StoryMetric(label, value, coverage = coverage, sourceRef = sourceRef)
    }

    private fun pulseMoney(
        label: String,
        slot: TradingPulseMoneyDto?,
        currency: String,
        sourceRef: String,
    ): StoryMetric {
        if (slot == null) {
            return StoryMetric(label, "Unavailable", coverage = StoryMetricCoverage.UNAVAILABLE, sourceRef = sourceRef)
        }
        return scopedMoney(label, slot.amount, slot.availability, currency, sourceRef)
    }

    private fun obligationMetric(
        label: String,
        bucket: TradingObligationBucket,
        currency: String,
        sourceRef: String,
    ): StoryMetric {
        val coverage = when (bucket.availability) {
            ProjectionAvailability.LIVE -> StoryMetricCoverage.LIVE
            ProjectionAvailability.INSUFFICIENT_DATA -> StoryMetricCoverage.INSUFFICIENT
            ProjectionAvailability.RESTRICTED -> StoryMetricCoverage.RESTRICTED
            ProjectionAvailability.PROJECTION_UNAVAILABLE -> StoryMetricCoverage.UNAVAILABLE
        }
        val value = when (coverage) {
            StoryMetricCoverage.LIVE -> {
                val formatted = TradingCapabilityResolver.formatMoney(bucket.totalOutstanding, currency)
                if (formatted == "Not recorded") "Insufficient data" else formatted
            }
            StoryMetricCoverage.INSUFFICIENT -> "Insufficient data"
            StoryMetricCoverage.UNAVAILABLE -> "Unavailable"
            StoryMetricCoverage.RESTRICTED -> "Restricted"
        }
        val resolved = if (coverage == StoryMetricCoverage.LIVE && value == "Insufficient data") {
            StoryMetricCoverage.INSUFFICIENT
        } else {
            coverage
        }
        return StoryMetric(label, value, coverage = resolved, sourceRef = sourceRef)
    }

    private fun pulseObligation(
        label: String,
        slot: TradingPulseObligationDto?,
        currency: String,
        sourceRef: String,
        restrictWhenUnknown: Boolean,
    ): StoryMetric {
        if (slot == null) {
            return if (restrictWhenUnknown) {
                StoryMetric(label, "Restricted", coverage = StoryMetricCoverage.RESTRICTED, sourceRef = sourceRef)
            } else {
                StoryMetric(label, "Unavailable", coverage = StoryMetricCoverage.UNAVAILABLE, sourceRef = sourceRef)
            }
        }
        val avail = slot.availability?.lowercase()
        if (restrictWhenUnknown && avail != "live" && avail != "zero") {
            return StoryMetric(label, "Restricted", coverage = StoryMetricCoverage.RESTRICTED, sourceRef = sourceRef)
        }
        return scopedMoney(label, slot.outstandingAmount, slot.availability, currency, sourceRef)
    }

    private fun stockMetric(pulse: TradingPulseProjectionDto?, sourceRef: String): StoryMetric {
        val stock = pulse?.stock
        if (stock == null) {
            return StoryMetric("Stock on hand", if (pulse == null) "Unavailable" else "Insufficient data", coverage = if (pulse == null) StoryMetricCoverage.UNAVAILABLE else StoryMetricCoverage.INSUFFICIENT, sourceRef = sourceRef)
        }
        val coverage = coverageFor(stock.onHandQty, stock.availability)
        val value = when (coverage) {
            StoryMetricCoverage.LIVE -> stock.onHandQty?.takeIf { it.isNotBlank() } ?: "Insufficient data"
            StoryMetricCoverage.INSUFFICIENT -> "Insufficient data"
            StoryMetricCoverage.UNAVAILABLE -> "Unavailable"
            StoryMetricCoverage.RESTRICTED -> "Restricted"
        }
        return StoryMetric(
            label = "Stock on hand",
            value = value,
            unit = if (coverage == StoryMetricCoverage.LIVE) "units" else null,
            coverage = if (coverage == StoryMetricCoverage.LIVE && value == "Insufficient data") StoryMetricCoverage.INSUFFICIENT else coverage,
            sourceRef = sourceRef,
        )
    }

    private fun textMetric(
        label: String,
        raw: String?,
        availability: String?,
        sourceRef: String,
        unit: String?,
    ): StoryMetric {
        if (availability == null && raw.isNullOrBlank()) {
            return StoryMetric(label, "Insufficient data", coverage = StoryMetricCoverage.INSUFFICIENT, sourceRef = sourceRef)
        }
        val coverage = coverageFor(raw, availability)
        val value = when (coverage) {
            StoryMetricCoverage.LIVE -> raw?.takeIf { it.isNotBlank() } ?: "Insufficient data"
            StoryMetricCoverage.INSUFFICIENT -> "Insufficient data"
            StoryMetricCoverage.UNAVAILABLE -> "Unavailable"
            StoryMetricCoverage.RESTRICTED -> "Restricted"
        }
        return StoryMetric(
            label = label,
            value = value,
            unit = if (coverage == StoryMetricCoverage.LIVE && value != "Insufficient data") unit else null,
            coverage = if (value == "Insufficient data") StoryMetricCoverage.INSUFFICIENT else coverage,
            sourceRef = sourceRef,
        )
    }

    private fun countMetric(label: String, count: Int?, sourceRef: String): StoryMetric {
        if (count == null) {
            return StoryMetric(label, "Insufficient data", coverage = StoryMetricCoverage.INSUFFICIENT, sourceRef = sourceRef)
        }
        return StoryMetric(label, count.toString(), coverage = StoryMetricCoverage.LIVE, sourceRef = sourceRef)
    }

    private fun percentMetric(label: String, pct: Int?, sourceRef: String): StoryMetric {
        if (pct == null) {
            return StoryMetric(label, "Insufficient data", coverage = StoryMetricCoverage.INSUFFICIENT, sourceRef = sourceRef)
        }
        return StoryMetric(label, "$pct%", coverage = StoryMetricCoverage.LIVE, sourceRef = sourceRef)
    }

    private fun listMetric(label: String, count: Int, emptyLabel: String, sourceRef: String): StoryMetric {
        if (count <= 0) {
            return StoryMetric(label, emptyLabel, coverage = StoryMetricCoverage.INSUFFICIENT, sourceRef = sourceRef)
        }
        return StoryMetric(label, count.toString(), coverage = StoryMetricCoverage.LIVE, sourceRef = sourceRef)
    }

    private fun targetMetric(snapshot: TradingProjectionSnapshot): StoryMetric {
        val target = snapshot.targetBudgetProjection
        if (target == null || !target.targetConfigured || target.targetAmount.isNullOrBlank()) {
            return StoryMetric(
                label = "Target",
                value = "Insufficient data",
                coverage = StoryMetricCoverage.INSUFFICIENT,
                sourceRef = "trading.target",
            )
        }
        return StoryMetric(
            label = "Target",
            value = TradingCapabilityResolver.formatMoney(target.targetAmount, snapshot.currencyCode),
            coverage = StoryMetricCoverage.LIVE,
            sourceRef = "trading.target",
        )
    }

    private fun insufficient(label: String, sourceRef: String) = StoryMetric(
        label = label,
        value = "Insufficient data",
        coverage = StoryMetricCoverage.INSUFFICIENT,
        sourceRef = sourceRef,
    )

    private fun coverageFor(raw: String?, availability: String?): StoryMetricCoverage {
        val avail = availability?.trim()?.lowercase()
        return when (avail) {
            "forbidden", "restricted" -> StoryMetricCoverage.RESTRICTED
            "unavailable", "projection_unavailable" -> StoryMetricCoverage.UNAVAILABLE
            "insufficient_data", "insufficient" -> StoryMetricCoverage.INSUFFICIENT
            "live" -> if (raw.isNullOrBlank()) StoryMetricCoverage.INSUFFICIENT else StoryMetricCoverage.LIVE
            "zero" -> if (raw.isNullOrBlank()) StoryMetricCoverage.INSUFFICIENT else StoryMetricCoverage.LIVE
            null -> if (raw.isNullOrBlank()) StoryMetricCoverage.INSUFFICIENT else StoryMetricCoverage.LIVE
            else -> if (raw.isNullOrBlank()) StoryMetricCoverage.UNAVAILABLE else StoryMetricCoverage.LIVE
        }
    }

    private fun activityTimeline(activity: TradingPulseActivityDto?): List<String> {
        if (activity == null) return listOf("Activity projection unavailable for this period.")
        val avail = activity.availability?.lowercase()
        if (avail != "live" && avail != "zero") return listOf("Activity projection unavailable for this period.")
        val titles = activity.items.orEmpty().mapNotNull { it.title?.trim()?.takeIf { title -> title.isNotEmpty() } }
        return titles.ifEmpty { listOf("No posted activity in this projection.") }
    }

    private fun rowTimeline(rows: List<TradingActivityRowDto>?): List<String> {
        if (rows == null) return listOf("Activity projection unavailable for this period.")
        val titles = rows.mapNotNull { row -> row.title.trim().takeIf { it.isNotEmpty() } }
        return titles.ifEmpty { listOf("No posted activity in this projection.") }
    }

    private fun timelineHasEvents(rows: List<TradingActivityRowDto>?): Boolean = !rows.isNullOrEmpty()

    private fun List<TradingActivityRowDto>?.orEmptyCount(): Int = this?.size ?: 0

    private fun motionMetric(activity: TradingPulseActivityDto?, sourceRef: String): StoryMetric {
        if (activity == null || (activity.availability != "live" && activity.availability != "zero")) {
            return StoryMetric("Posted activity", "Insufficient data", coverage = StoryMetricCoverage.INSUFFICIENT, sourceRef = sourceRef)
        }
        val count = activity.items.orEmpty().size
        if (count == 0) {
            return StoryMetric("Posted activity", "Insufficient data", coverage = StoryMetricCoverage.INSUFFICIENT, sourceRef = sourceRef)
        }
        return StoryMetric("Posted activity", count.toString(), coverage = StoryMetricCoverage.LIVE, sourceRef = sourceRef)
    }

    private fun ownSafeTimeline(activity: TradingPulseActivityDto?): List<String> {
        val banned = listOf("invoice", "receivable", "collection", "client")
        return activityTimeline(activity).filter { line ->
            banned.none { word -> line.contains(word, ignoreCase = true) }
        }.ifEmpty { listOf("No own-campaign activity in this projection.") }
    }

    private fun ownMotion(activity: TradingPulseActivityDto?): StoryMetric {
        val safe = ownSafeTimeline(activity).filterNot { it.startsWith("Activity projection") || it.startsWith("No ") }
        if (safe.isEmpty()) {
            return StoryMetric("Posted activity", "Insufficient data", coverage = StoryMetricCoverage.INSUFFICIENT, sourceRef = "own.pulse.activity")
        }
        return StoryMetric("Posted activity", safe.size.toString(), coverage = StoryMetricCoverage.LIVE, sourceRef = "own.pulse.activity")
    }

    private fun nowIso(): String {
        val format = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US)
        format.timeZone = TimeZone.getTimeZone("UTC")
        return format.format(Date())
    }
}
