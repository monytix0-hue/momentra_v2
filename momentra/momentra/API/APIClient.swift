import Foundation
import FirebaseAuth

struct OperatingMoneyPayload: Decodable {
    let amount: String
    let spent: String
    let remaining: String
    let configured: Bool?
}

struct OperatingTargetPayload: Decodable {
    let metric: String
    let value: String
    let progress: String
    let configured: Bool?
    let coverage: String?
}

struct OperatingAttentionPayload: Decodable, Identifiable {
    let id: String
    let title: String
    let kind: String
    let severity: String?
    let amount: String?
    let dueAt: String?
    let counterpartyName: String?
    let sourceEventId: String?
    let cta: String?
}

struct OperatingPaymentPayload: Decodable, Identifiable {
    let id: String
    let title: String
    let amount: String
    let relevance: String
    let status: String
    let counterpartyName: String?
    let dueAt: String?
    let dueBucket: String?
    let occurredAt: String?
    let total: String?
}

struct OperatingFinancePayload: Decodable {
    /// Null when omitted — never invent ₹0 client-side (RFC v5).
    let sales: String?
    let received: String?
    let outstanding: String?
    let payable: String?
    let eligibleCost: String?
    let cashPaid: String?
}

struct OperatingActivityLinePayload: Decodable, Equatable {
    let itemName: String
    let quantity: String?
    let unit: String?
    let unitPrice: String?
    let masterId: String?
    var tracked: Bool? = nil
    var gstRate: String? = nil
    var hsn: String? = nil
}

struct OperatingActivityPayload: Decodable, Identifiable {
    let id: String
    let title: String
    let eventType: String
    let occurredAt: String
    let amount: String?
    let channelName: String?
    let counterpartyName: String?
    let paymentStatus: String?
    let approvalStatus: String?
    let note: String?
    let quantity: String?
    let unit: String?
    let parentEventId: String?
    let status: String?
    var activityType: String? = nil
    var lifecycleStage: String? = nil
    var activityScope: String? = nil
    var channelFamily: String? = nil
    var channelId: String? = nil
    var ownerName: String? = nil
    let orderSide: String?
    let estimatedAmount: String?
    /// Restaurant floor table on ORDER / SALE activity rows.
    let tableNumber: String?
    /// Restaurant covers / party size.
    let covers: String?
    /// Kitchen station (ORDER) or stock location.
    let locationName: String?
    /// Client ticket key (e.g. KOT-442).
    let clientKey: String?
    /// Open / Part / Overdue / Settled / Done — the Figma status chip (V099+).
    let badge: String?
    /// One line of context under the row title (V099+).
    let subtitle: String?
    /// ORDER / SALE lines for Bill-from-KOT and Fire/Reprint.
    let lines: [OperatingActivityLinePayload]?
    var holdStatus: String? = nil
    var productionStatus: String? = nil
    var quotationStatus: String? = nil
    var bomLines: [OperatingConsumptionLineInput]? = nil
    /// Retail park-bill: PARKED | CHARGED | VOIDED.
    var parkedBillStatus: String? = nil
    var entryMode: String? = nil
    var paymentState: String? = nil
    /// Restaurant floor table name (preferred over tableNumber alias).
    var tableName: String? = nil
    var kotId: String? = nil
    var kotAction: String? = nil
    var platformOrderId: String? = nil
    var packaging: String? = nil
    var serviceCharge: String? = nil
    /// Row version — Manufacturing edits send it back as `expectedVersion` (409 on mismatch).
    var version: Int? = nil
    /// Manufacturing P1 quote lifecycle (read-time EXPIRED / SUPERSEDED).
    var quoteValidUntil: String? = nil
    var supersededByEventId: String? = nil
    var supersedesQuotationId: String? = nil
    /// Manufacturing P1 order / job state (CANCELLED orders and terminal jobs leave pickers).
    var orderStatus: String? = nil
    var jobStatus: String? = nil
    var batchNumber: String? = nil
    /// Server auto-opened the job on confirm (counts as a work order).
    var autoOpened: Bool? = nil
}

struct HsnLookupResultPayload: Decodable {
    let code: String
    let description: String
    let gstRate: String?
    let classification: String?
}

struct HsnLookupResponsePayload: Decodable {
    let query: String?
    let results: [HsnLookupResultPayload]?
    let note: String?
}

struct OperatingLifePayload: Decodable {
    let channels: [String]
    let openCommitments: Int
    let resultProgress: String
}

struct OperatingMemoryPayload: Decodable {
    let revisions: [OperatingRevisionPayload]
}

/// `memory.revisions[]` — the backend sends `{ id, title, occurredAt }` only.
struct OperatingRevisionPayload: Decodable, Identifiable {
    let id: String
    let title: String
    let occurredAt: String
}

struct OperatingMasterPayload: Decodable, Identifiable {
    let id: String
    /// `MASTER` rows are table-backed and editable; `EVENT` rows are the legacy fallback.
    let source: String?
    let kind: String
    let name: String
    let code: String?
    let momentId: String?
    let status: String?
    let parentMasterId: String?
    let sellPrice: String?
    let mrp: String?
    let purchasePrice: String?
    let unit: String?
    let dimension: String?
    let conversionToBase: String?
    let tracked: Bool?
    let barcode: String?
    let gstApplicable: String?
    let gstClassification: String?
    let gstRate: String?
    let priceIncludesGst: String?
    let salePriceIncludesGst: String?
    let purchasePriceIncludesGst: String?
    let gstEffectiveFrom: String?
    let hsn: String?
    let gstRegistration: String?
    let businessState: String?
    let billingState: String?
    let deliveryState: String?
    let gstin: String?
    /// Optimistic-concurrency stamp; required when PATCHing or archiving.
    let version: Int?
    /// Retail catalogue taxonomy from operating_master.payload (not UOM dimension).
    let category: String?
    let subcategory: String?
    /// Raw `operating_master.payload` — DST-FORM extras (phone, terms, pack, …) live here.
    let payload: [String: AnyDecodable]?
}

struct OperatingQuickAddPayload: Decodable, Identifiable {
    let code: String
    let label: String
    let needsAmount: Bool
    var id: String { code }
}

struct OperatingBoardMetricPayload: Decodable, Identifiable {
    let key: String
    let label: String
    let value: String
    let unit: String?
    /// `NORMAL` | `WARNING` | `POSITIVE`
    let tone: String?
    var id: String { key }
}

struct OperatingBoardSectionPayload: Decodable, Identifiable {
    let code: String
    let title: String
    let detail: String
    let rows: [OperatingActivityPayload]?
    let coverage: String?
    /// Quantified tiles the v12 frames draw instead of parsing `detail`.
    let metrics: [OperatingBoardMetricPayload]?
    /// The Figma `Why: …` footnote.
    let why: String?
    /// Figma AN-* section code when present (marketing).
    let displayCode: String?
    var id: String { code }
}

struct OperatingBoardsPayload: Decodable {
    let moments: [OperatingBoardSectionPayload]?
    let life: [OperatingBoardSectionPayload]?
    let memory: [OperatingBoardSectionPayload]?
}

struct OperatingQuickAddHubTilePayload: Decodable, Identifiable {
    let code: String
    let label: String
    let subtitle: String?
    let kind: String?
    let chromeOnly: Bool?
    let needsAmount: Bool?
    let mapsTo: String?
    var id: String { code }
}

struct OperatingQuickAddHubGroupPayload: Decodable, Identifiable {
    let id: String
    let title: String
    let tiles: [OperatingQuickAddHubTilePayload]?

    enum CodingKeys: String, CodingKey { case id, title, tiles }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        let decodedId = try c.decodeIfPresent(String.self, forKey: .id)?.trimmingCharacters(in: .whitespacesAndNewlines)
        let decodedTitle = try c.decodeIfPresent(String.self, forKey: .title) ?? ""
        id = (decodedId?.isEmpty == false) ? decodedId! : decodedTitle
        title = decodedTitle
        tiles = try c.decodeIfPresent([OperatingQuickAddHubTilePayload].self, forKey: .tiles)
    }
}

struct OperatingQuickAddHubPayload: Decodable {
    let groups: [OperatingQuickAddHubGroupPayload]?
}

/// One group of quantified tiles per Pulse surface (V099+).
struct OperatingPulseMetricGroupPayload: Decodable, Identifiable {
    let code: String
    let metrics: [OperatingBoardMetricPayload]?
    let why: String?
    /// Figma AN-* display code when present (marketing).
    let displayCode: String?
    var id: String { code }
}

/// Callers: OperatingMomentHubView + getBusinessMomentWidgets. P4 widget contracts.
/// No prior WidgetsProjectionPayload existed. Reads server JSON only.
/// User: "Include `/widgets` and `/widgets/:widgetId/sources`."
struct WidgetsProjectionPayload: Decodable {
    let momentId: String?
    let familyCode: String?
    let subtype: String?
    let currency: String?
    let role: String?
    let financeVisible: Bool?
    let postingComplete: Bool?
    let residualIncomplete: Bool?
    let widgets: [OperatingWidgetPayload]?
}

struct OperatingWidgetPayload: Decodable, Identifiable {
    let widgetId: String
    let screen: String?
    let title: String?
    let financeOnly: Bool?
    let formula: String?
    let metrics: [OperatingWidgetMetricPayload]?
    let sourceEventIds: [String]?
    let coverage: String?
    let why: String?
    /// Figma AN-* display code when present (marketing).
    let displayCode: String?
    var id: String { widgetId }
}

struct OperatingWidgetMetricPayload: Decodable {
    let key: String?
    let label: String?
    let unit: String?
    let coverage: String?
    private let value: FlexibleMetricValue?
    var valueString: String? { value?.stringValue }
}

private enum FlexibleMetricValue: Decodable {
    case string(String)
    case number(Double)
    case null

    init(from decoder: Decoder) throws {
        let c = try decoder.singleValueContainer()
        if c.decodeNil() {
            self = .null
        } else if let s = try? c.decode(String.self) {
            self = .string(s)
        } else if let n = try? c.decode(Double.self) {
            self = .number(n)
        } else {
            self = .null
        }
    }

    var stringValue: String? {
        switch self {
        case .string(let s): return s
        case .number(let n): return String(n)
        case .null: return nil
        }
    }
}

struct WidgetSourcesPayload: Decodable {
    let widgetId: String
    let formula: String
    let coverage: String
    private let reconciledTotalRaw: FlexibleMetricValue?
    let sources: [WidgetSourceRowPayload]
    /// Manufacturing P1 drill-down (L01 / L04 / P02 / P04 / M03 / M04 only).
    let manufacturing: ManufacturingWidgetDetailPayload?
    /// Consumer Services P1 drill-down (L01 / L04 / M02 / M03 / M04 / P02 / ME03 only).
    var consumer: ConsumerWidgetDetailPayload? = nil
    var reconciledTotal: String? { reconciledTotalRaw?.stringValue }

    enum CodingKeys: String, CodingKey {
        case widgetId, formula, coverage, sources, manufacturing, consumer
        case reconciledTotalRaw = "reconciledTotal"
    }
}

struct WidgetSourceRowPayload: Decodable {
    let sourceEventId: String
    let eventType: String
    let title: String
    let amount: String?
    let occurredAt: String
    let ledgerStatus: String?
    /// MKT-ATTRIBUTION (Own): attributed sales on a RESULT / PROGRESS row (observational).
    var attributedSales: String? = nil
    /// Result metric code (`ORDERS`, `LEADS`, …) when the row carries one.
    var metricCode: String? = nil
    /// True for observed / attributed outcomes that are never booked revenue.
    var observational: Bool? = nil
}

struct TradingStoryOptionsPayload: Decodable {
    let momentId: String?
    let mode: String?
    let timezone: String?
    let currency: String?
    let allowedPeriods: [String]?
    let gstAvailable: Bool?
    let permissions: TradingStoryPermissionsPayload?
}

struct TradingStoryPermissionsPayload: Decodable {
    let canGenerate: Bool?
    let canExport: Bool?
    let canShare: Bool?
}

struct TradingStoryPreviewStartPayload: Decodable {
    let jobId: String?
    let status: String?
    let previewId: String?
}

struct TradingStoryJobPayload: Decodable {
    let jobId: String?
    let previewId: String?
    let momentId: String?
    let status: String?
    let progress: Int?
    let warnings: [String]?
}

struct TradingStoryPagePayload: Decodable, Identifiable {
    var id: String { pageId ?? title ?? UUID().uuidString }
    let pageId: String?
    let title: String?
    let hero: TradingStoryHeroPayload?
    let cards: [TradingStoryCardPayload]?
    let narrative: [String]?
    let sourceRefs: [String]?
    let state: String?
    /// Optional page chart — Own P3 sends a `RING` (budget used); other pages nil.
    var chart: StoryRingChart? = nil
}

struct TradingStoryHeroPayload: Decodable {
    let metricId: String?
    let value: Double?
    let label: String?
    let unit: String?
}

struct TradingStoryCardPayload: Decodable, Identifiable {
    var id: String { (label ?? "") + (value ?? "") + (metricId ?? "") }
    let label: String?
    let value: String?
    let metricId: String?
}

struct TradingStoryPreviewPayload: Decodable {
    let previewId: String?
    let jobId: String?
    let status: String?
    let momentId: String?
    let mode: String?
    let currency: String?
    let detail: String?
    let includeGst: Bool?
    let pages: [TradingStoryPagePayload]?
    let warnings: [String]?
    let businessName: String?
    let coverage: [TradingStoryCoveragePayload]?
}

struct TradingStoryCoveragePayload: Decodable, Identifiable {
    var id: String { metricId ?? UUID().uuidString }
    let metricId: String?
    let missing: Bool?
}

struct TradingStorySaveResultPayload: Decodable {
    let storyId: String?
    let version: Int?
    let snapshotWatermark: String?
    let savedAt: String?
}

struct OperatingProjectionPayload: Decodable {
    let retired: Bool?
    let companyId: String?
    let familyCode: String?
    let subtype: String?
    let subtypeLabel: String?
    let title: String?
    let partyName: String?
    /// Marketing Own identity line (Figma “Plan. Launch. Measure.”).
    let tagline: String?
    let role: String?
    let financeVisible: Bool?
    let currency: String?
    let startDate: String?
    let endDate: String?
    let participants: [String]?
    let masters: [OperatingMasterPayload]?
    let location: String?
    let budget: OperatingMoneyPayload?
    let target: OperatingTargetPayload?
    let finance: OperatingFinancePayload?
    let attention: [OperatingAttentionPayload]?
    let paymentReadiness: [OperatingPaymentPayload]?
    let activity: [OperatingActivityPayload]?
    /// Marketing open ACTIVITY rows for the whole Moment (not pulse-date-filtered). Prefer for Depend-on / Progress / Spend / Result pickers.
    let openActivities: [OperatingActivityPayload]?
    let life: OperatingLifePayload?
    let memory: OperatingMemoryPayload?
    let boards: OperatingBoardsPayload?
    let quickAdds: [OperatingQuickAddPayload]?
    /// Own Business Campaign hub groups (core + chrome support/utilities).
    let quickAddHub: OperatingQuickAddHubPayload?
    let gstTracking: String?
    let gstRegistration: String?
    let gstState: String?
    /// Setup GSTIN when registered — retail receipt header.
    let gstin: String?
    let salePriceIncludesGst: String?
    let purchasePriceIncludesGst: String?
    let gstPosition: GstPositionPayload?
    let marketing: MarketingInsightPayload?
    /// Quantified tiles for the six Pulse surfaces, one group per surface (V099+).
    let pulseMetrics: [OperatingPulseMetricGroupPayload]?
    /// Manufacturing P1 projection block (null for other verticals).
    var manufacturing: ManufacturingProjectionPayload? = nil
    /// Consumer Services P1 block (IST schedule, slot grid, staff, packages, clients; null elsewhere).
    var consumerService: ConsumerP1ProjectionPayload? = nil
}

struct MarketingStageReadinessPayload: Decodable {
    let stage: String?
    let label: String?
    let eligible: Int?
    let done: Int?
    let started: Int?
    let blocked: Int?
    let overdue: Int?
    let status: String?
    let legacy: Int?
}

struct MarketingFamilyRollupPayload: Decodable {
    let family: String?
    let label: String?
    let activities: Int?
    let spend: String?
}

struct MarketingInsightPayload: Decodable {
    let cpl: String?
    let pacing: String?
    let coverage: String?
    let reimbursable: String?
    let clientContribution: String?
    let campaignStatus: String?
    let clientFee: String?
    let clientApprovedMediaBudget: String?
    let agencyOperatingBudget: String?
    let offering: String?
    let campaignPurpose: String?
    let creativeApprovalRequired: String?
    let reportingCadence: String?
    let orderAchievement: String?
    let salesAchievement: String?
    let roas: String?
    var stageReadiness: [MarketingStageReadinessPayload]? = nil
    var familyRollups: [MarketingFamilyRollupPayload]? = nil
}

struct GstPositionSourcePayload: Decodable, Identifiable {
    let id: String
    let title: String?
    let eventType: String?
    let gstTotal: String?
    let invoiceTotal: String?
}

struct GstPositionPayload: Decodable {
    let outputGst: String?
    let inputGst: String?
    let difference: String?
    let cgstSales: String?
    let sgstSales: String?
    let igstSales: String?
    let cgstPurchases: String?
    let sgstPurchases: String?
    let igstPurchases: String?
    let asOfMonth: String?
    let sources: [GstPositionSourcePayload]?
}

struct RecordOperatingEventResult: Decodable {
    let eventId: String
    /// Present on POST; PATCH revise/void may omit it — keep optional so reverse decode succeeds.
    let approvalStatus: String?
}

/// Structured reprint payload — the server sends no PDF; the device renders it.
struct OperatingDocumentLinePayload: Decodable {
    let itemName: String?
    let quantity: String?
    let unit: String?
    let unitPrice: String?
    let discount: String?
    let gstRate: String?
    let masterId: String?
    let masterName: String?
    /// Manufacturing P1: batch on challan / invoice lines.
    var batchNumber: String? = nil
    /// Consumer Services P1: SERVICE / RETAIL line and its SAC code.
    var lineKind: String? = nil
    var sacCode: String? = nil
}

struct OperatingDocumentPartyPayload: Decodable {
    let name: String?
    let gstin: String?
    let state: String?
}

struct OperatingDocumentTaxPayload: Decodable {
    let taxableAmount: String?
    let gstRate: String?
    let cgst: String?
    let sgst: String?
    let igst: String?
    let total: String?
}

struct OperatingDocumentPayload: Decodable {
    let kind: String
    let eventId: String
    let momentId: String
    let documentNumber: String
    let issuedAt: String
    let currency: String?
    let seller: OperatingDocumentPartyPayload?
    let buyer: OperatingDocumentPartyPayload?
    let lines: [OperatingDocumentLinePayload]?
    let subTotal: String?
    let discount: String?
    let tax: OperatingDocumentTaxPayload?
    let grandTotal: String?
    let notes: String?
    let reprint: Bool?
    /// JOB_CARD reprint payload (same job/work-order number).
    var jobCard: OperatingDocumentJobCardPayload? = nil
    /// KOT reprint payload (same kotId; reprint == true).
    var kot: OperatingDocumentKotPayload? = nil
    /// CHALLAN reprint metadata (itemized DELIVERY only).
    var challan: OperatingDocumentChallanPayload? = nil
    /// Consumer Services P1 invoice extras (SVC number, SAC, tip, discount, split, packages).
    var serviceInvoice: ConsumerServiceInvoicePayload? = nil
}

struct OperatingDocumentKotPayload: Decodable, Equatable {
    var kotId: String? = nil
    var kotAction: String? = nil
    var tableName: String? = nil
    var tableNumber: String? = nil
    var covers: String? = nil
    var platformOrderId: String? = nil
    var packaging: String? = nil
    var serviceCharge: String? = nil
    var heldLines: [OperatingKotHeldLineInput]? = nil
}

/// Held kitchen line on KOT Send / Fire. Never posts revenue or stock.
struct OperatingKotHeldLineInput: Codable, Equatable {
    var itemName: String
    var quantity: String? = nil
    var unit: String? = nil
    var note: String? = nil
    var station: String? = nil
    var held: Bool? = nil
}

struct OperatingDocumentJobCardPayload: Decodable, Equatable {
    var jobOrWorkOrderId: String? = nil
    var productName: String? = nil
    var produced: String? = nil
    var accepted: String? = nil
    var rejected: String? = nil
    var productionStatus: String? = nil
}

/// BOM preview / explicit consumption line. `bomLines` never post stock.
struct OperatingConsumptionLineInput: Codable, Equatable {
    var itemName: String
    var quantity: String? = nil
    var unit: String? = nil
    /// Manufacturing P1: material / consumable master the line draws from (BOM pre-fill).
    var masterId: String? = nil
    var unitCost: String? = nil
}

// MARK: - Operating masters (company-scoped CRUD)

struct OperatingMasterListPayload: Decodable {
    let items: [OperatingMasterPayload]
}

struct OperatingPriceListLinePayload: Decodable {
    let masterId: String?
    let price: String?
    let schemePct: String?
}

struct OperatingPriceListPayload: Decodable, Identifiable {
    let id: String
    let momentId: String?
    let name: String
    let channel: String?
    let priceUnit: String?
    let marginPct: String?
    let schemePct: String?
    let gstRate: String?
    let validFrom: String
    let validTo: String?
    let warehouseMasterId: String?
    let minOrder: String?
    let status: String?
    let version: Int?
    let lines: [OperatingPriceListLinePayload]?
    /// Raw price-list payload — MKT Client rate cards carry `rateCard: true`.
    let payload: [String: AnyDecodable]?
}

struct OperatingPriceListListPayload: Decodable {
    let items: [OperatingPriceListPayload]
}

/// The body `POST /companies/:companyId/operating-masters` accepts.
struct OperatingMasterCreateBody: Encodable {
    var kind: String
    var name: String
    var code: String? = nil
    var momentId: String? = nil
    var unit: String? = nil
    var dimension: String? = nil
    var conversionToBase: String? = nil
    var tracked: Bool? = nil
    var barcode: String? = nil
    var sellPrice: String? = nil
    var mrp: String? = nil
    var purchasePrice: String? = nil
    var gstApplicable: String? = nil
    var gstClassification: String? = nil
    var gstRate: String? = nil
    var priceIncludesGst: String? = nil
    var salePriceIncludesGst: String? = nil
    var purchasePriceIncludesGst: String? = nil
    var gstEffectiveFrom: String? = nil
    var hsn: String? = nil
    var gstin: String? = nil
    var businessState: String? = nil
    var billingState: String? = nil
    var deliveryState: String? = nil
    var parentMasterId: String? = nil
    /// DST-FORM party GST registration (REGISTERED | COMPOSITION | UNREGISTERED | NOT_SURE) — stored in payload.
    var gstRegistration: String? = nil
    /// ACTIVE | INACTIVE (defaults to ACTIVE server-side).
    var status: String? = nil
    /// Arbitrary JSON — retail uses category / subcategory; Distribution extras (phone, pack, …).
    var payload: [String: OperatingPayloadValue]? = nil
}

/// The body `PATCH /companies/:companyId/operating-masters/:id` accepts. Every field is
/// optional on the wire; `expectedVersion` is what makes the write optimistic.
struct OperatingMasterUpdateBody: Encodable {
    var kind: String? = nil
    var name: String? = nil
    var code: String? = nil
    var unit: String? = nil
    var dimension: String? = nil
    var conversionToBase: String? = nil
    var tracked: Bool? = nil
    var barcode: String? = nil
    var sellPrice: String? = nil
    var mrp: String? = nil
    var purchasePrice: String? = nil
    var gstApplicable: String? = nil
    var gstRate: String? = nil
    var salePriceIncludesGst: String? = nil
    var purchasePriceIncludesGst: String? = nil
    var hsn: String? = nil
    var gstin: String? = nil
    var businessState: String? = nil
    var billingState: String? = nil
    var deliveryState: String? = nil
    var parentMasterId: String? = nil
    var gstRegistration: String? = nil
    var status: String? = nil
    /// Replaces the stored payload — send the merged map (see `DistributionMasterExtras.merge`).
    var payload: [String: OperatingPayloadValue]? = nil
    var expectedVersion: Int
}

struct OperatingPriceListLineInput: Encodable {
    var masterId: String
    var price: String
    var schemePct: String?
}

struct OperatingPriceListCreateBody: Encodable {
    var name: String
    var momentId: String?
    var channel: String?
    var priceUnit: String?
    var marginPct: String?
    var schemePct: String?
    var gstRate: String?
    var validFrom: String
    var validTo: String?
    var warehouseMasterId: String?
    var minOrder: String?
    var status: String? = nil
    var lines: [OperatingPriceListLineInput]?
    /// MKT Client rate card (`payload.rateCard = true`, `5:32521`). Omitted when nil.
    var payload: [String: OperatingPayloadValue]? = nil
}

struct OperatingAllocationInput: Encodable {
    let sourceId: String
    let amount: String
}

struct OperatingPaymentInput: Encodable {
    var method: String
    var amount: String
}

struct OperatingLineInput: Encodable, Equatable {
    var itemName: String
    var quantity: String? = nil
    var unit: String? = nil
    var unitPrice: String? = nil
    var masterId: String? = nil
    var taxMode: String? = nil
    var gstRate: String? = nil
    /// Itemized tracked SKU — server fulfils and posts one linked stock reduction.
    var tracked: Bool? = nil
    /// Manufacturing P1 batch on an itemized sale line.
    var batchNumber: String? = nil
    var batchMasterId: String? = nil
    /// Consumer Services P1: SERVICE (default) or RETAIL add-on; retail lines name their stock master.
    var lineKind: String? = nil
    var itemMasterId: String? = nil
}

struct OperatingContractInput: Encodable {
    var entryMode: String? = nil
    var paymentState: String? = nil
    var receiptState: String? = nil
    var receivedAmount: String? = nil
    var quantityReceived: String? = nil
    var stockAction: String? = nil
    var stockReason: String? = nil
    var expenseCategory: String? = nil
    var appointmentAction: String? = nil
    var orderStatus: String? = nil
    var clientKey: String? = nil
    var reorderPoint: String? = nil
    var staffName: String? = nil
    var estimatedAmount: String? = nil
    var allocations: [OperatingAllocationInput]? = nil
    /// Split tender; amounts must sum to receivedAmount.
    var payments: [OperatingPaymentInput]? = nil
    var ownership: String? = nil
    var shipmentStatus: String? = nil
    var promisedAt: String? = nil
    var declaredQuantity: String? = nil
    var taxMode: String? = nil
    var taxAmount: String? = nil
    var originalCurrency: String? = nil
    var fxRate: String? = nil
    var convertedAmount: String? = nil
    var orderSide: String? = nil
    var goodsStatus: String? = nil
    var returnDirection: String? = nil
    var goodsOutcome: String? = nil
    var returnReason: String? = nil
    var gstRate: String? = nil
    var discount: String? = nil
    /// Explicit operator-entered cess ₹ — never from HSN tables.
    var cessAmount: String? = nil
    /// Explicit operator-entered cess % of taxable.
    var cessRate: String? = nil
    var taxJurisdiction: String? = nil
    var placeOfSupply: String? = nil
    var acceptedQuantity: String? = nil
    var productionStatus: String? = nil
    var deliveryStatus: String? = nil
    var quotationStatus: String? = nil
    var scrapQuantity: String? = nil
    /// `HOLD` (`TRD-QA-HOLD`): `NONE` | `HELD` | `RELEASED`.
    var holdStatus: String? = nil
    var holdReason: String? = nil
    /// `TRANSFER` (`TRD-QA-TRANSFER`): moves quantity between two masters.
    var transferFromMasterId: String? = nil
    var transferToMasterId: String? = nil
    var transferFromName: String? = nil
    var transferToName: String? = nil
    var stockDisposition: String? = nil
    var consumptionLines: [OperatingConsumptionLineInput]? = nil
    var bomLines: [OperatingConsumptionLineInput]? = nil
    /// Stock / kitchen station name.
    var locationName: String? = nil
    /// Restaurant floor table label on SALE / ORDER.
    var tableNumber: String? = nil
    /// Restaurant covers / party size.
    var covers: String? = nil
    /// Preferred restaurant table name (tableNumber is kept as the alias).
    var tableName: String? = nil
    var kotId: String? = nil
    var kotAction: String? = nil
    var heldLines: [OperatingKotHeldLineInput]? = nil
    var platformOrderId: String? = nil
    var packaging: String? = nil
    var serviceCharge: String? = nil
    /// DST-QA-03/04 + spend: payment method code (CASH/UPI/BANK/CHEQUE/CARD/CREDIT).
    var paymentMethod: String? = nil
    /// UPI reference / cheque number — required by the backend for UPI and CHEQUE.
    var paymentReference: String? = nil
    /// DST-QA-05 detailed expense subcategory.
    var expenseSubcategory: String? = nil
    /// DST-QA-05 detailed expense purpose.
    var purpose: String? = nil
    /// DST-QA-07 budget period kind (MONTH).
    var budgetPeriodKind: String? = nil
    // MKT Client (CLIENT_CAMPAIGN) QA-01…QA-10 — all optional, omitted when nil.
    var updateType: String? = nil
    var severity: String? = nil
    var assigneeName: String? = nil
    var activityType: String? = nil
    var lifecycleStage: String? = nil
    var activityScope: String? = nil
    var channelId: String? = nil
    var channelFamily: String? = nil
    var platformMethod: String? = nil
    var templateKey: String? = nil
    var templateVersion: String? = nil
    var milestone: String? = nil
    var ownerName: String? = nil
    var percentComplete: Double? = nil
    var proofRequired: Bool? = nil
    var asOf: String? = nil
    var attributionWindow: String? = nil
    var attributionModel: String? = nil
    var metricRows: [OperatingMetricRowInput]? = nil
    var invoiceNumber: String? = nil
    var invoiceDate: String? = nil
    var tdsAmount: String? = nil
    var decisionAction: String? = nil
    var delegateTo: String? = nil
    var decideBy: String? = nil
    var channelMoves: [OperatingChannelMoveInput]? = nil
    /// Retail park-bill: PARKED | CHARGED | VOIDED.
    var parkedBillStatus: String? = nil
    var billNumber: String? = nil
    var receiptNumber: String? = nil
    /// Consumer Services room label / master (optional JSON; no migration).
    var roomName: String? = nil
    var roomMasterId: String? = nil
    /// Consumer Services staff master (staffName already exists).
    var staffMasterId: String? = nil
    /// Apply an unearned booking deposit when finalizing a SERVICE charge.
    var advanceApplied: Bool? = nil
    /// Manufacturing P1 quote lifecycle: validity day and the quote this order supersedes.
    var quoteValidUntil: String? = nil
    var supersedesQuotationId: String? = nil
    /// Manufacturing P1 batch / location / product master on Production / Sale / Delivery.
    var productMasterId: String? = nil
    var locationMasterId: String? = nil
    var batchNumber: String? = nil
    var batchMasterId: String? = nil
    /// Consumer Services booking / hold end (full ISO); the start is the event `occurredAt`.
    var endsAt: String? = nil
    /// Consumer Services P1 (JSON contract only; no migration): charge extras.
    var serviceMasterId: String? = nil
    var sacCode: String? = nil
    var tipAmount: String? = nil
    var billDiscountAmount: String? = nil
    var splitPayments: [ConsumerSplitPaymentInput]? = nil
    var packageGrant: ConsumerPackageGrantInput? = nil
    var packageRedemption: ConsumerPackageRedemptionInput? = nil
    var customerCreditApplied: String? = nil
    /// Consumer Services P1 cancel / no-show fee and what the deposit does.
    var cancellationFee: String? = nil
    var noShowFee: String? = nil
    var depositDisposition: String? = nil
    /// Consumer Services P1 RETURN: CASH_REFUND | CUSTOMER_CREDIT.
    var refundDisposition: String? = nil
}

/// MKT Client QA-10 metric row (`metricCode` + locked unit).
struct OperatingMetricRowInput: Encodable, Equatable {
    var metricCode: String
    var value: String
    var unit: String
}

/// MKT Client channel allocation / budget transfer move (signed; must net to zero).
struct OperatingChannelMoveInput: Encodable, Equatable {
    var channelName: String
    var amount: String
}

extension String {
    /// Trimmed-empty → nil (MKT Client helpers; avoids clashing with other `nilIfBlank` helpers).
    var nilIfBlankMkt: String? {
        let t = trimmingCharacters(in: .whitespacesAndNewlines)
        return t.isEmpty ? nil : t
    }
}

struct MeBootstrap: Decodable {
    let userId: String
    let displayName: String?
    let email: String?
    let firebaseUid: String?
    let timezone: String?
    let locale: String?
    let status: String?
    let roles: [String]?
    let permissions: [String]?
    let capabilities: [String]?
    let supportedContexts: [String]?
    let currentlySelectedContext: String?
    let activeMoments: BootstrapMomentsPayload?
    let companies: [CompanyItemPayload]?
    let selectedCompany: CompanyItemPayload?
    let preferences: BootstrapPreferencesPayload?
    let featureFlags: [String: AnyDecodable]?
}

struct BootstrapMomentsPayload: Decodable {
    let personal: [BootstrapMomentPayload]?
    let group: [BootstrapMomentPayload]?
    let business: [BootstrapMomentPayload]?
}

struct BootstrapMomentPayload: Decodable {
    let momentId: String
    let title: String
    let status: String
    let momentTypeCode: String?
    let domainCode: String?
    let companyId: String?
    let participantCount: Int?
}

struct BootstrapPreferencesPayload: Decodable {
    let timezone: String?
    let locale: String?
}

struct PatchMePayload: Decodable {
    let userId: String
    let displayName: String?
    let timezone: String?
    let locale: String?
}

struct SoftDeletePayload: Decodable {
    let userId: String
    let status: String
}

struct MeExportPayload: Codable {
    let exportedAt: String?
    let profile: MeExportProfilePayload?
    let devices: [MeExportDevicePayload]?
    let consents: [MeExportConsentPayload]?
    let processors: [MeExportProcessorPayload]?
    let notes: [String]?
}

struct MeExportProfilePayload: Codable {
    let userId: String?
    let email: String?
    let displayName: String?
    let timezone: String?
    let locale: String?
    let status: String?
}

struct MeExportDevicePayload: Codable {
    let deviceId: String?
    let platform: String?
    let appVersion: String?
    let lastSeenAt: String?
    let revoked: Bool?
}

struct MeExportConsentPayload: Codable {
    let code: String?
    let displayName: String?
    let description: String?
    let granted: Bool?
    let consentId: String?
    let grantedAt: String?
}

struct MeExportProcessorPayload: Codable {
    let name: String?
    let purpose: String?
}

struct ErasurePreflightPayload: Decodable {
    let canErase: Bool?
    let blockers: [ErasureBlockerPayload]?
    let personalMomentsToDelete: [ErasureMomentPayload]?
    let groupMembershipsToLeave: [ErasureMomentPayload]?
    let companyMembershipsToLeave: [ErasureCompanyPayload]?
    let soleMemberGroupsToDelete: [ErasureMomentPayload]?
}

struct ErasureBlockerPayload: Decodable {
    let kind: String?
    let id: String?
    let title: String?
    let message: String?
}

struct ErasureMomentPayload: Decodable {
    let momentId: String?
    let title: String?
    let role: String?
}

struct ErasureCompanyPayload: Decodable {
    let companyId: String?
    let name: String?
    let membershipType: String?
}

struct AccountErasedPayload: Decodable {
    let userId: String?
    let status: String?
    let erased: MeErasedCountsPayload?
}

struct MeErasedCountsPayload: Decodable {
    let personalMoments: Int?
    let soleMemberGroups: Int?
    let groupsLeft: Int?
    let companiesLeft: Int?
    let consentsWithdrawn: Int?
    let userMediaExpired: Int?
    let notificationsCleared: Int?
}

struct DeviceListPayload: Decodable {
    let items: [DeviceItemPayload]
}

struct DeviceItemPayload: Decodable {
    let deviceId: String
    let userDeviceId: String?
    let platform: String?
    let appVersion: String?
    let lastSeenAt: String?
    let revoked: Bool?
}

struct ConsentListPayload: Decodable {
    let purposes: [ConsentPurposePayload]
}

struct ConsentPurposePayload: Decodable {
    let code: String
    let displayName: String?
    let description: String?
    let status: String?
    let granted: Bool?
    let consentId: String?
    let grantedAt: String?
}

struct ConsentMutationPayload: Decodable {
    let consentId: String?
    let purposeCode: String?
    let status: String?
}

struct RegisterDevicePayload: Decodable {
    let deviceId: String?
    let userId: String?
    let platform: String?
    let status: String?
}

struct RevokeDevicePayload: Decodable {
    let deviceId: String?
    let userId: String?
    let status: String?
}

struct AnalyticsRefreshPayload: Decodable {
    let metricsWritten: Int?
    let narrative: Bool?
    let skippedReason: String?
}

struct AnalyticsInsightItemPayload: Decodable {
    let insightId: String
    let source: String?
    let insightCode: String?
    let title: String?
    let body: String?
    let computedAt: String?
    let dataThrough: String?
    let status: String?
    let version: String?
}

struct AnalyticsInsightsMetaPayload: Decodable {
    let contractVersion: String?
    let status: String?
    let computedAt: String?
    let dataThrough: String?
    let version: String?
}

struct AnalyticsInsightsPayload: Decodable {
    let items: [AnalyticsInsightItemPayload]
    let meta: AnalyticsInsightsMetaPayload?
}

struct AnalyticsMetricItemPayload: Decodable, Identifiable {
    var id: String { metricCode ?? UUID().uuidString }
    let metricCode: String?
    let label: String?
    let value: Double?
    let unitCode: String?
    let computedAt: String?
    let status: String?
}

struct AnalyticsMetricsPayload: Decodable {
    let items: [AnalyticsMetricItemPayload]
}

private struct SuccessEnvelope<T: Decodable>: Decodable {
    let data: T
    let correlationId: String
}

private struct SuccessEnvelopeWithHints<T: Decodable>: Decodable {
    let data: T
    let correlationId: String
    let projectionHints: [ProjectionHintPayload]?
}

private struct CompanyListPayload: Decodable {
    let items: [CompanyItemPayload]
}

struct CompanyItemPayload: Decodable {
    let companyId: String
    let displayName: String
    let profileJson: [String: AnyDecodable]?
}

private struct CursorPagePayload<T: Decodable>: Decodable {
    let items: [T]
    let nextCursor: String?
}

private struct GroupMomentItemPayload: Decodable {
    let momentId: String?
    let title: String?
    let status: String?
    let groupFamily: String?
    let momentTypeCode: String?
    let participantCount: Int?
}

private struct PersonalMomentItemPayload: Decodable {
    let momentId: String
    let title: String
    let status: String
    let momentTypeCode: String?
}

private struct BusinessMomentItemPayload: Decodable {
    let momentId: String
    let title: String
    let status: String
    let momentTypeCode: String?
    let businessFamily: String?
    let companyId: String?
    let participantCount: Int?
}

private struct ProjectionEnvelopePayload: Decodable {
    // Projection shape varies; presence of a successful envelope is enough for shell.
}

private struct APIErrorBody: Decodable {
    let code: String?
    let message: String?
    /// `details.fieldErrors` (`{ field: message }`) — MKT Client inline errors. Tolerant of other shapes.
    let fieldErrors: [String: String]?
    /// `details.reason` — e.g. `CLIENT_ONLY` (Marketing v5.1 AT-11 on Own campaigns).
    let reason: String?

    private enum CodingKeys: String, CodingKey { case code, message, details }
    private struct Details: Decodable {
        let fieldErrors: [String: String]?
        let reason: String?
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        code = try? c.decodeIfPresent(String.self, forKey: .code)
        message = try? c.decodeIfPresent(String.self, forKey: .message)
        let details = (try? c.decodeIfPresent(Details.self, forKey: .details)) ?? nil
        fieldErrors = details?.fieldErrors
        reason = details?.reason
    }
}

/// Server `details.fieldErrors` keyed by the Idempotency-Key of the failed write. `APIErrorKind`
/// stays a plain string enum (backward compatible); callers that care (MKT Client capture) read
/// the map for the key they sent. Thread-safe.
enum OperatingFieldErrorsRegistry {
    private static let lock = NSLock()
    private static var byKey: [String: [String: String]] = [:]

    /// Reserved map key carrying `details.reason` (stripped by `MarketingCaptureValidation.failure`).
    static let reasonKey = "_reason"

    /// Records field errors plus `details.reason` (under [reasonKey]) for [key].
    static func record(_ errors: [String: String]?, reason: String?, key: String?) {
        var merged = errors ?? [:]
        if let reason, !reason.isEmpty { merged[reasonKey] = reason }
        record(merged, key: key)
    }

    static func record(_ errors: [String: String]?, key: String?) {
        guard let key, let errors, !errors.isEmpty else { return }
        lock.lock(); defer { lock.unlock() }
        byKey[key] = errors
        if byKey.count > 64 { byKey.removeValue(forKey: byKey.keys.first!) }
    }

    /// Returns and clears the field errors for [key] (empty when the server sent none).
    static func take(key: String?) -> [String: String] {
        guard let key else { return [:] }
        lock.lock(); defer { lock.unlock() }
        return byKey.removeValue(forKey: key) ?? [:]
    }
}

enum APIConfig {
    /// UserDefaults key for Account → Developer API server override (LAN IP for device testing).
    static let baseURLOverrideKey = "momentra_api_base_url_override"

    /// Production HTTPS.
    static let productionAPIBase = "https://api.momentra.tech/"

    /// Resolution order:
    /// 1. Scheme env `MOMENTRA_API_BASE_URL`
    /// 2. UserDefaults override (Account “API server” — use LAN IP on physical devices)
    /// 3. Info.plist `MomentraAPIBaseURL` (match Android `local.properties` API_BASE_URL)
    /// 4. Loopback fallback (`127.0.0.1:3000`) — simulator only; devices need LAN IP via override/plist
    ///
    /// Physical devices must not rely on `127.0.0.1` — set Override to e.g. `http://192.168.x.x:3000/`.
    static var baseURL: URL {
        clearInsecureOverrideIfNeeded()
        if let env = ProcessInfo.processInfo.environment["MOMENTRA_API_BASE_URL"]?
            .trimmingCharacters(in: .whitespacesAndNewlines),
           !env.isEmpty,
           let url = Self.normalizedBaseURL(env) {
            return url
        }
        if let override = UserDefaults.standard.string(forKey: baseURLOverrideKey),
           let url = Self.normalizedBaseURL(override) {
            return url
        }
        if let plist = Bundle.main.object(forInfoDictionaryKey: "MomentraAPIBaseURL") as? String,
           let url = Self.normalizedBaseURL(plist) {
            return url
        }
#if DEBUG
        return URL(string: "http://127.0.0.1:3000/")!
#else
        return URL(string: Self.productionAPIBase)!
#endif
    }

    static var baseURLDescription: String { baseURL.absoluteString }

    static var baseURLOverride: String {
        get { UserDefaults.standard.string(forKey: baseURLOverrideKey) ?? "" }
        set {
            let trimmed = newValue.trimmingCharacters(in: .whitespacesAndNewlines)
            if trimmed.isEmpty {
                UserDefaults.standard.removeObject(forKey: baseURLOverrideKey)
            } else {
                UserDefaults.standard.set(trimmed, forKey: baseURLOverrideKey)
            }
        }
    }

    /// Release builds drop a stored http override so a bearer token cannot follow it.
    static func clearInsecureOverrideIfNeeded() {
        #if !DEBUG
        guard let override = UserDefaults.standard.string(forKey: baseURLOverrideKey)?
            .trimmingCharacters(in: .whitespacesAndNewlines).lowercased(),
              override.hasPrefix("http://") else { return }
        UserDefaults.standard.removeObject(forKey: baseURLOverrideKey)
        #endif
    }

    private static func normalizedBaseURL(_ raw: String) -> URL? {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return nil }
        let withSlash = trimmed.hasSuffix("/") ? trimmed : trimmed + "/"
        guard let url = URL(string: withSlash), let scheme = url.scheme?.lowercased() else { return nil }
        if scheme == "https" { return url }
        #if DEBUG
        if scheme == "http", isLoopbackOrPrivateLan(url) { return url }
        #endif
        return nil
    }

    private static func isLoopbackOrPrivateLan(_ url: URL) -> Bool {
        let host = (url.host ?? "").lowercased()
        if host == "localhost" || host == "127.0.0.1" || host == "::1" { return true }
        if host.hasPrefix("10.") || host.hasPrefix("192.168.") { return true }
        let parts = host.split(separator: ".")
        if host.hasPrefix("172."), parts.count >= 2, let second = Int(parts[1]), (16...31).contains(second) {
            return true
        }
        return false
    }
}

/// Caches Firebase ID tokens so every API call does not await getIDToken().
private actor AuthTokenCache {
    static let shared = AuthTokenCache()
    private var token: String?
    private var fetchedAt: Date?
    private let ttl: TimeInterval = 55 * 60

    func get(forceRefresh: Bool = false) async throws -> String {
        if !forceRefresh,
           let token,
           let fetchedAt,
           Date().timeIntervalSince(fetchedAt) < ttl {
            return token
        }
        guard let user = Auth.auth().currentUser else {
            throw APIErrorKind.unauthenticated("UNAUTHORIZED")
        }
        let fresh = try await user.getIDToken(forcingRefresh: forceRefresh)
        token = fresh
        fetchedAt = Date()
        return fresh
    }

    func clear() {
        token = nil
        fetchedAt = nil
    }
}

final class APIClient {
    static let shared = APIClient()
    private let decoder = JSONDecoder()
    private let session: URLSession = {
        let config = URLSessionConfiguration.default
        config.timeoutIntervalForRequest = 20
        config.timeoutIntervalForResource = 30
        config.waitsForConnectivity = false
        config.httpMaximumConnectionsPerHost = 8
        return URLSession(configuration: config)
    }()

    private init() {}

    func warmAuthToken() {
        Task { _ = try? await AuthTokenCache.shared.get() }
    }

    func firebaseIdToken(forceRefresh: Bool = false) async throws -> String {
        try await AuthTokenCache.shared.get(forceRefresh: forceRefresh)
    }

    func clearAuthTokenCache() {
        Task { await AuthTokenCache.shared.clear() }
    }

    func bootstrapMe() async throws -> MeBootstrap {
        try await authorizedGet(path: "v1/me")
    }

    @discardableResult
    func patchMe(displayName: String? = nil, timezone: String? = nil, locale: String? = nil) async throws -> PatchMePayload {
        struct Body: Encodable {
            let displayName: String?
            let timezone: String?
            let locale: String?
        }
        return try await authorizedPatch(
            path: "v1/me",
            body: Body(displayName: displayName, timezone: timezone, locale: locale)
        )
    }

    @discardableResult
    func softDeleteMe() async throws -> AccountErasedPayload {
        try await authorizedDelete(path: "v1/me")
    }

    func erasurePreflight() async throws -> ErasurePreflightPayload {
        try await authorizedGet(path: "v1/me/erasure-preflight")
    }

    func listDevices() async throws -> DeviceListPayload {
        try await authorizedGet(path: "v1/me/devices")
    }

    struct GlobalNotificationPrefsPayload: Decodable {
        let pushNotificationsEnabled: Bool
        let categories: NotificationCategoriesPayload?
        let quietHoursStart: String?
        let quietHoursEnd: String?
        let digestEnabled: Bool?
    }

    struct NotificationCategoriesPayload: Codable {
        var finance: Bool?
        var tasks: Bool?
        var social: Bool?
        var invites: Bool?
        var approvals: Bool?
        var reminders: Bool?
    }

    struct MomentNotificationPrefsPayload: Decodable {
        let momentId: String
        let notifyOnChanges: Bool
        let notificationCadence: String?
        let reminderPreferences: [String: Bool]?
    }

    struct NotificationInboxPayload: Decodable {
        let items: [NotificationInboxItemPayload]
        let unreadCount: Int
    }

    struct NotificationInboxItemPayload: Decodable {
        let notificationId: String
        let eventName: String
        let categoryCode: String
        let priorityCode: String
        let title: String
        let body: String
        let momentId: String?
        let momentTitle: String?
        let threadKey: String?
        let deepLink: String?
        let actorDisplayName: String?
        let readAt: String?
        let createdAt: String
    }

    func getMyNotificationPreferences() async throws -> GlobalNotificationPrefsPayload {
        try await authorizedGet(path: "v1/me/notification-preferences")
    }

    @discardableResult
    func patchMyNotificationPreferences(
        pushNotificationsEnabled: Bool? = nil,
        categories: NotificationCategoriesPayload? = nil,
        quietHoursStart: String? = nil,
        quietHoursEnd: String? = nil,
        digestEnabled: Bool? = nil
    ) async throws -> GlobalNotificationPrefsPayload {
        struct Body: Encodable {
            let pushNotificationsEnabled: Bool?
            let categories: NotificationCategoriesPayload?
            let quietHoursStart: String?
            let quietHoursEnd: String?
            let digestEnabled: Bool?
        }
        return try await authorizedPatch(
            path: "v1/me/notification-preferences",
            body: Body(
                pushNotificationsEnabled: pushNotificationsEnabled,
                categories: categories,
                quietHoursStart: quietHoursStart,
                quietHoursEnd: quietHoursEnd,
                digestEnabled: digestEnabled
            )
        )
    }

    func getMomentNotificationPreferences(momentId: String) async throws -> MomentNotificationPrefsPayload {
        try await authorizedGet(path: "v1/moments/\(momentId)/notification-preferences")
    }

    @discardableResult
    func patchMomentNotificationPreferences(
        momentId: String,
        notifyOnChanges: Bool? = nil,
        notificationCadence: String? = nil,
        reminderPreferences: [String: Bool]? = nil
    ) async throws -> MomentNotificationPrefsPayload {
        struct Body: Encodable {
            let notifyOnChanges: Bool?
            let notificationCadence: String?
            let reminderPreferences: [String: Bool]?
        }
        return try await authorizedPatch(
            path: "v1/moments/\(momentId)/notification-preferences",
            body: Body(
                notifyOnChanges: notifyOnChanges,
                notificationCadence: notificationCadence,
                reminderPreferences: reminderPreferences
            )
        )
    }

    func listMyNotifications(limit: Int = 30, unreadOnly: Bool? = nil) async throws -> NotificationInboxPayload {
        var query: [String: String] = ["limit": String(limit)]
        if let unreadOnly {
            query["unreadOnly"] = String(unreadOnly)
        }
        return try await authorizedGet(path: "v1/me/notifications", query: query)
    }

    @discardableResult
    func markMyNotificationsRead(notificationIds: [String]? = nil, all: Bool? = nil) async throws -> [String: Int] {
        struct Body: Encodable {
            let notificationIds: [String]?
            let all: Bool?
        }
        struct Result: Decodable { let updatedCount: Int }
        let data: Result = try await authorizedPost(
            path: "v1/me/notifications/read",
            body: Body(notificationIds: notificationIds, all: all),
            idempotencyKey: UUID().uuidString
        )
        return ["updatedCount": data.updatedCount]
    }

    func listConsents() async throws -> ConsentListPayload {
        try await authorizedGet(path: "v1/me/consents")
    }

    func exportMe() async throws -> MeExportPayload {
        try await authorizedGet(path: "v1/me/export")
    }

    @discardableResult
    func grantConsent(purposeCode: String) async throws -> ConsentMutationPayload {
        struct Body: Encodable { let purposeCode: String; let scopeType = "USER" }
        return try await authorizedPost(
            path: "v1/me/consents/grant",
            body: Body(purposeCode: purposeCode),
            idempotencyKey: UUID().uuidString
        )
    }

    @discardableResult
    func withdrawConsent(purposeCode: String) async throws -> ConsentMutationPayload {
        struct Body: Encodable { let purposeCode: String; let scopeType = "USER" }
        return try await authorizedPost(
            path: "v1/me/consents/withdraw",
            body: Body(purposeCode: purposeCode),
            idempotencyKey: UUID().uuidString
        )
    }

    @discardableResult
    func registerDevice(deviceId: String, platform: String = "IOS", pushToken: String? = nil) async throws -> RegisterDevicePayload {
        struct Body: Encodable {
            let deviceId: String
            let platform: String
            let pushToken: String?
        }
        return try await authorizedPost(
            path: "v1/me/devices",
            body: Body(deviceId: deviceId, platform: platform, pushToken: pushToken),
            idempotencyKey: UUID().uuidString
        )
    }

    @discardableResult
    func revokeDevice(deviceId: String) async throws -> RevokeDevicePayload {
        try await authorizedDelete(path: "v1/me/devices/\(deviceId)")
    }

    func listAnalyticsInsights(scopeType: String = "USER", scopeId: String? = nil) async throws -> AnalyticsInsightsPayload {
        var query: [String: String] = ["scopeType": scopeType]
        if let scopeId { query["scopeId"] = scopeId }
        return try await authorizedGet(path: "v1/analytics/insights", query: query)
    }

    func listAnalyticsMetrics(scopeType: String = "USER", scopeId: String? = nil) async throws -> AnalyticsMetricsPayload {
        var query: [String: String] = ["scopeType": scopeType]
        if let scopeId { query["scopeId"] = scopeId }
        return try await authorizedGet(path: "v1/analytics/metrics", query: query)
    }

    @discardableResult
    func refreshAnalytics(context: String, companyId: String? = nil, momentId: String? = nil) async throws -> AnalyticsRefreshPayload {
        struct Body: Encodable {
            let context: String
            let companyId: String?
            let momentId: String?
        }
        return try await authorizedPost(
            path: "v1/analytics/refresh",
            body: Body(context: context, companyId: companyId, momentId: momentId),
            idempotencyKey: UUID().uuidString
        )
    }

    func listCompanies() async throws -> [CompanySummary] {
        let payload: CompanyListPayload = try await authorizedGet(path: "v1/companies")
        return payload.items.map { item in
            let audience = (item.profileJson?["audience"]?.value as? String)
            return CompanySummary(
                companyId: item.companyId,
                displayName: item.displayName,
                audience: audience
            )
        }
    }

    struct CreateCompanyResult: Decodable {
        let companyId: String
        let displayName: String
        let version: Int
    }

    struct CompanyDetailPayload: Decodable {
        let companyId: String
        let displayName: String
        let legalName: String?
        let version: Int
        let profileJson: [String: AnyDecodable]?
        let taxIdentifier: String?
        let timezone: String?
        let companyType: String?
        let status: String?
    }

    struct CreateLocationResult: Decodable {
        let locationId: String
        let companyId: String
        let name: String
    }

    @discardableResult
    func createCompany(
        displayName: String,
        legalName: String,
        timezone: String = "UTC",
        companyType: String? = nil,
        taxIdentifier: String? = nil,
        profileJson: [String: Any]? = nil
    ) async throws -> CreateCompanyResult {
        struct Body: Encodable {
            let displayName: String
            let legalName: String
            let timezone: String
            let companyType: String?
            let taxIdentifier: String?
            let profileJson: [String: JSONEncodableValue]?
        }
        return try await authorizedPost(
            path: "v1/companies",
            body: Body(
                displayName: displayName,
                legalName: legalName,
                timezone: timezone,
                companyType: companyType,
                taxIdentifier: taxIdentifier,
                profileJson: profileJson.map { JSONEncodableValue.map($0) }
            ),
            idempotencyKey: UUID().uuidString
        )
    }

    /// Uploads a company logo and returns the completed media id.
    func uploadCompanyLogo(companyId: String, bytes: Data, contentType: String = "image/jpeg") async throws -> String {
        struct IntentBody: Encodable {
            let contentType: String
            let byteSize: Int
            let scopeType: String
            let scopeId: String
        }
        struct CompleteBody: Encodable { let storageKey: String }
        let intent: MediaUploadIntentResult = try await authorizedPost(
            path: "v1/media/uploads",
            body: IntentBody(contentType: contentType, byteSize: bytes.count, scopeType: "COMPANY", scopeId: companyId),
            idempotencyKey: UUID().uuidString
        )
        guard let storageKey = intent.storageKey else {
            throw URLError(.badServerResponse)
        }
        try await putBytesToSignedUrl(signedUrl: intent.signedUrl, bytes: bytes, contentType: contentType)
        let completed: MediaUploadCompleteResult = try await authorizedPost(
            path: "v1/media/uploads/\(intent.uploadId)/complete",
            body: CompleteBody(storageKey: storageKey),
            idempotencyKey: UUID().uuidString
        )
        return completed.mediaId
    }

    @discardableResult
    func createLocation(
        companyId: String,
        name: String,
        addressText: String?,
        timezone: String?
    ) async throws -> CreateLocationResult {
        struct Body: Encodable {
            let name: String
            let addressText: String?
            let timezone: String?
        }
        return try await authorizedPost(
            path: "v1/companies/\(companyId)/locations",
            body: Body(name: name, addressText: addressText, timezone: timezone),
            idempotencyKey: UUID().uuidString
        )
    }

    struct CompanyLocationItemPayload: Decodable, Identifiable {
        var id: String { locationId }
        let locationId: String
        let name: String
        let addressText: String?
        let timezone: String?
        let status: String?
        let version: Int?

        init(
            locationId: String,
            name: String,
            addressText: String?,
            timezone: String?,
            status: String?,
            version: Int? = nil
        ) {
            self.locationId = locationId
            self.name = name
            self.addressText = addressText
            self.timezone = timezone
            self.status = status
            self.version = version
        }
    }

    struct CompanyLocationListPayload: Decodable {
        let items: [CompanyLocationItemPayload]
    }

    func listCompanyLocations(companyId: String) async throws -> [CompanyLocationItemPayload] {
        let payload: CompanyLocationListPayload = try await authorizedGet(path: "v1/companies/\(companyId)/locations")
        return payload.items
    }

    @discardableResult
    func updateCompanyLocation(
        companyId: String,
        locationId: String,
        name: String? = nil,
        addressText: String? = nil,
        timezone: String? = nil,
        status: String? = nil,
        expectedVersion: Int,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> PersonalProjectionPayload {
        var body: [String: Any] = ["expectedVersion": expectedVersion]
        if let name { body["name"] = name }
        if let addressText { body["addressText"] = addressText }
        if let timezone { body["timezone"] = timezone }
        if let status { body["status"] = status }
        return try await patchLocation(
            companyId: companyId,
            locationId: locationId,
            body: body,
            idempotencyKey: idempotencyKey
        )
    }

    func groupMomentPreviewCount() async throws -> Int {
        let page: CursorPagePayload<GroupMomentItemPayload> =
            try await authorizedGet(path: "v1/group/moments", query: ["limit": "1"])
        return page.items.count
    }

    func listPersonalMoments(limit: Int = 20) async throws -> [MomentSummary] {
        let page: CursorPagePayload<PersonalMomentItemPayload> =
            try await authorizedGet(path: "v1/personal/moments", query: ["limit": String(limit)])
        return page.items.map {
            MomentSummary(
                momentId: $0.momentId,
                title: $0.title,
                status: $0.status,
                momentTypeCode: $0.momentTypeCode
            )
        }
    }

    func listGroupMoments(limit: Int = 20, lifecycle: String = "active") async throws -> [MomentSummary] {
        let page: CursorPagePayload<GroupMomentItemPayload> =
            try await authorizedGet(
                path: "v1/group/moments",
                query: ["limit": String(limit), "lifecycle": lifecycle]
            )
        return page.items.compactMap { item in
            guard let id = item.momentId else { return nil }
            return MomentSummary(
                momentId: id,
                title: item.title ?? "Moment",
                status: item.status ?? "UNKNOWN",
                momentTypeCode: item.momentTypeCode,
                participantCount: item.participantCount ?? 0
            )
        }
    }

    func listBusinessMoments(limit: Int = 20, lifecycle: String = "active") async throws -> [MomentSummary] {
        let page: CursorPagePayload<BusinessMomentItemPayload> =
            try await authorizedGet(
                path: "v1/business/moments",
                query: ["limit": String(limit), "lifecycle": lifecycle]
            )
        return page.items.map {
            let family = ($0.momentTypeCode?.isEmpty == false) ? $0.momentTypeCode : $0.businessFamily
            return MomentSummary(
                momentId: $0.momentId,
                title: $0.title,
                status: $0.status,
                momentTypeCode: family,
                companyId: $0.companyId,
                participantCount: $0.participantCount ?? 0
            )
        }
    }

    struct BusinessSetupCatalogItemPayload: Decodable {
        let familyCode: String
        let title: String
        let subtitle: String?
        let defaultMomentTypeCode: String?
        let activateLabel: String?
        let defaultTitle: String?
    }

    struct BusinessSetupItemPayload: Decodable, Identifiable {
        var id: String { setupId }
        let setupId: String
        let familyCode: String
        let title: String
        let momentId: String
        let companyId: String
        let status: String
        let preferences: [String: AnyDecodable]?
        let createdAt: String
    }

    struct BusinessSetupsPayload: Decodable {
        let catalog: [BusinessSetupCatalogItemPayload]
        let mine: [BusinessSetupItemPayload]
    }

    func getBusinessSetups() async throws -> BusinessSetupsPayload {
        try await authorizedGet(path: "v1/business/setups")
    }

    struct ActivateBusinessSetupResult: Decodable {
        let setupId: String
        let familyCode: String
        let momentId: String
        let companyId: String
        let momentTypeCode: String
        let title: String
        let status: String
        let version: Int
    }

    func activateBusinessSetup(
        familyCode: String,
        companyId: String,
        title: String? = nil,
        momentTypeCode: String? = nil,
        preferences: [String: Any]? = nil,
        timezone: String = "UTC",
        idempotencyKey: String = UUID().uuidString
    ) async throws -> ActivateBusinessSetupResult {
        struct Body: Encodable {
            let companyId: String
            let title: String?
            let momentTypeCode: String?
            let preferences: [String: JSONEncodableValue]?
            let timezone: String
        }
        return try await authorizedPost(
            path: "v1/business/setups/\(familyCode)/activate",
            body: Body(
                companyId: companyId,
                title: title,
                momentTypeCode: momentTypeCode,
                preferences: preferences.map { JSONEncodableValue.map($0) },
                timezone: timezone
            ),
            idempotencyKey: idempotencyKey
        )
    }

    func getLife360() async throws {
        let _: ProjectionEnvelopePayload = try await authorizedGet(path: "v1/life360")
    }

    struct CreateExpenseResult: Decodable {
        let expenseId: String
        let momentId: String
        let amount: String
        let currencyCode: String
        let status: String
        let version: Int
    }

    struct PersonalPulsePayload: Decodable {
        let userId: String
        let attentionCount: Int?
        let activeMomentCount: Int
        let recoveryScore: String?
        let moodState: String?
        let rhythmScore: String?
        let wellbeingScore: String?
        let projectionVersion: Int
        let widgetPayload: [String: AnyDecodable]?
        let updatedAt: String?
    }

    /// Personal Life Health — Figma `1047:7689`.
    struct PersonalLifePayload: Decodable {
        let userId: String
        let activeAreaCount: Int?
        /// FIGMA_SEEDED | REAL — clients must not treat seeded sections as PASS (S2 G3).
        let dataQuality: String?
        let sectionQuality: [String: String]?
        let score: Int?
        let scoreMax: Int?
        let statusLabel: String?
        let trendLabel: String?
        let insight: String?
        let areaScores: [LifeAreaScore]?
        let drift: LifeDrift?
        let leverage: LifeLeverage?
        let balance: [LifeBalanceAxis]?
        let emotionalTrend: LifeEmotionalTrend?
        let dominantEmotion: LifeDominantEmotion?
        let happyDrivers: LifeHappyDrivers?
        let journey: LifeJourney?
        let aiInsights: LifeAiInsights?
        let thisWeek: ThisWeek?
        let projectionVersion: Int?
        let updatedAt: String?

        struct ThisWeek: Decodable {
            let expenseTotal: String?
            let incomeTotal: String?
            let currencyCode: String?
            let spendByCurrency: [String: String]?
            let periodLogs: Int?
            let moodOrRecoveryLogs: Int?
            let periodStart: String?
            let periodEnd: String?
            let byFamily: [ByFamily]?
            let highlights: [Highlight]?
        }
        struct ByFamily: Decodable {
            let familyCode: String
            let label: String
            let expenseTotal: String?
            let incomeTotal: String?
            let periodLogs: Int?
            let moodOrRecoveryLogs: Int?
        }
        struct Highlight: Decodable {
            let familyCode: String
            let title: String
            let occurredAt: String
            let activityCode: String
        }

        struct LifeAreaScore: Decodable {
            let code: String
            let label: String
            let score: Int?
            let color: String
        }
        struct LifeDrift: Decodable {
            let title: String
            let headline: String
            let body: String
            let ctaLabel: String
        }
        struct LifeLeverage: Decodable {
            let title: String
            let actionTitle: String
            let actionBody: String
            let ctaLabel: String
            /// LOG_RECOVERY | LOG_SPEND | OPEN_ADD | NONE
            let ctaAction: String?
            let impacts: [LifeImpact]?
        }
        struct LifeImpact: Decodable {
            let label: String
            let delta: String
            let tone: String?
        }
        struct LifeBalanceAxis: Decodable {
            let code: String
            let label: String
            let score: Int
            let badge: String
            let badgeTone: String?
        }
        struct LifeEmotionalTrend: Decodable {
            let subtitle: String
            let series: [LifeEmotionSeries]?
        }
        struct LifeEmotionSeries: Decodable {
            let code: String
            let label: String
            let color: String
            let points: [Double]?
        }
        struct LifeDominantEmotion: Decodable {
            let title: String
            let headline: String
            let segments: [LifeEmotionSegment]?
        }
        struct LifeEmotionSegment: Decodable {
            let label: String
            let percent: Int
            let color: String
        }
        struct LifeHappyDrivers: Decodable {
            let title: String
            let subtitle: String
            let items: [String]?
        }
        struct LifeJourney: Decodable {
            let title: String
            let subtitle: String
            let items: [LifeJourneyItem]?
        }
        struct LifeJourneyItem: Decodable {
            let icon: String
            let title: String
            let whenLabel: String?
            let value: String
            let tone: String?
            let familyCode: String?
            let momentId: String?
            let activityCode: String?

            enum CodingKeys: String, CodingKey {
                case icon, title, value, tone, familyCode, momentId, activityCode
                case whenLabel = "when"
            }
        }
        struct LifeAiInsights: Decodable {
            let title: String
            let lead: String
            let body: String
        }
    }

    struct ActivityItemPayload: Decodable, Identifiable {
        var id: String { occurredAt + title + (activityPayload?.expenseId ?? activityPayload?.incomeId ?? activityPayload?.contributionId ?? activityPayload?.activityId ?? "") }
        let activityCode: String
        let title: String
        let occurredAt: String
        let activityPayload: ActivityPayload?
        /// Actor who performed the action (from domain_event); nil when unknown.
        let actorDisplayName: String?

        struct ActivityPayload: Decodable {
            let expenseId: String?
            let incomeId: String?
            let activityId: String?
            let contributionId: String?
            let amount: String?
            let currencyCode: String?
            let lifestyleContext: String?
            let description: String?
            let merchantName: String?
            let categoryCode: String?
            let subcategoryCode: String?
            let financialAccountId: String?
            let paymentMethodCode: String?
            let participantId: String?
            let status: String?
            let wellbeingRating: Double?
            let source: String?
            let planningItemId: String?
            let revenueId: String?
            let invoiceId: String?
            let invoiceNumber: String?
            let totalAmount: String?
            let issueId: String?
            let severity: String?
            let updateId: String?
            let approvalRequestId: String?

            enum CodingKeys: String, CodingKey {
                case expenseId, incomeId, activityId, contributionId, amount, currencyCode
                case lifestyleContext, description, merchantName, categoryCode, subcategoryCode
                case financialAccountId, paymentMethodCode, participantId, status
                case wellbeingRating, source, planningItemId
                case revenueId, invoiceId, invoiceNumber, totalAmount, issueId, severity
                case updateId, approvalRequestId
            }

            init(from decoder: Decoder) throws {
                let c = try decoder.container(keyedBy: CodingKeys.self)
                expenseId = try c.decodeIfPresent(String.self, forKey: .expenseId)
                incomeId = try c.decodeIfPresent(String.self, forKey: .incomeId)
                activityId = try c.decodeIfPresent(String.self, forKey: .activityId)
                contributionId = try c.decodeIfPresent(String.self, forKey: .contributionId)
                amount = Self.decodeFlexibleString(c, forKey: .amount)
                currencyCode = try c.decodeIfPresent(String.self, forKey: .currencyCode)
                lifestyleContext = try c.decodeIfPresent(String.self, forKey: .lifestyleContext)
                description = try c.decodeIfPresent(String.self, forKey: .description)
                merchantName = try c.decodeIfPresent(String.self, forKey: .merchantName)
                categoryCode = try c.decodeIfPresent(String.self, forKey: .categoryCode)
                subcategoryCode = try c.decodeIfPresent(String.self, forKey: .subcategoryCode)
                financialAccountId = try c.decodeIfPresent(String.self, forKey: .financialAccountId)
                paymentMethodCode = try c.decodeIfPresent(String.self, forKey: .paymentMethodCode)
                participantId = try c.decodeIfPresent(String.self, forKey: .participantId)
                status = try c.decodeIfPresent(String.self, forKey: .status)
                wellbeingRating = try c.decodeIfPresent(Double.self, forKey: .wellbeingRating)
                source = try c.decodeIfPresent(String.self, forKey: .source)
                planningItemId = try c.decodeIfPresent(String.self, forKey: .planningItemId)
                revenueId = try c.decodeIfPresent(String.self, forKey: .revenueId)
                invoiceId = try c.decodeIfPresent(String.self, forKey: .invoiceId)
                invoiceNumber = try c.decodeIfPresent(String.self, forKey: .invoiceNumber)
                totalAmount = Self.decodeFlexibleString(c, forKey: .totalAmount)
                issueId = try c.decodeIfPresent(String.self, forKey: .issueId)
                severity = try c.decodeIfPresent(String.self, forKey: .severity)
                updateId = try c.decodeIfPresent(String.self, forKey: .updateId)
                approvalRequestId = try c.decodeIfPresent(String.self, forKey: .approvalRequestId)
            }

            /// Memberwise init for tests and local construction.
            init(
                expenseId: String? = nil,
                incomeId: String? = nil,
                activityId: String? = nil,
                contributionId: String? = nil,
                amount: String? = nil,
                currencyCode: String? = nil,
                lifestyleContext: String? = nil,
                description: String? = nil,
                merchantName: String? = nil,
                categoryCode: String? = nil,
                subcategoryCode: String? = nil,
                financialAccountId: String? = nil,
                paymentMethodCode: String? = nil,
                participantId: String? = nil,
                status: String? = nil,
                wellbeingRating: Double? = nil,
                source: String? = nil,
                planningItemId: String? = nil,
                revenueId: String? = nil,
                invoiceId: String? = nil,
                invoiceNumber: String? = nil,
                totalAmount: String? = nil,
                issueId: String? = nil,
                severity: String? = nil,
                updateId: String? = nil,
                approvalRequestId: String? = nil
            ) {
                self.expenseId = expenseId
                self.incomeId = incomeId
                self.activityId = activityId
                self.contributionId = contributionId
                self.amount = amount
                self.currencyCode = currencyCode
                self.lifestyleContext = lifestyleContext
                self.description = description
                self.merchantName = merchantName
                self.categoryCode = categoryCode
                self.subcategoryCode = subcategoryCode
                self.financialAccountId = financialAccountId
                self.paymentMethodCode = paymentMethodCode
                self.participantId = participantId
                self.status = status
                self.wellbeingRating = wellbeingRating
                self.source = source
                self.planningItemId = planningItemId
                self.revenueId = revenueId
                self.invoiceId = invoiceId
                self.invoiceNumber = invoiceNumber
                self.totalAmount = totalAmount
                self.issueId = issueId
                self.severity = severity
                self.updateId = updateId
                self.approvalRequestId = approvalRequestId
            }

            private static func decodeFlexibleString(
                _ c: KeyedDecodingContainer<CodingKeys>,
                forKey key: CodingKeys
            ) -> String? {
                if let s = try? c.decodeIfPresent(String.self, forKey: key) { return s }
                if let d = try? c.decodeIfPresent(Double.self, forKey: key) {
                    return String(d)
                }
                if let i = try? c.decodeIfPresent(Int.self, forKey: key) {
                    return String(i)
                }
                return nil
            }
        }
    }

    func createMoment(body: CreateMomentRequest, idempotencyKey: String) async throws -> CreateMomentAPIResponse {
        try await queueIfOffline(
            method: "POST",
            path: "v1/moments",
            body: body,
            idempotencyKey: idempotencyKey,
            momentId: "",
            placeholder: CreateMomentAPIResponse(
                result: CreateMomentResult(
                    momentId: OfflineOutbox.localId,
                    title: body.title,
                    domainCode: body.domainCode,
                    status: body.status ?? "ACTIVE",
                    version: 0,
                    momentTypeCode: body.momentTypeCode,
                    setupId: nil
                ),
                projectionHints: []
            )
        ) {
            try await self.authorizedPostWithHints(path: "v1/moments", body: body, idempotencyKey: idempotencyKey)
        }
    }

    func getGroupSetupPrefill(momentId: String) async throws -> GroupSetupPrefill {
        try await authorizedGet(path: "v1/group/moments/\(momentId)/setup")
    }

    /// Duplicate a Group moment (setup + checklist; optionally expenses/contributions/memories).
    func linkBusinessMomentCompany(momentId: String, companyId: String, idempotencyKey: String = UUID().uuidString) async throws {
        struct Body: Encodable { let companyId: String }
        struct Ack: Decodable { let momentId: String? }
        let _: Ack = try await authorizedPost(
            path: "v1/business/moments/\(momentId)/company",
            body: Body(companyId: companyId),
            idempotencyKey: idempotencyKey
        )
    }

    func duplicateBusinessMoment(momentId: String, idempotencyKey: String = UUID().uuidString) async throws -> CreateMomentResult {
        struct Body: Encodable {}
        return try await authorizedPost(
            path: "v1/business/moments/\(momentId)/duplicate",
            body: Body(),
            idempotencyKey: idempotencyKey
        )
    }

    func duplicateGroupMoment(
        momentId: String,
        includeData: Bool = false,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateMomentResult {
        struct Body: Encodable { let includeData: Bool }
        return try await authorizedPost(
            path: "v1/group/moments/\(momentId)/duplicate",
            body: Body(includeData: includeData),
            idempotencyKey: idempotencyKey
        )
    }

    func getDomainSetupPrefill(momentId: String) async throws -> DomainSetupPrefill {
        try await authorizedGet(path: "v1/moments/\(momentId)/setup")
    }

    func activateMoment(momentId: String, idempotencyKey: String = UUID().uuidString) async throws -> CreateMomentResult {
        struct EmptyBody: Encodable {}
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/activate",
            body: EmptyBody(),
            idempotencyKey: idempotencyKey
        )
    }

    func discardMomentDraft(momentId: String, idempotencyKey: String = UUID().uuidString) async throws -> DiscardMomentDraftResult {
        struct EmptyBody: Encodable {}
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/discard-draft",
            body: EmptyBody(),
            idempotencyKey: idempotencyKey
        )
    }

    struct MomentDetailPayload: Decodable {
        let momentId: String
        let domainCode: String
        let title: String
        let status: String
        let version: Int
    }

    struct MomentLifecycleResult: Decodable {
        let momentId: String
        let domainCode: String
        let title: String
        let status: String
        let version: Int
        let archivedSkuCount: Int?
    }

    func getMomentDetail(momentId: String) async throws -> MomentDetailPayload {
        try await authorizedGet(path: "v1/moments/\(momentId)")
    }

    func updateMoment(
        momentId: String,
        title: String? = nil,
        expectedVersion: Int,
        startAt: String? = nil,
        endAt: String? = nil,
        customTypeLabel: String? = nil,
        groupSetup: CreateMomentRequest.GroupSetupBlock? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> MomentLifecycleResult {
        struct Body: Encodable {
            let title: String?
            let expectedVersion: Int
            let startAt: String?
            let endAt: String?
            let customTypeLabel: String?
            let groupSetup: CreateMomentRequest.GroupSetupBlock?
        }
        let body = Body(
            title: title,
            expectedVersion: expectedVersion,
            startAt: startAt,
            endAt: endAt,
            customTypeLabel: customTypeLabel,
            groupSetup: groupSetup
        )
        return try await queueIfOffline(
            method: "PATCH",
            path: "v1/moments/\(momentId)",
            body: body,
            idempotencyKey: idempotencyKey,
            momentId: momentId,
            placeholder: MomentLifecycleResult(
                momentId: momentId,
                domainCode: "",
                title: title ?? "",
                status: "ACTIVE",
                version: expectedVersion,
                archivedSkuCount: nil
            )
        ) {
            try await self.authorizedPatch(
                path: "v1/moments/\(momentId)",
                body: body,
                idempotencyKey: idempotencyKey
            )
        }
    }

    func archiveMoment(
        momentId: String,
        expectedVersion: Int,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> MomentLifecycleResult {
        struct Body: Encodable { let expectedVersion: Int }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/archive",
            body: Body(expectedVersion: expectedVersion),
            idempotencyKey: idempotencyKey
        )
    }

    func completeMoment(
        momentId: String,
        expectedVersion: Int,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> MomentLifecycleResult {
        struct Body: Encodable { let expectedVersion: Int }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/complete",
            body: Body(expectedVersion: expectedVersion),
            idempotencyKey: idempotencyKey
        )
    }

    func getMomentStoryStatus(momentId: String) async throws -> MomentStoryStatus {
        try await authorizedGet(path: "v1/moments/\(momentId)/story-status")
    }

    func getMomentStory(momentId: String) async throws -> MomentStoryPayload {
        try await authorizedGet(path: "v1/moments/\(momentId)/story")
    }

    /// Queue / regenerate Moment Story (additive new version; never deletes READY rows). Android parity.
    @discardableResult
    func createMomentStory(
        momentId: String,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> MomentStoryCreateResult {
        struct Body: Encodable {}
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/stories",
            body: Body(),
            idempotencyKey: idempotencyKey
        )
    }

    struct MomentStoryCreateResult: Decodable {
        let storyId: String?
        let storyVersion: Int?
    }

    // MARK: - Business Story v3 (Trading / Distribution)

    func getTradingStoryOptions(momentId: String) async throws -> TradingStoryOptionsPayload {
        try await authorizedGet(path: "v1/business/moments/\(momentId)/story/options")
    }

    func startTradingStoryPreview(
        momentId: String,
        startDate: String,
        endDate: String,
        detail: String = "SUMMARY",
        includeGst: Bool = false,
        mode: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> TradingStoryPreviewStartPayload {
        struct Body: Encodable {
            let startDate: String
            let endDate: String
            let detail: String
            let includeGst: Bool
            let mode: String?
            enum CodingKeys: String, CodingKey { case startDate, endDate, detail, includeGst, mode }
            func encode(to encoder: Encoder) throws {
                var c = encoder.container(keyedBy: CodingKeys.self)
                try c.encode(startDate, forKey: .startDate)
                try c.encode(endDate, forKey: .endDate)
                try c.encode(detail, forKey: .detail)
                try c.encode(includeGst, forKey: .includeGst)
                try c.encodeIfPresent(mode, forKey: .mode)
            }
        }
        return try await authorizedPost(
            path: "v1/business/moments/\(momentId)/stories/preview",
            body: Body(startDate: startDate, endDate: endDate, detail: detail, includeGst: includeGst, mode: mode),
            idempotencyKey: idempotencyKey
        )
    }

    func getTradingStoryJob(jobId: String) async throws -> TradingStoryJobPayload {
        try await authorizedGet(path: "v1/business/story-jobs/\(jobId)")
    }

    func getTradingStoryPreview(previewId: String) async throws -> TradingStoryPreviewPayload {
        try await authorizedGet(path: "v1/business/story-previews/\(previewId)")
    }

    func saveTradingStoryPreview(
        previewId: String,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> TradingStorySaveResultPayload {
        struct Body: Encodable {}
        return try await authorizedPost(
            path: "v1/business/story-previews/\(previewId)/save",
            body: Body(),
            idempotencyKey: idempotencyKey
        )
    }

    func getMomentStorySharePack(momentId: String) async throws -> MomentStorySharePack {
        try await authorizedGet(path: "v1/moments/\(momentId)/story/share-pack")
    }

    func getMomentStoryPdf(momentId: String) async throws -> Data {
        try await authorizedGetData(path: "v1/moments/\(momentId)/story/booklet.pdf", accept: "application/pdf")
    }

    func getStoryArtifact(storyId: String, artifactType: String) async throws -> MomentStoryArtifact {
        try await authorizedGet(path: "v1/stories/\(storyId)/artifacts/\(artifactType)")
    }

    struct MomentStoryStatus: Decodable {
        let status: String
        let storyId: String?
        let storyVersion: Int?
        let familyProfile: String?
        let errorMessage: String?
    }

    struct MomentStoryPayload: Decodable {
        let storyId: String
        let storyVersion: Int
        let status: String
        let familyProfile: String
        let chapters: [String]?
        let snapshot: MomentStorySnapshot?
    }

    struct MomentStorySnapshot: Decodable {
        let identity: MomentStoryIdentity?
        let metrics: [String: MomentStoryMetricValue]?
        let narrative: MomentStoryNarrative?
        let display: MomentStoryDisplay?
        let chapters: [String]?
        let timeline: [MomentStoryTimelineItem]?
        let decisions: [MomentStoryDecision]?
        let money: MomentStoryMoney?
        let memories: [MomentStoryMemory]?
        let photos: [MomentStoryPhoto]?
        let places: [MomentStoryPlace]?
        let people: [MomentStoryPerson]?
        let highlights: [MomentStoryHighlight]?
    }

    struct MomentStoryHighlight: Decodable, Identifiable {
        var id: String { key ?? title ?? detail ?? "highlight" }
        let key: String?
        let title: String?
        let detail: String?

        enum CodingKeys: String, CodingKey {
            case key = "id"
            case title
            case detail
        }
    }

    struct MomentStoryIdentity: Decodable {
        let momentId: String?
        let title: String?
        let familyProfile: String?
        let startAt: String?
        let endAt: String?
        let currencyCode: String?
    }

    struct MomentStoryNarrative: Decodable {
        let opening: String?
        let insights: [String]?
    }

    struct MomentStoryMetricKey: Decodable {
        let key: String?
        let label: String?
    }

    struct MomentStoryDisplay: Decodable {
        let displayLabel: String?
        let coverEyebrow: String?
        let closeLine: String?
        let metricKeys: [MomentStoryMetricKey]?
    }

    struct MomentStoryTimelineItem: Decodable, Identifiable {
        var id: String { "\(at ?? "")|\(label ?? "")|\(detail ?? "")" }
        let at: String?
        let label: String?
        let detail: String?
    }

    struct MomentStoryDecision: Decodable, Identifiable {
        var id: String { "\(title ?? "")|\(status ?? "")" }
        let title: String?
        let status: String?
    }

    struct MomentStoryPlace: Decodable, Identifiable {
        var id: String { "\(label ?? "")|\(startAt ?? "")" }
        let label: String?
        let startAt: String?
        let endAt: String?
    }

    struct MomentStoryPerson: Decodable, Identifiable {
        var id: String { userId ?? displayName ?? UUID().uuidString }
        let userId: String?
        let displayName: String?
        let roleCode: String?
    }

    struct MomentStoryPhoto: Decodable, Identifiable {
        var id: String { url ?? "\(at ?? "")|\(title ?? "")" }
        let url: String?
        let at: String?
        let title: String?
    }

    struct MomentStoryMoneyCategory: Decodable, Identifiable {
        var id: String { "\(name ?? "")|\(amount ?? 0)" }
        let name: String?
        let amount: Double?
    }

    struct MomentStoryMoneyPayer: Decodable, Identifiable {
        var id: String { "\(name ?? "")|\(amount ?? 0)|\(payments ?? 0)" }
        let name: String?
        let amount: Double?
        let payments: Int?
    }

    struct MomentStoryMoneyExpense: Decodable, Identifiable {
        var id: String { "\(at ?? "")|\(description ?? "")|\(amount ?? 0)|\(payer ?? "")" }
        let description: String?
        let category: String?
        let payer: String?
        let amount: Double?
        let at: String?
    }

    struct MomentStoryMoney: Decodable {
        let contributed: Double?
        let spent: Double?
        let remaining: Double?
        let unsettled: Double?
        let target: Double?
        let categories: [MomentStoryMoneyCategory]?
        let payers: [MomentStoryMoneyPayer]?
        let contributors: [MomentStoryMoneyCategory]?
        let expenses: [MomentStoryMoneyExpense]?
    }

    struct MomentStoryMemory: Decodable, Identifiable {
        var id: String { "\(at ?? "")|\(text ?? "")" }
        let text: String?
        let mediaUrl: String?
        let at: String?
    }

    enum MomentStoryMetricValue: Decodable {
        case string(String)
        case number(Double)
        case int(Int)

        init(from decoder: Decoder) throws {
            let c = try decoder.singleValueContainer()
            if let i = try? c.decode(Int.self) { self = .int(i); return }
            if let d = try? c.decode(Double.self) { self = .number(d); return }
            self = .string((try? c.decode(String.self)) ?? "")
        }

        var label: String {
            switch self {
            case .string(let s): return s
            case .number(let d): return String(format: "%g", d)
            case .int(let i): return String(i)
            }
        }

        var numericValue: Double? {
            switch self {
            case .int(let i): return Double(i)
            case .number(let d): return d
            case .string(let s):
                let cleaned = s.replacingOccurrences(of: "[^0-9.]", with: "", options: .regularExpression)
                return Double(cleaned)
            }
        }
    }

    struct MomentStorySharePack: Decodable {
        let coverSvg: String?
        let blurb: String?
        let webUrl: String?
        let webPath: String?
        let appDeepLink: String?
        let storyId: String?
        let title: String?
    }

    struct MomentStoryArtifact: Decodable {
        let artifactId: String?
        let contentType: String?
        let body: String?
    }

    func cancelMoment(
        momentId: String,
        expectedVersion: Int,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> MomentLifecycleResult {
        struct Body: Encodable { let expectedVersion: Int }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/cancel",
            body: Body(expectedVersion: expectedVersion),
            idempotencyKey: idempotencyKey
        )
    }

    func deleteMoment(
        momentId: String,
        expectedVersion: Int,
        archiveMomentSkus: Bool = false,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> MomentLifecycleResult {
        struct Body: Encodable {
            let expectedVersion: Int
            let archiveMomentSkus: Bool?
        }
        let body = Body(
            expectedVersion: expectedVersion,
            archiveMomentSkus: archiveMomentSkus ? true : nil
        )
        return try await queueIfOffline(
            method: "POST",
            path: "v1/moments/\(momentId)/delete",
            body: body,
            idempotencyKey: idempotencyKey,
            momentId: momentId,
            placeholder: MomentLifecycleResult(
                momentId: momentId,
                domainCode: "",
                title: "",
                status: "DELETED",
                version: expectedVersion,
                archivedSkuCount: nil
            )
        ) {
            try await self.authorizedPost(
                path: "v1/moments/\(momentId)/delete",
                body: body,
                idempotencyKey: idempotencyKey
            )
        }
    }

    struct LeaveResult: Decodable {
        let momentId: String?
        let companyId: String?
        let status: String?
        let transferredToUserId: String?
    }

    func leaveGroupMoment(
        momentId: String,
        transferUserId: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> LeaveResult {
        struct Body: Encodable { let transferUserId: String? }
        return try await authorizedPost(
            path: "v1/group/moments/\(momentId)/leave",
            body: Body(transferUserId: transferUserId),
            idempotencyKey: idempotencyKey
        )
    }

    func leaveCompany(
        companyId: String,
        transferUserId: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> LeaveResult {
        struct Body: Encodable { let transferUserId: String? }
        return try await authorizedPost(
            path: "v1/companies/\(companyId)/leave",
            body: Body(transferUserId: transferUserId),
            idempotencyKey: idempotencyKey
        )
    }

    struct TransferCompanyOwnershipResult: Decodable {
        let companyId: String?
        let ownerUserId: String?
        let previousOwnerUserId: String?
    }

    func transferCompanyOwnership(
        companyId: String,
        transferUserId: String,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> TransferCompanyOwnershipResult {
        struct Body: Encodable { let transferUserId: String }
        return try await authorizedPost(
            path: "v1/companies/\(companyId)/transfer-ownership",
            body: Body(transferUserId: transferUserId),
            idempotencyKey: idempotencyKey
        )
    }

    struct UpdateParticipantRoleResult: Decodable {
        let momentId: String?
        let participantId: String?
        let roleCode: String?
    }

    struct RemoveParticipantResult: Decodable {
        let momentId: String?
        let participantId: String?
        let status: String?
    }

    func updateGroupParticipantRole(
        momentId: String,
        participantId: String,
        roleCode: String,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> UpdateParticipantRoleResult {
        struct Body: Encodable { let roleCode: String }
        return try await authorizedPatch(
            path: "v1/group/moments/\(momentId)/participants/\(participantId)",
            body: Body(roleCode: roleCode),
            idempotencyKey: idempotencyKey
        )
    }

    func removeGroupParticipant(
        momentId: String,
        participantId: String,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> RemoveParticipantResult {
        struct EmptyBody: Encodable {}
        return try await authorizedPost(
            path: "v1/group/moments/\(momentId)/participants/\(participantId)/remove",
            body: EmptyBody(),
            idempotencyKey: idempotencyKey
        )
    }

    func mintGroupInvite(
        title: String,
        momentTypeCode: String,
        momentId: String? = nil,
        idempotencyKey: String
    ) async throws -> GroupInvite {
        struct Body: Encodable {
            let title: String
            let momentTypeCode: String
            let momentId: String?
        }
        return try await authorizedPost(
            path: "v1/group/invites",
            body: Body(title: title, momentTypeCode: momentTypeCode, momentId: momentId),
            idempotencyKey: idempotencyKey
        )
    }

    func getGroupInvite(code: String) async throws -> GroupInvite {
        try await authorizedGet(path: "v1/group/invites/\(code)")
    }

    func redeemGroupInvite(code: String, idempotencyKey: String) async throws -> RedeemGroupInviteResult {
        struct EmptyBody: Codable {}
        return try await queueIfOffline(
            method: "POST",
            path: "v1/group/invites/\(code)/redeem",
            body: EmptyBody(),
            idempotencyKey: idempotencyKey,
            momentId: "",
            placeholder: RedeemGroupInviteResult(
                inviteCode: code,
                status: "QUEUED",
                momentId: OfflineOutbox.localId,
                participantId: nil,
                alreadyMember: nil
            )
        ) {
            try await self.authorizedPost(
                path: "v1/group/invites/\(code)/redeem",
                body: EmptyBody(),
                idempotencyKey: idempotencyKey
            )
        }
    }

    func mintCompanyInvite(
        companyId: String,
        membershipType: String = "MEMBER",
        operatingRole: String? = nil,
        title: String? = nil,
        idempotencyKey: String
    ) async throws -> CompanyInvite {
        struct Body: Encodable {
            let companyId: String
            let membershipType: String
            let operatingRole: String?
            let title: String?
            func encode(to encoder: Encoder) throws {
                var c = encoder.container(keyedBy: CodingKeys.self)
                try c.encode(companyId, forKey: .companyId)
                try c.encode(membershipType, forKey: .membershipType)
                try c.encodeIfPresent(operatingRole, forKey: .operatingRole)
                try c.encodeIfPresent(title, forKey: .title)
            }
            private enum CodingKeys: String, CodingKey { case companyId, membershipType, operatingRole, title }
        }
        let trimmedTitle = title?.trimmingCharacters(in: .whitespacesAndNewlines)
        return try await authorizedPost(
            path: "v1/company/invites",
            body: Body(
                companyId: companyId,
                membershipType: membershipType,
                operatingRole: operatingRole,
                title: (trimmedTitle?.isEmpty == false) ? trimmedTitle : nil
            ),
            idempotencyKey: idempotencyKey
        )
    }

    func getCompanyInvite(code: String) async throws -> CompanyInvite {
        try await authorizedGet(path: "v1/company/invites/\(code)")
    }

    func redeemCompanyInvite(code: String, idempotencyKey: String) async throws -> RedeemCompanyInviteResult {
        struct EmptyBody: Codable {}
        return try await queueIfOffline(
            method: "POST",
            path: "v1/company/invites/\(code)/redeem",
            body: EmptyBody(),
            idempotencyKey: idempotencyKey,
            momentId: "",
            placeholder: RedeemCompanyInviteResult(
                inviteId: nil,
                inviteCode: code,
                status: "QUEUED",
                companyId: OfflineOutbox.localId,
                membershipId: nil,
                membershipType: nil,
                alreadyMember: nil
            )
        ) {
            try await self.authorizedPost(
                path: "v1/company/invites/\(code)/redeem",
                body: EmptyBody(),
                idempotencyKey: idempotencyKey
            )
        }
    }

    func createPersonalMoment(
        systemCode: String,
        momentTypeCode: String,
        title: String,
        preferences: [String: String]? = nil
    ) async throws -> CreateMomentResult {
        let mapped: [String: JSONEncodableValue]? = preferences.map { dict in
            dict.mapValues { JSONEncodableValue($0) }
        }
        let response = try await createMoment(
            body: CreateMomentRequest(
                domainCode: "PERSONAL",
                momentTypeCode: momentTypeCode,
                title: title,
                description: nil,
                startAt: nil,
                endAt: nil,
                timezone: "UTC",
                companyId: nil,
                participants: nil,
                personalSetup: .init(systemCode: systemCode, preferences: mapped),
                businessSetup: nil
            ),
            idempotencyKey: UUID().uuidString
        )
        return response.result
    }

    func createExpense(
        momentId: String,
        amount: String,
        currencyCode: String,
        description: String? = nil,
        merchantName: String? = nil,
        categoryCode: String? = nil,
        subcategoryCode: String? = nil,
        financialAccountId: String? = nil,
        paymentMethodCode: String? = nil,
        effectiveAt: String? = nil,
        recurringScheduleId: String? = nil,
        sharedExperienceCode: String? = nil,
        sharedExperienceLabel: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateExpenseResult {
        struct Body: Encodable {
            let amount: String
            let currencyCode: String
            let description: String?
            let merchantName: String?
            let categoryCode: String?
            let subcategoryCode: String?
            let financialAccountId: String?
            let paymentMethodCode: String?
            let effectiveAt: String?
            let recurringScheduleId: String?
            let sharedExperienceCode: String?
            let sharedExperienceLabel: String?
        }
        return try await authorizedPostOrQueue(
            path: "v1/moments/\(momentId)/expenses",
            body: Body(
                amount: amount,
                currencyCode: currencyCode,
                description: description,
                merchantName: merchantName,
                categoryCode: categoryCode,
                subcategoryCode: subcategoryCode,
                financialAccountId: financialAccountId,
                paymentMethodCode: paymentMethodCode,
                effectiveAt: effectiveAt,
                recurringScheduleId: recurringScheduleId,
                sharedExperienceCode: sharedExperienceCode,
                sharedExperienceLabel: sharedExperienceLabel
            ),
            idempotencyKey: idempotencyKey,
            momentId: momentId,
            placeholder: CreateExpenseResult(
                expenseId: OfflineOutbox.localId,
                momentId: momentId,
                amount: amount,
                currencyCode: currencyCode,
                status: "QUEUED",
                version: 0
            )
        )
    }

    struct CreateMovementResult: Decodable {
        let movementId: String
        let momentId: String
        let amount: String
        let movementType: String
    }

    func createMovement(
        momentId: String,
        movementType: String,
        amount: String,
        currencyCode: String,
        accountId: String? = nil,
        goalId: String? = nil,
        description: String? = nil,
        effectiveAt: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateMovementResult {
        struct Body: Encodable {
            let movementType: String
            let amount: String
            let currencyCode: String
            let accountId: String?
            let goalId: String?
            let description: String?
            let effectiveAt: String?
        }
        return try await authorizedPostOrQueue(
            path: "v1/moments/\(momentId)/movements",
            body: Body(
                movementType: movementType,
                amount: amount,
                currencyCode: currencyCode,
                accountId: accountId,
                goalId: goalId,
                description: description,
                effectiveAt: effectiveAt
            ),
            idempotencyKey: idempotencyKey,
            momentId: momentId,
            placeholder: CreateMovementResult(
                movementId: OfflineOutbox.localId,
                momentId: momentId,
                amount: amount,
                movementType: movementType
            )
        )
    }

    struct RecordObservationResult: Decodable {
        let observationId: String
        let momentId: String
        let observationType: String
    }

    func recordObservation(
        momentId: String,
        observationType: String,
        numericValue: Double? = nil,
        textValue: String? = nil,
        note: String? = nil,
        observedAt: String? = nil,
        activityTypeCode: String? = nil,
        durationMinutes: Int? = nil,
        energyBeforePct: Double? = nil,
        energyAfterPct: Double? = nil,
        feelingStateCode: String? = nil,
        moodDrivers: [String]? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> RecordObservationResult {
        struct Body: Encodable {
            let observationType: String
            let numericValue: Double?
            let textValue: String?
            let note: String?
            let observedAt: String?
            let activityTypeCode: String?
            let durationMinutes: Int?
            let energyBeforePct: Double?
            let energyAfterPct: Double?
            let feelingStateCode: String?
            let moodDrivers: [String]?
        }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/observations",
            body: Body(
                observationType: observationType,
                numericValue: numericValue,
                textValue: textValue,
                note: note,
                observedAt: observedAt,
                activityTypeCode: activityTypeCode,
                durationMinutes: durationMinutes,
                energyBeforePct: energyBeforePct,
                energyAfterPct: energyAfterPct,
                feelingStateCode: feelingStateCode,
                moodDrivers: moodDrivers
            ),
            idempotencyKey: idempotencyKey
        )
    }

    struct AttentionCaptureResult: Decodable {
        let attentionCaptureId: String
        let momentId: String
    }

    func recordAttentionCapture(
        momentId: String,
        categoryCode: String,
        intensityCode: String,
        timeBlockCode: String,
        energyRemaining: Int? = nil,
        note: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> AttentionCaptureResult {
        struct Body: Encodable {
            let categoryCode: String
            let intensityCode: String
            let timeBlockCode: String
            let energyRemaining: Int?
            let note: String?
        }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/attention-captures",
            body: Body(
                categoryCode: categoryCode,
                intensityCode: intensityCode,
                timeBlockCode: timeBlockCode,
                energyRemaining: energyRemaining,
                note: note
            ),
            idempotencyKey: idempotencyKey
        )
    }

    struct LifeOpsAdjustResult: Decodable {
        let adjustmentId: String
        let momentId: String
    }

    struct PriorityWeightBody: Encodable {
        let priorityCode: String
        let weightPct: Double
    }

    func recordLifeOpsAdjust(
        momentId: String,
        rhythmActionCode: String? = nil,
        signalDirectionCode: String? = nil,
        reason: String? = nil,
        priorityWeights: [PriorityWeightBody]? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> LifeOpsAdjustResult {
        struct Body: Encodable {
            let rhythmActionCode: String?
            let signalDirectionCode: String?
            let reason: String?
            let priorityWeights: [PriorityWeightBody]?
        }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/life-ops-adjustments",
            body: Body(
                rhythmActionCode: rhythmActionCode,
                signalDirectionCode: signalDirectionCode,
                reason: reason,
                priorityWeights: priorityWeights
            ),
            idempotencyKey: idempotencyKey
        )
    }

    struct RuntimeSummary: Decodable {
        let momentId: String
        let entriesTodayCount: Int
        let lastEntryAt: String?
    }

    func getPersonalRuntimeSummary(momentId: String) async throws -> RuntimeSummary {
        try await authorizedGet(path: "v1/personal/moments/\(momentId)/runtime-summary")
    }

    struct CreateFutureItemResult: Decodable {
        let itemId: String
        let kind: String
        let title: String
    }

    func createFutureItem(
        momentId: String,
        kind: String,
        title: String,
        description: String? = nil,
        targetDate: String? = nil,
        progressValue: Double? = nil,
        unitCode: String? = nil,
        opportunityType: String? = nil,
        pivotReason: String? = nil,
        providerName: String? = nil,
        progressType: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateFutureItemResult {
        struct Body: Encodable {
            let kind: String
            let title: String
            let description: String?
            let targetDate: String?
            let progressValue: Double?
            let unitCode: String?
            let opportunityType: String?
            let pivotReason: String?
            let providerName: String?
            let progressType: String?
        }
        return try await authorizedPostOrQueue(
            path: "v1/moments/\(momentId)/future-items",
            body: Body(
                kind: kind,
                title: title,
                description: description,
                targetDate: targetDate,
                progressValue: progressValue,
                unitCode: unitCode,
                opportunityType: opportunityType,
                pivotReason: pivotReason,
                providerName: providerName,
                progressType: progressType
            ),
            idempotencyKey: idempotencyKey,
            momentId: momentId,
            placeholder: CreateFutureItemResult(itemId: OfflineOutbox.localId, kind: kind, title: title)
        )
    }

    struct FutureAxisSnapshot: Decodable {
        let momentId: String
        let visionScore: Double?
        let growthScore: Double?
        let momentumScore: Double?
        let disciplineScore: Double?
        let source: String?
    }

    func getFutureAxisSnapshot(momentId: String) async throws -> FutureAxisSnapshot {
        try await authorizedGet(path: "v1/personal/moments/\(momentId)/future-axis-snapshot")
    }

    struct LifestyleVitalitySnapshot: Decodable {
        let momentId: String
        let joyScore: Double?
        let fulfillmentScore: Double?
        let vitalityScore: Double?
        let explorationScore: Double?
        let source: String?
    }

    func getLifestyleVitalitySnapshot(momentId: String) async throws -> LifestyleVitalitySnapshot {
        try await authorizedGet(path: "v1/personal/moments/\(momentId)/lifestyle-vitality-snapshot")
    }

    struct RelationshipsBondSnapshot: Decodable {
        let momentId: String
        let trustScore: Double?
        let careScore: Double?
        let supportScore: Double?
        let presenceScore: Double?
        let bondIndex: Double?
        let source: String?
    }

    func getRelationshipsBondSnapshot(momentId: String) async throws -> RelationshipsBondSnapshot {
        try await authorizedGet(path: "v1/personal/moments/\(momentId)/relationships-bond-snapshot")
    }

    struct CreateSettlementResult: Decodable {
        let settlementId: String
        let momentId: String
        let amount: String
        let currencyCode: String
        let status: String
    }

    func createSettlement(
        momentId: String,
        payerParticipantId: String,
        payeeParticipantId: String,
        amount: String,
        currencyCode: String,
        obligationIds: [String]? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateSettlementResult {
        struct Body: Encodable {
            let payerParticipantId: String
            let payeeParticipantId: String
            let amount: String
            let currencyCode: String
            let obligationIds: [String]?
        }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/settlements",
            body: Body(
                payerParticipantId: payerParticipantId,
                payeeParticipantId: payeeParticipantId,
                amount: amount,
                currencyCode: currencyCode,
                obligationIds: obligationIds
            ),
            idempotencyKey: idempotencyKey
        )
    }

    struct CreateLifestyleActivityResult: Decodable {
        let activityId: String
        let lifestyleContext: String
        let title: String
    }

    func createLifestyleActivity(
        momentId: String,
        lifestyleContext: String,
        title: String,
        description: String? = nil,
        wellbeingRating: Double? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateLifestyleActivityResult {
        struct Body: Encodable {
            let lifestyleContext: String
            let title: String
            let description: String?
            let wellbeingRating: Double?
        }
        return try await authorizedPostOrQueue(
            path: "v1/moments/\(momentId)/lifestyle-activities",
            body: Body(
                lifestyleContext: lifestyleContext,
                title: title,
                description: description,
                wellbeingRating: wellbeingRating
            ),
            idempotencyKey: idempotencyKey,
            momentId: momentId,
            placeholder: CreateLifestyleActivityResult(
                activityId: OfflineOutbox.localId,
                lifestyleContext: lifestyleContext,
                title: title
            )
        )
    }

    func updateLifestyleActivity(
        momentId: String,
        activityId: String,
        title: String? = nil,
        description: String? = nil,
        wellbeingRating: Double? = nil
    ) async throws -> CreateLifestyleActivityResult {
        struct Body: Encodable {
            let title: String?
            let description: String?
            let wellbeingRating: Double?
        }
        let body = Body(title: title, description: description, wellbeingRating: wellbeingRating)
        let key = UUID().uuidString
        return try await queueIfOffline(
            method: "PATCH",
            path: "v1/moments/\(momentId)/lifestyle-activities/\(activityId)",
            body: body,
            idempotencyKey: key,
            momentId: momentId,
            placeholder: CreateLifestyleActivityResult(
                activityId: activityId,
                lifestyleContext: "",
                title: title ?? ""
            )
        ) {
            try await self.authorizedPatch(
                path: "v1/moments/\(momentId)/lifestyle-activities/\(activityId)",
                body: body
            )
        }
    }

    struct VoidLifestyleActivityResult: Decodable {
        let activityId: String
        let lifestyleContext: String
        let title: String
        let status: String
    }

    func voidLifestyleActivity(momentId: String, activityId: String) async throws -> VoidLifestyleActivityResult {
        try await queueIfOffline(
            method: "DELETE",
            path: "v1/moments/\(momentId)/lifestyle-activities/\(activityId)",
            idempotencyKey: UUID().uuidString,
            momentId: momentId,
            placeholder: VoidLifestyleActivityResult(
                activityId: activityId,
                lifestyleContext: "",
                title: "",
                status: "QUEUED"
            )
        ) {
            try await self.authorizedDelete(path: "v1/moments/\(momentId)/lifestyle-activities/\(activityId)")
        }
    }

    struct VoidRelationshipActivityResult: Decodable {
        let activityId: String
        let title: String
        let status: String
    }

    func voidRelationshipActivity(momentId: String, activityId: String) async throws -> VoidRelationshipActivityResult {
        try await queueIfOffline(
            method: "DELETE",
            path: "v1/moments/\(momentId)/relationship-activities/\(activityId)",
            idempotencyKey: UUID().uuidString,
            momentId: momentId,
            placeholder: VoidRelationshipActivityResult(activityId: activityId, title: "", status: "QUEUED")
        ) {
            try await self.authorizedDelete(path: "v1/moments/\(momentId)/relationship-activities/\(activityId)")
        }
    }

    struct UpdateExpenseResult: Decodable {
        let expenseId: String
        let momentId: String
        let amount: String
        let currencyCode: String
        let status: String
        let version: Int
    }

    struct ExpenseDimensionContribution: Decodable {
        let dimensionCode: String
        let status: String
        let targetMomentId: String?
        let linkedResourceType: String?
        let linkedResourceId: String?
    }

    struct ExpenseDetail: Decodable {
        let expenseId: String
        let momentId: String
        let amount: String
        let currencyCode: String
        let status: String
        let version: Int
        let description: String?
        let merchantName: String?
        let categoryCode: String?
        let subcategoryCode: String?
        let financialAccountId: String?
        let paymentMethodCode: String?
        let effectiveAt: String?
        let recurringScheduleId: String?
        let sharedExperienceCode: String?
        let sharedExperienceLabel: String?
        let attachmentIds: [String]?
        let contributions: [ExpenseDimensionContribution]?
    }

    func getExpense(momentId: String, expenseId: String) async throws -> ExpenseDetail {
        try await authorizedGet(path: "v1/moments/\(momentId)/expenses/\(expenseId)")
    }

    struct FinancialAccount: Decodable, Identifiable {
        var id: String { financialAccountId }
        let financialAccountId: String
        let accountType: String
        let accountName: String
        let currencyCode: String
        let institutionName: String?
        let status: String
    }

    func listFinancialAccounts() async throws -> [FinancialAccount] {
        try await authorizedGet(path: "v1/financial-accounts")
    }

    func createFinancialAccount(
        accountType: String,
        accountName: String,
        currencyCode: String,
        institutionName: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> FinancialAccount {
        struct Body: Encodable {
            let accountType: String
            let accountName: String
            let currencyCode: String
            let institutionName: String?
        }
        return try await authorizedPost(
            path: "v1/financial-accounts",
            body: Body(
                accountType: accountType,
                accountName: accountName,
                currencyCode: currencyCode.uppercased(),
                institutionName: institutionName.flatMap { $0.isEmpty ? nil : $0 }
            ),
            idempotencyKey: idempotencyKey
        )
    }

    func voidExpense(momentId: String, expenseId: String) async throws -> UpdateExpenseResult {
        try await queueIfOffline(
            method: "DELETE",
            path: "v1/moments/\(momentId)/expenses/\(expenseId)",
            idempotencyKey: UUID().uuidString,
            momentId: momentId,
            placeholder: UpdateExpenseResult(
                expenseId: expenseId,
                momentId: momentId,
                amount: "0",
                currencyCode: "INR",
                status: "QUEUED",
                version: 0
            )
        ) {
            try await self.authorizedDelete(path: "v1/moments/\(momentId)/expenses/\(expenseId)")
        }
    }

    struct PersonalIncomeResult: Decodable {
        let incomeId: String
        let momentId: String
        let amount: String
        let currencyCode: String
        let status: String
        let version: Int
    }

    func createPersonalIncome(
        momentId: String,
        amount: String,
        currencyCode: String,
        description: String? = nil,
        merchantName: String? = nil,
        categoryCode: String? = nil,
        financialAccountId: String? = nil,
        paymentMethodCode: String? = nil,
        effectiveAt: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> PersonalIncomeResult {
        struct Body: Encodable {
            let amount: String
            let currencyCode: String
            let description: String?
            let merchantName: String?
            let categoryCode: String?
            let financialAccountId: String?
            let paymentMethodCode: String?
            let effectiveAt: String?
        }
        return try await authorizedPostOrQueue(
            path: "v1/moments/\(momentId)/income",
            body: Body(
                amount: amount,
                currencyCode: currencyCode,
                description: description,
                merchantName: merchantName,
                categoryCode: categoryCode,
                financialAccountId: financialAccountId,
                paymentMethodCode: paymentMethodCode,
                effectiveAt: effectiveAt
            ),
            idempotencyKey: idempotencyKey,
            momentId: momentId,
            placeholder: PersonalIncomeResult(
                incomeId: OfflineOutbox.localId,
                momentId: momentId,
                amount: amount,
                currencyCode: currencyCode,
                status: "QUEUED",
                version: 0
            )
        )
    }

    func voidPersonalIncome(momentId: String, incomeId: String) async throws -> PersonalIncomeResult {
        try await queueIfOffline(
            method: "DELETE",
            path: "v1/moments/\(momentId)/income/\(incomeId)",
            idempotencyKey: UUID().uuidString,
            momentId: momentId,
            placeholder: PersonalIncomeResult(
                incomeId: incomeId,
                momentId: momentId,
                amount: "0",
                currencyCode: "INR",
                status: "QUEUED",
                version: 0
            )
        ) {
            try await self.authorizedDelete(path: "v1/moments/\(momentId)/income/\(incomeId)")
        }
    }

    struct ExpenseAttachment: Decodable {
        let uploadId: String
        let contentType: String?
        let status: String
        let downloadUrl: String?
        let createdAt: String?
    }

    struct MediaUploadIntentResult: Decodable {
        let uploadId: String
        let signedUrl: String
        let storageKey: String?
        let expiresAt: String
    }

    struct MediaUploadCompleteResult: Decodable {
        let uploadId: String
        let mediaId: String
        let status: String
    }

    struct MemoryAttachment: Decodable {
        let uploadId: String
        let contentType: String?
        let status: String
        let createdAt: String?
    }

    struct ContributionAttachment: Decodable, Identifiable {
        var id: String { uploadId }
        let uploadId: String
        let contentType: String?
        let status: String?
        let downloadUrl: String?
        let createdAt: String?
    }

    func uploadAndAttachExpenseMedia(
        momentId: String,
        expenseId: String,
        bytes: Data,
        contentType: String = "image/jpeg"
    ) async throws -> ExpenseAttachment {
        let path = "v1/moments/\(momentId)/expenses/\(expenseId)/attachments"
        let queued = ExpenseAttachment(
            uploadId: OfflineOutbox.localId,
            contentType: contentType,
            status: "QUEUED",
            downloadUrl: nil,
            createdAt: nil
        )
        if expenseId == OfflineOutbox.localId {
            storeQueuedPhoto(path: path, momentId: momentId, resourceId: expenseId, bytes: bytes, contentType: contentType)
            return queued
        }
        do {
            return try await uploadExpenseMediaOnline(
                momentId: momentId,
                expenseId: expenseId,
                bytes: bytes,
                contentType: contentType
            )
        } catch {
            if isTransportFailure(error) {
                storeQueuedPhoto(path: path, momentId: momentId, resourceId: expenseId, bytes: bytes, contentType: contentType)
                return queued
            }
            throw error
        }
    }

    private func uploadExpenseMediaOnline(
        momentId: String,
        expenseId: String,
        bytes: Data,
        contentType: String
    ) async throws -> ExpenseAttachment {
        struct IntentBody: Encodable {
            let contentType: String
            let byteSize: Int
            let scopeType: String
            let scopeId: String
        }
        struct CompleteBody: Encodable {
            let storageKey: String
        }
        struct AttachBody: Encodable {
            let uploadId: String
        }
        let intent: MediaUploadIntentResult = try await authorizedPost(
            path: "v1/media/uploads",
            body: IntentBody(contentType: contentType, byteSize: bytes.count, scopeType: "MOMENT", scopeId: momentId),
            idempotencyKey: UUID().uuidString
        )
        guard let storageKey = intent.storageKey else {
            throw URLError(.badServerResponse)
        }
        try await putBytesToSignedUrl(signedUrl: intent.signedUrl, bytes: bytes, contentType: contentType)
        let _: MediaUploadCompleteResult = try await authorizedPost(
            path: "v1/media/uploads/\(intent.uploadId)/complete",
            body: CompleteBody(storageKey: storageKey),
            idempotencyKey: UUID().uuidString
        )
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/expenses/\(expenseId)/attachments",
            body: AttachBody(uploadId: intent.uploadId),
            idempotencyKey: UUID().uuidString
        )
    }

    func uploadAndAttachMemoryMedia(
        momentId: String,
        memoryId: String,
        bytes: Data,
        contentType: String = "image/jpeg"
    ) async throws -> MemoryAttachment {
        let path = "v1/moments/\(momentId)/memories/\(memoryId)/media"
        let queued = MemoryAttachment(
            uploadId: OfflineOutbox.localId,
            contentType: contentType,
            status: "QUEUED",
            createdAt: nil
        )
        if memoryId == OfflineOutbox.localId {
            storeQueuedPhoto(path: path, momentId: momentId, resourceId: memoryId, bytes: bytes, contentType: contentType)
            return queued
        }
        do {
            return try await uploadMemoryMediaOnline(
                momentId: momentId,
                memoryId: memoryId,
                bytes: bytes,
                contentType: contentType
            )
        } catch {
            if isTransportFailure(error) {
                storeQueuedPhoto(path: path, momentId: momentId, resourceId: memoryId, bytes: bytes, contentType: contentType)
                return queued
            }
            throw error
        }
    }

    private func uploadMemoryMediaOnline(
        momentId: String,
        memoryId: String,
        bytes: Data,
        contentType: String
    ) async throws -> MemoryAttachment {
        struct IntentBody: Encodable {
            let contentType: String
            let byteSize: Int
            let scopeType: String
            let scopeId: String
        }
        struct CompleteBody: Encodable {
            let storageKey: String
        }
        struct AttachBody: Encodable {
            let uploadId: String
        }
        let intent: MediaUploadIntentResult = try await authorizedPost(
            path: "v1/media/uploads",
            body: IntentBody(contentType: contentType, byteSize: bytes.count, scopeType: "MOMENT", scopeId: momentId),
            idempotencyKey: UUID().uuidString
        )
        guard let storageKey = intent.storageKey else {
            throw URLError(.badServerResponse)
        }
        try await putBytesToSignedUrl(signedUrl: intent.signedUrl, bytes: bytes, contentType: contentType)
        let _: MediaUploadCompleteResult = try await authorizedPost(
            path: "v1/media/uploads/\(intent.uploadId)/complete",
            body: CompleteBody(storageKey: storageKey),
            idempotencyKey: UUID().uuidString
        )
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/memories/\(memoryId)/media",
            body: AttachBody(uploadId: intent.uploadId),
            idempotencyKey: UUID().uuidString
        )
    }

    private func storeQueuedPhoto(
        path: String,
        momentId: String,
        resourceId: String,
        bytes: Data,
        contentType: String
    ) {
        OfflineOutbox.shared.enqueueMedia(
            attachPath: path,
            momentId: momentId,
            bytes: bytes,
            contentType: contentType,
            scopeId: momentId,
            resourceId: resourceId
        )
    }

    private func isTransportFailure(_ error: Error) -> Bool {
        if let kind = error as? APIErrorKind, case .network = kind { return true }
        return error is URLError
    }

    private func putBytesToSignedUrl(signedUrl: String, bytes: Data, contentType: String) async throws {
        guard let url = URL(string: signedUrl) else { throw URLError(.badURL) }
        var request = URLRequest(url: url)
        request.httpMethod = "PUT"
        request.setValue(contentType, forHTTPHeaderField: "Content-Type")
        request.httpBody = bytes
        let (_, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
            throw URLError(.cannotWriteToFile)
        }
    }

    func updateExpense(
        momentId: String,
        expenseId: String,
        amount: String? = nil,
        currencyCode: String? = nil,
        description: String? = nil,
        merchantName: String? = nil,
        categoryCode: String? = nil,
        subcategoryCode: String? = nil,
        financialAccountId: String? = nil,
        paymentMethodCode: String? = nil,
        effectiveAt: String? = nil,
        recurringScheduleId: String? = nil,
        sharedExperienceCode: String? = nil,
        sharedExperienceLabel: String? = nil
    ) async throws -> UpdateExpenseResult {
        struct Body: Encodable {
            let amount: String?
            let currencyCode: String?
            let description: String?
            let merchantName: String?
            let categoryCode: String?
            let subcategoryCode: String?
            let financialAccountId: String?
            let paymentMethodCode: String?
            let effectiveAt: String?
            let recurringScheduleId: String?
            let sharedExperienceCode: String?
            let sharedExperienceLabel: String?
        }
        let body = Body(
            amount: amount,
            currencyCode: currencyCode,
            description: description,
            merchantName: merchantName,
            categoryCode: categoryCode,
            subcategoryCode: subcategoryCode,
            financialAccountId: financialAccountId,
            paymentMethodCode: paymentMethodCode,
            effectiveAt: effectiveAt,
            recurringScheduleId: recurringScheduleId,
            sharedExperienceCode: sharedExperienceCode,
            sharedExperienceLabel: sharedExperienceLabel
        )
        let key = UUID().uuidString
        return try await queueIfOffline(
            method: "PATCH",
            path: "v1/moments/\(momentId)/expenses/\(expenseId)",
            body: body,
            idempotencyKey: key,
            momentId: momentId,
            placeholder: UpdateExpenseResult(
                expenseId: expenseId,
                momentId: momentId,
                amount: amount ?? "0",
                currencyCode: currencyCode ?? "INR",
                status: "QUEUED",
                version: 0
            )
        ) {
            try await self.authorizedPatch(
                path: "v1/moments/\(momentId)/expenses/\(expenseId)",
                body: body
            )
        }
    }

    func getPersonalPulse(momentId: String? = nil) async throws -> PersonalPulsePayload {
        var query: [String: String] = [:]
        if let momentId { query["momentId"] = momentId }
        return try await authorizedGet(path: "v1/personal/pulse", query: query)
    }

    func getPersonalLife() async throws -> PersonalLifePayload {
        try await authorizedGet(path: "v1/personal/life")
    }

    struct PersonalAttentionItemPayload: Decodable, Identifiable {
        var id: String { attentionCaptureId }
        let attentionCaptureId: String
        let momentId: String
        let categoryCode: String
        let intensityCode: String
        let timeBlockCode: String
        let energyRemaining: Int?
        let observedAt: String
        let note: String?
    }

    struct PersonalAttentionPayload: Decodable {
        let userId: String
        let items: [PersonalAttentionItemPayload]
    }

    func getPersonalAttention() async throws -> PersonalAttentionPayload {
        try await authorizedGet(path: "v1/personal/attention")
    }

    struct PersonalSetupCatalogItemPayload: Decodable, Identifiable {
        var id: String { systemCode }
        let systemCode: String
        let title: String
        let subtitle: String
        let figmaNodeId: String?
        let defaultMomentTypeCode: String
        let activateLabel: String?
        let defaultTitle: String?
    }

    struct PersonalSetupItemPayload: Decodable, Identifiable {
        var id: String { setupId }
        let setupId: String
        let systemCode: String
        let title: String
        let momentId: String
        let status: String
        let preferences: [String: AnyDecodable]?
        let version: Int?
        let createdAt: String
    }

    struct PersonalSetupsPayload: Decodable {
        let catalog: [PersonalSetupCatalogItemPayload]
        let items: [PersonalSetupItemPayload]
    }

    func getPersonalSetups() async throws -> PersonalSetupsPayload {
        try await authorizedGet(path: "v1/personal/setups")
    }

    struct ActivatePersonalSetupResult: Decodable {
        let setupId: String
        let systemCode: String
        let momentId: String
        let momentTypeCode: String
        let title: String
        let status: String
        let version: Int
    }

    func activatePersonalSetup(
        systemCode: String,
        title: String? = nil,
        momentTypeCode: String? = nil,
        preferences: [String: Any]? = nil,
        timezone: String = "UTC",
        idempotencyKey: String = UUID().uuidString
    ) async throws -> ActivatePersonalSetupResult {
        struct Body: Encodable {
            let title: String?
            let momentTypeCode: String?
            let preferences: [String: JSONEncodableValue]?
            let timezone: String
        }
        return try await authorizedPost(
            path: "v1/personal/setups/\(systemCode)/activate",
            body: Body(
                title: title,
                momentTypeCode: momentTypeCode,
                preferences: preferences.map { JSONEncodableValue.map($0) },
                timezone: timezone
            ),
            idempotencyKey: idempotencyKey
        )
    }

    struct PatchPersonalSetupResult: Decodable {
        let setupId: String
        let systemCode: String
        let momentId: String
        let title: String
        let status: String
        let version: Int
        let preferences: [String: AnyDecodable]?
    }

    func patchPersonalSetup(
        setupId: String,
        expectedVersion: Int,
        title: String? = nil,
        preferences: [String: Any]? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> PatchPersonalSetupResult {
        struct Body: Encodable {
            let expectedVersion: Int
            let title: String?
            let preferences: [String: JSONEncodableValue]?
        }
        return try await authorizedPatch(
            path: "v1/personal/setups/\(setupId)",
            body: Body(
                expectedVersion: expectedVersion,
                title: title,
                preferences: preferences.map { JSONEncodableValue.map($0) }
            ),
            idempotencyKey: idempotencyKey
        )
    }

    /// Finds the personal setup row for a moment, if any.
    func personalSetup(forMomentId momentId: String) async throws -> PersonalSetupItemPayload? {
        let payload = try await getPersonalSetups()
        return payload.items.first { $0.momentId == momentId }
    }

    // MARK: - Business setup draft

    struct PatchBusinessSetupDraftResult: Decodable {
        let momentId: String
        let setupId: String?
        let title: String
        let status: String
        let version: Int
        let preferences: [String: AnyDecodable]?
    }

    /// Saves the six-section document while the moment is still a `DRAFT`. The backend normalises
    /// leniently, so a half-filled document is a valid draft; activation keeps its strict path.
    func patchBusinessSetupDraft(
        momentId: String,
        title: String? = nil,
        preferences: [String: Any],
        expectedVersion: Int? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> PatchBusinessSetupDraftResult {
        struct Body: Encodable {
            let title: String?
            let preferences: [String: JSONEncodableValue]
            let expectedVersion: Int?
        }
        let body = Body(
            title: title,
            preferences: JSONEncodableValue.map(preferences),
            expectedVersion: expectedVersion
        )
        return try await authorizedPatch(
            path: "v1/moments/\(momentId)/business-setup",
            body: body,
            idempotencyKey: idempotencyKey
        )
    }

    struct ExpenseSubcategoryPayload: Decodable, Identifiable {
        var id: String { subcategoryCode }
        let subcategoryCode: String
        let label: String
        let sortOrder: Int
    }

    struct ExpenseCategoryPayload: Decodable, Identifiable {
        var id: String { categoryCode }
        let categoryCode: String
        let label: String
        let sortOrder: Int
        let subcategories: [ExpenseSubcategoryPayload]
    }

    struct ExpenseCategoriesPayload: Decodable {
        let categories: [ExpenseCategoryPayload]
    }

    func listExpenseCategories() async throws -> ExpenseCategoriesPayload {
        try await authorizedGet(path: "v1/finance/expense-categories")
    }

    struct RecurringSchedulePayload: Decodable, Identifiable {
        var id: String { recurringScheduleId }
        let recurringScheduleId: String
        let momentId: String
        let resourceKind: String
        let templatePayload: [String: AnyDecodable]?
        let frequency: String
        let intervalCount: Int
        let startDate: String
        let endDate: String?
        let nextRunAt: String?
        let status: String
        let version: Int
    }

    struct GenerateRecurringInstanceResult: Decodable {
        let expenseId: String?
        let incomeId: String?
        let occurrenceDate: String
    }

    func listRecurringSchedules(momentId: String) async throws -> [RecurringSchedulePayload] {
        try await authorizedGet(path: "v1/moments/\(momentId)/recurring-schedules")
    }

    func createRecurringSchedule(
        momentId: String,
        resourceKind: String,
        templatePayload: [String: Any],
        frequency: String,
        startDate: String,
        intervalCount: Int = 1,
        endDate: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> RecurringSchedulePayload {
        struct Body: Encodable {
            let resourceKind: String
            let templatePayload: [String: JSONEncodableValue]
            let frequency: String
            let intervalCount: Int
            let startDate: String
            let endDate: String?
        }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/recurring-schedules",
            body: Body(
                resourceKind: resourceKind,
                templatePayload: JSONEncodableValue.map(templatePayload),
                frequency: frequency,
                intervalCount: intervalCount,
                startDate: startDate,
                endDate: endDate
            ),
            idempotencyKey: idempotencyKey
        )
    }

    func updateRecurringSchedule(
        momentId: String,
        scheduleId: String,
        status: String? = nil,
        endDate: String? = nil,
        templatePayload: [String: Any]? = nil
    ) async throws -> RecurringSchedulePayload {
        struct Body: Encodable {
            let status: String?
            let endDate: String?
            let templatePayload: [String: JSONEncodableValue]?
        }
        let mappedPayload = templatePayload.map { JSONEncodableValue.map($0) }
        return try await authorizedPatch(
            path: "v1/moments/\(momentId)/recurring-schedules/\(scheduleId)",
            body: Body(status: status, endDate: endDate, templatePayload: mappedPayload)
        )
    }

    func generateRecurringInstance(
        momentId: String,
        scheduleId: String,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> GenerateRecurringInstanceResult {
        struct EmptyBody: Codable {}
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/recurring-schedules/\(scheduleId)/generate",
            body: EmptyBody(),
            idempotencyKey: idempotencyKey
        )
    }

    /// Personal Memory projection — M4 reflection surface (S2 G4 honesty via sectionQuality).
    struct PersonalMemoryPayload: Decodable {
        let userId: String
        let items: [PersonalMemoryItem]?
        let memoryCount: Int?
        let periodLabel: String?
        let periodStart: String?
        let periodEnd: String?
        let heroSentence: String?
        let counts: Counts?
        let highlights: [Highlight]?
        let highlightsSource: String?
        let primaryPattern: PrimaryPattern?
        let patternWhy: [PatternWhyItem]?
        let returnBehaviours: [ReturnBehaviour]?
        let evolution: Evolution?
        let evolutionDetail: EvolutionDetail?
        let sectionQuality: [String: String]?
        let dataQuality: String?
        let projectionVersion: Int?
        let updatedAt: String?
        let reliveMedia: [ReliveMediaItem]?

        struct Counts: Decodable {
            let memories: Int?
            let activities: Int?
            let highlights: Int?
        }
        struct ReliveMediaItem: Decodable, Identifiable {
            var id: String { "\(memoryId)-\(downloadUrl)" }
            let memoryId: String
            let title: String?
            let downloadUrl: String
        }
        struct Highlight: Decodable, Identifiable {
            var id: String { "\(memoryId ?? activityCode ?? title)-\(occurredAt)" }
            let title: String
            let occurredAt: String
            let familyCode: String?
            let activityCode: String?
            let memoryId: String?
        }
        struct PrimaryPattern: Decodable {
            let title: String
            let body: String
            let confidence: Double?
        }
        struct PatternWhyItem: Decodable, Identifiable {
            var id: String { "\(kind)-\(label)-\(occurredAt ?? "")" }
            let kind: String
            let label: String
            let occurredAt: String?
        }
        struct ReturnBehaviour: Decodable, Identifiable {
            var id: String { label }
            let label: String
            let strengthLabel: String?
        }
        struct Evolution: Decodable {
            let thenLabel: String
            let nowLabel: String
            let summary: String
        }
        struct EvolutionDetail: Decodable {
            let thenSummary: String
            let nowSummary: String
            let notes: [String]?
        }
        struct PersonalMemoryItem: Decodable, Identifiable {
            var id: String { memoryId ?? title ?? occurredAt ?? "memory-item" }
            let memoryId: String?
            let title: String?
            let body: String?
            let summary: String?
            let occurredAt: String?
            let momentId: String?
        }
    }

    func getPersonalMemory() async throws -> PersonalMemoryPayload {
        try await authorizedGet(path: "v1/personal/memory")
    }

    struct CreateRelationshipActivityResult: Decodable {
        let activityId: String
        let displayName: String
    }

    /// POST `/v1/moments/:id/relationship-activities` — matches backend `relationshipActivitySchema`.
    func createRelationshipActivity(
        momentId: String,
        activityKind: String,
        displayName: String,
        note: String? = nil,
        occurredAt: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateRelationshipActivityResult {
        struct Body: Encodable {
            let activityKind: String
            let displayName: String
            let note: String?
            let occurredAt: String?
        }
        return try await authorizedPostOrQueue(
            path: "v1/moments/\(momentId)/relationship-activities",
            body: Body(
                activityKind: activityKind,
                displayName: displayName,
                note: note,
                occurredAt: occurredAt
            ),
            idempotencyKey: idempotencyKey,
            momentId: momentId,
            placeholder: CreateRelationshipActivityResult(
                activityId: OfflineOutbox.localId,
                displayName: displayName
            )
        )
    }

    func listPersonalActivity(momentId: String? = nil, limit: Int = 20) async throws -> [ActivityItemPayload] {
        var query: [String: String] = ["limit": String(limit)]
        if let momentId { query["momentId"] = momentId }
        let page: CursorPagePayload<ActivityItemPayload> =
            try await authorizedGet(path: "v1/personal/activity", query: query)
        return page.items
    }

    // MARK: - S3 Group facets + finance

    struct GroupFinanceTotalsPayload: Decodable {
        let currencyCode: String
        let expenseTotal: String?
        let budgetTotal: String?
        let contributionTotal: String?
        let settledTotal: String?
        let outstandingTotal: String?
    }

    struct GroupFinancePositionPayload: Decodable, Identifiable {
        var id: String { "\(participantId)-\(currencyCode)" }
        let participantId: String
        let displayName: String?
        let currencyCode: String
        let paidTotal: String?
        let allocatedTotal: String?
        let contributionTotal: String?
        let payableTotal: String?
        let receivableTotal: String?
        let settledTotal: String?
        let netPosition: String?
    }

    struct GroupFinancePayload: Decodable {
        let dataQuality: String?
        let expenseCount: Int?
        let totals: [GroupFinanceTotalsPayload]?
        let positions: [GroupFinancePositionPayload]?
        let viewerPosition: GroupFinancePositionPayload?
        let positionTotalCount: Int?
    }

    struct GroupPulsePayload: Decodable {
        let momentId: String?
        let facet: String?
        let title: String?
        let groupFamily: String?
        let status: String?
        let payload: PulseInner?

        struct PulseInner: Decodable {
            let dataQuality: String?
            let participantCount: Int?
            let attentionCount: Int?
            let openTaskCount: Int?
            let widgetPayload: [String: AnyDecodable]?
            let finance: GroupFinancePayload?
        }
    }

    struct GroupLifePayload: Decodable {
        let momentId: String?
        let facet: String?
        let title: String?
        let groupFamily: String?
        let status: String?
        let payload: LifeInner?

        struct DomainMetric: Decodable {
            let score: Int?
            let label: String?
            let status: String?
        }

        struct Domains: Decodable {
            let experience: DomainMetric?
            let purchase: DomainMetric?
            let living: DomainMetric?
            let goal: DomainMetric?
            let community: DomainMetric?
        }

        struct Health: Decodable {
            let score: Int?
            let label: String?
        }

        struct BalanceBar: Decodable {
            let value: Int?
            let label: String?
        }

        struct Balance: Decodable {
            let participation: BalanceBar?
            let contribution: BalanceBar?
            let coordination: BalanceBar?
            let progress: BalanceBar?
            let community: BalanceBar?
        }

        struct Counts: Decodable {
            let participantCount: Int?
            let openTaskCount: Int?
            let planningCount: Int?
            let bookingCount: Int?
            let updateCount: Int?
            let pollCount: Int?
            let purchaseItemCount: Int?
            let residentCount: Int?
            let expenseTotal: String?
            let budgetTotal: String?
            let contributionTotal: String?
        }

        struct Driver: Decodable, Identifiable {
            var id: String { "\(domain ?? "")-\(title ?? "")" }
            let domain: String?
            let title: String?
            let detail: String?
        }

        struct ActivityItem: Decodable, Identifiable {
            var id: String { "\(kind ?? "")-\(itemId ?? title ?? "")-\(at ?? "")" }
            let kind: String?
            let itemId: String?
            let title: String?
            let at: String?

            enum CodingKeys: String, CodingKey {
                case kind, title, at
                case itemId = "id"
            }
        }

        struct LifeInner: Decodable {
            let dataQuality: String?
            let metricVersion: String?
            let sections: [String: String]?
            let openTaskCount: Int?
            let participantCount: Int?
            let counts: Counts?
            let domains: Domains?
            let health: Health?
            let balance: Balance?
            let drivers: [Driver]?
            let activity: [ActivityItem]?
            let planningItems: [PlanningItem]?
            let bookings: [BookingItem]?
            let updates: [UpdateItem]?

            struct PlanningItem: Decodable {
                let planningItemId: String?
                let title: String?
                let dueAt: String?
                let status: String?
                let createdAt: String?
                let categoryCode: String?
                let location: String?
                let priorityCode: String?
                let description: String?
            }

            struct BookingItem: Decodable {
                let bookingId: String?
                let title: String?
                let bookingType: String?
                let bookedAt: String?
                let startAt: String?
                let endAt: String?
                let status: String?
            }

            struct UpdateItem: Decodable {
                let updateId: String?
                let message: String?
                let createdAt: String?
                let participantId: String?
                let authorDisplayName: String?
                let urgencyCode: String?
            }
        }
    }

    struct GroupMemoryPayload: Decodable {
        let momentId: String?
        let facet: String?
        let title: String?
        let groupFamily: String?
        let status: String?
        let payload: MemoryInner?

        struct MemoryInner: Decodable {
            let dataQuality: String?
            let items: [GroupMemoryItem]?
            let memoryCount: Int?

            struct GroupMemoryItem: Decodable, Identifiable {
                var id: String { memoryId ?? title ?? occurredAt ?? "memory" }
                let memoryId: String?
                let title: String?
                let occurredAt: String?
                let status: String?
                let memoryType: String?
                let media: [GroupMemoryMedia]?
                let mediaCount: Int?

                struct GroupMemoryMedia: Decodable, Identifiable {
                    var id: String { uploadId ?? downloadUrl ?? createdAt ?? UUID().uuidString }
                    let uploadId: String?
                    let contentType: String?
                    let status: String?
                    let createdAt: String?
                    let downloadUrl: String?
                }

                var primaryDownloadUrl: String? {
                    media?.first(where: { ($0.downloadUrl ?? "").isEmpty == false })?.downloadUrl
                }
            }
        }
    }

    struct GroupFinanceFacetPayload: Decodable {
        let momentId: String?
        let facet: String?
        let title: String?
        let groupFamily: String?
        let status: String?
        let payload: GroupFinancePayload?
    }

    struct GroupParticipantPayload: Codable, Identifiable {
        var id: String { participantId }
        let participantId: String
        let userId: String?
        let roleCode: String?
        let roleLabel: String?
        let status: String?
        let displayName: String?
        let isGuest: Bool?

        var guest: Bool { isGuest == true }
    }

    struct GroupParticipantsPayload: Decodable {
        let momentId: String?
        let participants: [GroupParticipantPayload]
    }

    struct CreateGroupExpenseResult: Decodable {
        let expenseId: String
        let momentId: String
        let amount: String
        let currencyCode: String
        let status: String
        let version: Int
        let paidByParticipantId: String?
        let splitStrategy: String?
    }

    struct GroupExpenseSharePayload: Decodable {
        let expenseShareId: String?
        let participantId: String
        let shareAmount: String
        let sharePercent: String?
    }

    struct GroupExpenseDetail: Decodable {
        let expenseId: String
        let momentId: String
        let amount: String
        let currencyCode: String
        let status: String
        let version: Int
        let description: String?
        let paidByParticipantId: String
        let splitStrategy: String
        let shares: [GroupExpenseSharePayload]?
    }

    struct RecordContributionResult: Decodable {
        let contributionId: String
        let momentId: String?
    }

    struct GroupSplitInput: Encodable {
        let participantId: String
        let amount: String?
        let percent: String?
        let shares: Double?

        init(participantId: String, amount: String? = nil, percent: String? = nil, shares: Double? = nil) {
            self.participantId = participantId
            self.amount = amount
            self.percent = percent
            self.shares = shares
        }

        func encode(to encoder: Encoder) throws {
            var container = encoder.container(keyedBy: CodingKeys.self)
            try container.encode(participantId, forKey: .participantId)
            try container.encodeIfPresent(amount, forKey: .amount)
            try container.encodeIfPresent(percent, forKey: .percent)
            try container.encodeIfPresent(shares, forKey: .shares)
        }

        private enum CodingKeys: String, CodingKey {
            case participantId, amount, percent, shares
        }
    }

    func getGroupPulse(momentId: String) async throws -> GroupPulsePayload {
        try await authorizedGet(path: "v1/group/moments/\(momentId)/pulse")
    }

    func getGroupLife(momentId: String) async throws -> GroupLifePayload {
        try await authorizedGet(path: "v1/group/moments/\(momentId)/life")
    }

    func getGroupMemory(momentId: String) async throws -> GroupMemoryPayload {
        try await authorizedGet(path: "v1/group/moments/\(momentId)/memory")
    }

    func getGroupFinance(momentId: String) async throws -> GroupFinanceFacetPayload {
        try await authorizedGet(path: "v1/group/moments/\(momentId)/finance")
    }

    struct PatchGroupBudgetResult: Decodable {
        let momentId: String
        let budgetAmount: String
        let budgetCurrencyCode: String
        let budgetId: String
    }

    func patchGroupBudget(
        momentId: String,
        budgetAmount: String,
        budgetCurrencyCode: String,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> PatchGroupBudgetResult {
        struct Body: Encodable {
            let budgetAmount: String
            let budgetCurrencyCode: String
        }
        return try await authorizedPatch(
            path: "v1/group/moments/\(momentId)/budget",
            body: Body(budgetAmount: budgetAmount, budgetCurrencyCode: budgetCurrencyCode),
            idempotencyKey: idempotencyKey
        )
    }

    func listGroupParticipants(momentId: String) async throws -> [GroupParticipantPayload] {
        do {
            let page: GroupParticipantsPayload =
                try await authorizedGet(path: "v1/group/moments/\(momentId)/participants")
            OfflineOutbox.shared.saveRoster(momentId: momentId, participants: page.participants)
            return page.participants
        } catch let error as APIErrorKind {
            if case .network = error, let cached = OfflineOutbox.shared.roster(momentId: momentId) {
                return cached
            }
            throw error
        }
    }

    struct ActivityPagePayload {
        let items: [ActivityItemPayload]
        let nextCursor: String?
    }

    func listGroupActivityPage(
        momentId: String,
        cursor: String? = nil,
        limit: Int = 20
    ) async throws -> ActivityPagePayload {
        var query: [String: String] = ["limit": String(limit)]
        if let cursor, !cursor.isEmpty { query["cursor"] = cursor }
        let page: CursorPagePayload<ActivityItemPayload> =
            try await authorizedGet(
                path: "v1/group/moments/\(momentId)/activity",
                query: query
            )
        return ActivityPagePayload(items: page.items, nextCursor: page.nextCursor)
    }

    func listGroupActivity(momentId: String, limit: Int = 20) async throws -> [ActivityItemPayload] {
        try await listGroupActivityPage(momentId: momentId, limit: limit).items
    }

    func createGroupExpense(
        momentId: String,
        amount: String,
        currencyCode: String,
        description: String? = nil,
        paidByParticipantId: String,
        splitStrategy: String,
        splitInputs: [GroupSplitInput],
        asDraft: Bool? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateGroupExpenseResult {
        struct Body: Encodable {
            let amount: String
            let currencyCode: String
            let description: String?
            let paidByParticipantId: String
            let splitStrategy: String
            let splitInputs: [GroupSplitInput]
            let asDraft: Bool?
        }
        return try await authorizedPostOrQueue(
            path: "v1/moments/\(momentId)/group-expenses",
            body: Body(
                amount: amount,
                currencyCode: currencyCode,
                description: description,
                paidByParticipantId: paidByParticipantId,
                splitStrategy: splitStrategy,
                splitInputs: splitInputs,
                asDraft: asDraft
            ),
            idempotencyKey: idempotencyKey,
            momentId: momentId,
            placeholder: CreateGroupExpenseResult(
                expenseId: OfflineOutbox.localId,
                momentId: momentId,
                amount: amount,
                currencyCode: currencyCode,
                status: "QUEUED",
                version: 0,
                paidByParticipantId: paidByParticipantId,
                splitStrategy: splitStrategy
            )
        )
    }

    func getGroupExpense(momentId: String, expenseId: String) async throws -> GroupExpenseDetail {
        try await authorizedGet(path: "v1/moments/\(momentId)/group-expenses/\(expenseId)")
    }

    func updateGroupExpense(
        momentId: String,
        expenseId: String,
        amount: String,
        currencyCode: String,
        description: String? = nil,
        paidByParticipantId: String,
        splitStrategy: String,
        splitInputs: [GroupSplitInput],
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateGroupExpenseResult {
        struct Body: Encodable {
            let amount: String
            let currencyCode: String
            let description: String?
            let paidByParticipantId: String
            let splitStrategy: String
            let splitInputs: [GroupSplitInput]
        }
        let body = Body(
            amount: amount,
            currencyCode: currencyCode,
            description: description,
            paidByParticipantId: paidByParticipantId,
            splitStrategy: splitStrategy,
            splitInputs: splitInputs
        )
        return try await queueIfOffline(
            method: "PATCH",
            path: "v1/moments/\(momentId)/group-expenses/\(expenseId)",
            body: body,
            idempotencyKey: idempotencyKey,
            momentId: momentId,
            placeholder: CreateGroupExpenseResult(
                expenseId: expenseId,
                momentId: momentId,
                amount: amount,
                currencyCode: currencyCode,
                status: "QUEUED",
                version: 0,
                paidByParticipantId: paidByParticipantId,
                splitStrategy: splitStrategy
            )
        ) {
            try await self.authorizedPatch(
                path: "v1/moments/\(momentId)/group-expenses/\(expenseId)",
                body: body,
                idempotencyKey: idempotencyKey
            )
        }
    }

    func voidGroupExpense(
        momentId: String,
        expenseId: String,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateGroupExpenseResult {
        try await queueIfOffline(
            method: "DELETE",
            path: "v1/moments/\(momentId)/group-expenses/\(expenseId)",
            idempotencyKey: idempotencyKey,
            momentId: momentId,
            placeholder: CreateGroupExpenseResult(
                expenseId: expenseId,
                momentId: momentId,
                amount: "0",
                currencyCode: "INR",
                status: "QUEUED",
                version: 0,
                paidByParticipantId: nil,
                splitStrategy: nil
            )
        ) {
            try await self.authorizedDelete(
                path: "v1/moments/\(momentId)/group-expenses/\(expenseId)",
                body: Optional<String>.none as String?,
                idempotencyKey: idempotencyKey
            )
        }
    }

    func recordContribution(
        momentId: String,
        amount: String,
        currencyCode: String,
        label: String? = nil,
        paymentMethodCode: String? = nil,
        participantId: String? = nil,
        status: String? = nil,
        attachmentUploadIds: [String]? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> RecordContributionResult {
        struct Body: Encodable {
            let amount: String
            let currencyCode: String
            let label: String?
            let paymentMethodCode: String?
            let participantId: String?
            let status: String?
            let attachmentUploadIds: [String]?
        }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/contributions",
            body: Body(
                amount: amount,
                currencyCode: currencyCode,
                label: label,
                paymentMethodCode: paymentMethodCode,
                participantId: participantId,
                status: status,
                attachmentUploadIds: attachmentUploadIds
            ),
            idempotencyKey: idempotencyKey
        )
    }

    func updateContribution(
        momentId: String,
        contributionId: String,
        amount: String? = nil,
        currencyCode: String? = nil,
        label: String? = nil,
        paymentMethodCode: String? = nil,
        participantId: String? = nil,
        status: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> RecordContributionResult {
        struct Body: Encodable {
            let amount: String?
            let currencyCode: String?
            let label: String?
            let paymentMethodCode: String?
            let participantId: String?
            let status: String?
        }
        return try await authorizedPatch(
            path: "v1/moments/\(momentId)/contributions/\(contributionId)",
            body: Body(
                amount: amount,
                currencyCode: currencyCode,
                label: label,
                paymentMethodCode: paymentMethodCode,
                participantId: participantId,
                status: status
            ),
            idempotencyKey: idempotencyKey
        )
    }

    func voidContribution(
        momentId: String,
        contributionId: String,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> RecordContributionResult {
        try await authorizedDelete(
            path: "v1/moments/\(momentId)/contributions/\(contributionId)",
            body: Optional<String>.none as String?,
            idempotencyKey: idempotencyKey
        )
    }

    struct GroupContributionItem: Decodable, Identifiable {
        let contributionId: String
        let momentId: String?
        let participantId: String?
        let displayName: String?
        let amount: String?
        let currencyCode: String?
        let label: String?
        let paymentMethodCode: String?
        let status: String?
        let contributedAt: String?
        let attachmentCount: Int?

        var id: String { contributionId }
        var hasAttachment: Bool { (attachmentCount ?? 0) > 0 }
    }

    struct GroupContributionsPayload: Decodable {
        let momentId: String?
        let items: [GroupContributionItem]?
    }

    func listContributions(momentId: String, limit: Int = 50) async throws -> GroupContributionsPayload {
        try await authorizedGet(
            path: "v1/moments/\(momentId)/contributions",
            query: ["limit": String(limit)]
        )
    }

    func listContributionAttachments(
        momentId: String,
        contributionId: String
    ) async throws -> [ContributionAttachment] {
        try await authorizedGet(
            path: "v1/moments/\(momentId)/contributions/\(contributionId)/attachments"
        )
    }

    struct CollabIdResult: Decodable {
        let planningItemId: String?
        let bookingId: String?
        let pollId: String?
        let updateId: String?
        let memoryId: String?
        let purchaseItemId: String?
        let residentId: String?
        let sharedAssetId: String?
        let maintenanceRecordId: String?
        let momentId: String?
    }

    func createPlanningItem(
        momentId: String,
        title: String,
        dueAt: String? = nil,
        categoryCode: String? = nil,
        location: String? = nil,
        priorityCode: String? = nil,
        description: String? = nil,
        asDraft: Bool? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CollabIdResult {
        struct Body: Encodable {
            let title: String
            let dueAt: String?
            let categoryCode: String?
            let location: String?
            let priorityCode: String?
            let description: String?
            let asDraft: Bool?
        }
        return try await authorizedPostOrQueue(
            path: "v1/moments/\(momentId)/planning-items",
            body: Body(
                title: title,
                dueAt: dueAt,
                categoryCode: categoryCode,
                location: location,
                priorityCode: priorityCode,
                description: description,
                asDraft: asDraft
            ),
            idempotencyKey: idempotencyKey,
            momentId: momentId,
            placeholder: CollabIdResult(
                planningItemId: OfflineOutbox.localId,
                bookingId: nil,
                pollId: nil,
                updateId: nil,
                memoryId: nil,
                purchaseItemId: nil,
                residentId: nil,
                sharedAssetId: nil,
                maintenanceRecordId: nil,
                momentId: momentId
            )
        )
    }

    func updatePlanningItem(
        momentId: String,
        planningItemId: String,
        title: String,
        dueAt: String? = nil,
        categoryCode: String? = nil,
        location: String? = nil,
        priorityCode: String? = nil,
        description: String? = nil,
        asDraft: Bool? = nil,
        status: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CollabIdResult {
        struct Body: Encodable {
            let title: String
            let dueAt: String?
            let categoryCode: String?
            let location: String?
            let priorityCode: String?
            let description: String?
            let asDraft: Bool?
            let status: String?
        }
        let body = Body(
            title: title,
            dueAt: dueAt,
            categoryCode: categoryCode,
            location: location,
            priorityCode: priorityCode,
            description: description,
            asDraft: asDraft,
            status: status
        )
        return try await queueIfOffline(
            method: "PATCH",
            path: "v1/moments/\(momentId)/planning-items/\(planningItemId)",
            body: body,
            idempotencyKey: idempotencyKey,
            momentId: momentId,
            placeholder: CollabIdResult(
                planningItemId: planningItemId,
                bookingId: nil,
                pollId: nil,
                updateId: nil,
                memoryId: nil,
                purchaseItemId: nil,
                residentId: nil,
                sharedAssetId: nil,
                maintenanceRecordId: nil,
                momentId: momentId
            )
        ) {
            try await self.authorizedPatch(
                path: "v1/moments/\(momentId)/planning-items/\(planningItemId)",
                body: body,
                idempotencyKey: idempotencyKey
            )
        }
    }

    /// Deletes a moment-scoped checklist/planning item only (seed catalog is unchanged).
    /// Idempotent: 404 (already gone / stale UI row) is treated as success.
    func deletePlanningItem(
        momentId: String,
        planningItemId: String,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CollabIdResult {
        do {
            return try await queueIfOffline(
                method: "DELETE",
                path: "v1/moments/\(momentId)/planning-items/\(planningItemId)",
                idempotencyKey: idempotencyKey,
                momentId: momentId,
                placeholder: CollabIdResult(
                    planningItemId: planningItemId,
                    bookingId: nil,
                    pollId: nil,
                    updateId: nil,
                    memoryId: nil,
                    purchaseItemId: nil,
                    residentId: nil,
                    sharedAssetId: nil,
                    maintenanceRecordId: nil,
                    momentId: momentId
                )
            ) {
                try await self.authorizedDelete(
                    path: "v1/moments/\(momentId)/planning-items/\(planningItemId)",
                    body: Optional<String>.none as String?,
                    idempotencyKey: idempotencyKey
                )
            }
        } catch APIErrorKind.notFound(_) {
            return CollabIdResult(
                planningItemId: planningItemId,
                bookingId: nil,
                pollId: nil,
                updateId: nil,
                memoryId: nil,
                purchaseItemId: nil,
                residentId: nil,
                sharedAssetId: nil,
                maintenanceRecordId: nil,
                momentId: momentId
            )
        }
    }

    // MARK: - Group collab list GETs (parity with Android ApiService)

    struct GroupPlanningItemsPayload: Decodable {
        let momentId: String?
        let items: [GroupLifePayload.LifeInner.PlanningItem]
        let openCount: Int?
    }

    struct GroupBookingsPayload: Decodable {
        let momentId: String?
        let items: [GroupLifePayload.LifeInner.BookingItem]
    }

    struct GroupUpdatesPayload: Decodable {
        let momentId: String?
        let items: [GroupLifePayload.LifeInner.UpdateItem]
    }

    struct GroupPollOptionPayload: Decodable {
        let pollOptionId: String?
        let text: String?
        let sortOrder: Int?
        let voteCount: Int?
    }

    struct GroupPollItemPayload: Decodable, Identifiable {
        var id: String { pollId ?? question ?? UUID().uuidString }
        let pollId: String?
        let question: String?
        let status: String?
        let closesAt: String?
        let createdAt: String?
        let createdByUserId: String?
        let createdByDisplayName: String?
        let totalVotes: Int?
        let options: [GroupPollOptionPayload]?
    }

    struct GroupPollsPayload: Decodable {
        let momentId: String?
        let items: [GroupPollItemPayload]
    }

    struct GroupPollDetailOptionPayload: Decodable, Identifiable {
        var id: String { pollOptionId ?? text ?? UUID().uuidString }
        let pollOptionId: String?
        let text: String?
        let sortOrder: Int?
        let voteCount: Int?
        let votedByMe: Bool?
    }

    struct GroupPollDetailPayload: Decodable {
        let pollId: String?
        let momentId: String?
        let question: String?
        let status: String?
        let pollType: String?
        let closesAt: String?
        let createdAt: String?
        let createdByUserId: String?
        let canClose: Bool?
        let options: [GroupPollDetailOptionPayload]?
    }

    struct GroupPurchaseItemPayload: Decodable, Identifiable {
        var id: String { purchaseItemId ?? label ?? UUID().uuidString }
        let purchaseItemId: String?
        let label: String?
        let amount: String?
        let status: String?
        let createdAt: String?
    }

    struct GroupPurchaseItemsPayload: Decodable {
        let momentId: String?
        let items: [GroupPurchaseItemPayload]
    }

    struct GroupVendorItemPayload: Decodable, Identifiable {
        var id: String { groupVendorId ?? vendorName ?? UUID().uuidString }
        let groupVendorId: String?
        let vendorName: String?
        let vendorType: String?
        let status: String?
        let createdAt: String?
    }

    struct GroupVendorsPayload: Decodable {
        let momentId: String?
        let items: [GroupVendorItemPayload]
    }

    struct GroupAttendanceItemPayload: Decodable, Identifiable {
        var id: String { attendanceId ?? participantId ?? UUID().uuidString }
        let attendanceId: String?
        let participantId: String?
        let displayName: String?
        let attendanceStatus: String?
        let note: String?
        let checkedAt: String?
        let updatedAt: String?
    }

    struct GroupAttendancePayload: Decodable {
        let momentId: String?
        let items: [GroupAttendanceItemPayload]
    }

    struct GroupOwnershipItemPayload: Decodable, Identifiable {
        var id: String { ownershipRecordId ?? participantId ?? UUID().uuidString }
        let ownershipRecordId: String?
        let purchaseItemId: String?
        let participantId: String?
        let displayName: String?
        let ownershipShare: String?
        let ownershipNote: String?
        let status: String?
        let createdAt: String?
    }

    struct GroupOwnershipPayload: Decodable {
        let momentId: String?
        let items: [GroupOwnershipItemPayload]
    }

    struct GroupResidentPayload: Decodable, Identifiable {
        var id: String { residentId ?? participantId ?? UUID().uuidString }
        let residentId: String?
        let participantId: String?
        let roleCode: String?
        let roleLabel: String?
        let status: String?
        let name: String?
        let displayName: String?
    }

    struct GroupResidentsPayload: Decodable {
        let momentId: String?
        let items: [GroupResidentPayload]
    }

    struct GroupMemoriesListPayload: Decodable {
        let momentId: String?
        let items: [GroupMemoryPayload.MemoryInner.GroupMemoryItem]
        let memoryCount: Int?
    }

    struct GroupExpenseListItemPayload: Decodable, Identifiable {
        var id: String { expenseId ?? UUID().uuidString }
        let expenseId: String?
        let description: String?
        let categoryCode: String?
        let amount: String?
        let currencyCode: String?
        let paidByParticipantId: String?
        let paidByDisplayName: String?
        let effectiveAt: String?
        let attachmentCount: Int?

        var hasAttachment: Bool { (attachmentCount ?? 0) > 0 }
    }

    struct GroupExpensesListPayload: Decodable {
        let momentId: String?
        let items: [GroupExpenseListItemPayload]
    }

    func listPlanningItems(momentId: String) async throws -> GroupPlanningItemsPayload {
        try await authorizedGet(path: "v1/group/moments/\(momentId)/planning-items")
    }

    func listBookings(momentId: String) async throws -> GroupBookingsPayload {
        try await authorizedGet(path: "v1/group/moments/\(momentId)/bookings")
    }

    func listPolls(momentId: String) async throws -> GroupPollsPayload {
        try await authorizedGet(path: "v1/group/moments/\(momentId)/polls")
    }

    func listGroupExpenses(momentId: String, limit: Int = 20) async throws -> GroupExpensesListPayload {
        try await authorizedGet(
            path: "v1/group/moments/\(momentId)/group-expenses",
            query: ["limit": String(limit)]
        )
    }

    func getPoll(pollId: String) async throws -> GroupPollDetailPayload {
        try await authorizedGet(path: "v1/polls/\(pollId)")
    }

    func listGroupUpdates(momentId: String) async throws -> GroupUpdatesPayload {
        try await authorizedGet(path: "v1/group/moments/\(momentId)/updates")
    }

    struct GroupLivingRulePayload: Decodable, Identifiable {
        var id: String { livingRuleId }
        let livingRuleId: String
        let title: String
        let ruleText: String
        let status: String
        let createdAt: String
    }

    struct GroupLivingRulesPayload: Decodable {
        let momentId: String
        let items: [GroupLivingRulePayload]
    }

    func listLivingRules(momentId: String) async throws -> GroupLivingRulesPayload {
        try await authorizedGet(path: "v1/group/moments/\(momentId)/living-rules")
    }

    struct GroupCollabListPayload: Decodable {
        let momentId: String?
        let items: [AnyDecodable]?
    }

    func listDeliveryHandovers(momentId: String) async throws -> GroupCollabListPayload {
        try await authorizedGet(path: "v1/group/moments/\(momentId)/delivery-handovers")
    }

    func listOwnershipRecords(momentId: String) async throws -> GroupOwnershipPayload {
        try await authorizedGet(path: "v1/group/moments/\(momentId)/ownership-records")
    }

    func listGroupAttendance(momentId: String) async throws -> GroupAttendancePayload {
        try await authorizedGet(path: "v1/group/moments/\(momentId)/attendance")
    }

    func listPurchaseItems(momentId: String) async throws -> GroupPurchaseItemsPayload {
        try await authorizedGet(path: "v1/group/moments/\(momentId)/purchase-items")
    }

    func listGroupVendors(momentId: String) async throws -> GroupVendorsPayload {
        try await authorizedGet(path: "v1/group/moments/\(momentId)/vendors")
    }

    func listResidents(momentId: String) async throws -> GroupResidentsPayload {
        try await authorizedGet(path: "v1/group/moments/\(momentId)/residents")
    }

    struct GroupSharedAssetPayload: Decodable, Identifiable {
        var id: String { sharedAssetId ?? title ?? UUID().uuidString }
        let sharedAssetId: String?
        let title: String?
        let assetType: String?
        let conditionCode: String?
        let status: String?
        let createdAt: String?
    }

    struct GroupSharedAssetsPayload: Decodable {
        let momentId: String?
        let items: [GroupSharedAssetPayload]
    }

    struct GroupMaintenanceRecordPayload: Decodable, Identifiable {
        var id: String { maintenanceRecordId ?? title ?? UUID().uuidString }
        let maintenanceRecordId: String?
        let sharedAssetId: String?
        let title: String?
        let description: String?
        let status: String?
        let createdAt: String?
    }

    struct GroupMaintenanceRecordsPayload: Decodable {
        let momentId: String?
        let items: [GroupMaintenanceRecordPayload]
    }

    func listSharedAssets(momentId: String) async throws -> GroupSharedAssetsPayload {
        try await authorizedGet(path: "v1/group/moments/\(momentId)/shared-assets")
    }

    func listMaintenanceRecords(momentId: String) async throws -> GroupMaintenanceRecordsPayload {
        try await authorizedGet(path: "v1/group/moments/\(momentId)/maintenance-records")
    }

    func listGroupMemories(momentId: String) async throws -> GroupMemoriesListPayload {
        try await authorizedGet(path: "v1/group/moments/\(momentId)/memories")
    }

    func createBooking(
        momentId: String,
        title: String,
        bookingType: String? = nil,
        referenceCode: String? = nil,
        amount: String? = nil,
        currencyCode: String? = nil,
        startAt: String? = nil,
        endAt: String? = nil,
        bookedAt: String? = nil,
        status: String? = nil,
        bookedByParticipantId: String? = nil,
        paidByParticipantId: String? = nil,
        placeIds: [String]? = nil,
        stays: [BookingStayBody]? = nil,
        flightSegments: [BookingFlightSegmentBody]? = nil,
        linkExpense: Bool? = nil,
        splitStrategy: String? = nil,
        splitInputs: [GroupSplitInput]? = nil,
        equalSplit: Bool? = nil,
        splitParticipantIds: [String]? = nil,
        attachmentUploadIds: [String]? = nil,
        asDraft: Bool? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CollabIdResult {
        struct Body: Encodable {
            let title: String
            let bookingType: String?
            let referenceCode: String?
            let amount: String?
            let currencyCode: String?
            let startAt: String?
            let endAt: String?
            let bookedAt: String?
            let status: String?
            let bookedByParticipantId: String?
            let paidByParticipantId: String?
            let placeIds: [String]?
            let stays: [BookingStayBody]?
            let flightSegments: [BookingFlightSegmentBody]?
            let linkExpense: Bool?
            let splitStrategy: String?
            let splitInputs: [GroupSplitInput]?
            let equalSplit: Bool?
            let splitParticipantIds: [String]?
            let attachmentUploadIds: [String]?
            let asDraft: Bool?
        }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/bookings",
            body: Body(
                title: title,
                bookingType: bookingType,
                referenceCode: referenceCode,
                amount: amount,
                currencyCode: currencyCode,
                startAt: startAt,
                endAt: endAt,
                bookedAt: bookedAt,
                status: status,
                bookedByParticipantId: bookedByParticipantId,
                paidByParticipantId: paidByParticipantId,
                placeIds: placeIds,
                stays: stays,
                flightSegments: flightSegments,
                linkExpense: linkExpense,
                splitStrategy: splitStrategy,
                splitInputs: splitInputs,
                equalSplit: equalSplit,
                splitParticipantIds: splitParticipantIds,
                attachmentUploadIds: attachmentUploadIds,
                asDraft: asDraft
            ),
            idempotencyKey: idempotencyKey
        )
    }

    struct BookingStayBody: Encodable {
        let hotelName: String
        let referenceCode: String?
        let amount: String?
        let currencyCode: String?
        let startAt: String?
        let endAt: String?
    }

    struct BookingFlightSegmentBody: Encodable {
        let legLabel: String?
        let airline: String?
        let flightNumber: String?
        let originCode: String?
        let destinationCode: String?
        let seatClass: String?
        let seatNumber: String?
        let departAt: String?
        let arriveAt: String?
    }

    /// Upload media for booking attachment; returns completed uploadId.
    func uploadBookingMedia(
        momentId: String,
        bytes: Data,
        contentType: String = "application/octet-stream"
    ) async throws -> String {
        struct IntentBody: Encodable {
            let contentType: String
            let byteSize: Int
            let scopeType: String
            let scopeId: String
        }
        struct CompleteBody: Encodable {
            let storageKey: String
        }
        let intent: MediaUploadIntentResult = try await authorizedPost(
            path: "v1/media/uploads",
            body: IntentBody(contentType: contentType, byteSize: bytes.count, scopeType: "MOMENT", scopeId: momentId),
            idempotencyKey: UUID().uuidString
        )
        guard let storageKey = intent.storageKey else {
            throw URLError(.badServerResponse)
        }
        try await putBytesToSignedUrl(signedUrl: intent.signedUrl, bytes: bytes, contentType: contentType)
        let _: MediaUploadCompleteResult = try await authorizedPost(
            path: "v1/media/uploads/\(intent.uploadId)/complete",
            body: CompleteBody(storageKey: storageKey),
            idempotencyKey: UUID().uuidString
        )
        return intent.uploadId
    }

    func createPoll(momentId: String, question: String, options: [String], closesAt: String? = nil, pollType: String? = nil, asDraft: Bool? = nil, idempotencyKey: String = UUID().uuidString) async throws -> CollabIdResult {
        struct Body: Encodable { let question: String; let options: [String]; let closesAt: String?; let pollType: String?; let asDraft: Bool? }
        return try await authorizedPost(path: "v1/moments/\(momentId)/polls", body: Body(question: question, options: options, closesAt: closesAt, pollType: pollType, asDraft: asDraft), idempotencyKey: idempotencyKey)
    }

    func postGroupUpdate(
        momentId: String,
        message: String,
        notifyMembers: Bool = true,
        urgencyCode: String = "NORMAL",
        asDraft: Bool? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CollabIdResult {
        struct Body: Encodable {
            let message: String
            let notifyMembers: Bool
            let urgencyCode: String
            let asDraft: Bool?
        }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/updates",
            body: Body(message: message, notifyMembers: notifyMembers, urgencyCode: urgencyCode, asDraft: asDraft),
            idempotencyKey: idempotencyKey
        )
    }

    func createGroupMemory(
        momentId: String,
        title: String,
        capturedAt: String? = nil,
        asDraft: Bool? = nil,
        memoryType: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CollabIdResult {
        struct Body: Encodable {
            let title: String
            let capturedAt: String?
            let asDraft: Bool?
            let memoryType: String?
        }
        return try await authorizedPostOrQueue(
            path: "v1/moments/\(momentId)/memories",
            body: Body(title: title, capturedAt: capturedAt, asDraft: asDraft, memoryType: memoryType),
            idempotencyKey: idempotencyKey,
            momentId: momentId,
            placeholder: CollabIdResult(
                planningItemId: nil,
                bookingId: nil,
                pollId: nil,
                updateId: nil,
                memoryId: OfflineOutbox.localId,
                purchaseItemId: nil,
                residentId: nil,
                sharedAssetId: nil,
                maintenanceRecordId: nil,
                momentId: momentId
            )
        )
    }

    func addGroupParticipant(momentId: String, displayName: String, roleCode: String = "PARTICIPANT", email: String? = nil, phone: String? = nil, idempotencyKey: String = UUID().uuidString) async throws -> CollabIdResult {
        struct Body: Encodable {
            let displayName: String
            let roleCode: String
            let email: String?
            let phone: String?
        }
        struct Result: Decodable {
            let participantId: String
            let momentId: String
        }
        let r: Result = try await authorizedPost(
            path: "v1/moments/\(momentId)/participants",
            body: Body(displayName: displayName, roleCode: roleCode, email: email, phone: phone),
            idempotencyKey: idempotencyKey
        )
        return CollabIdResult(
            planningItemId: nil,
            bookingId: nil,
            pollId: nil,
            updateId: nil,
            memoryId: nil,
            purchaseItemId: nil,
            residentId: nil,
            sharedAssetId: nil,
            maintenanceRecordId: nil,
            momentId: r.momentId
        )
    }

    func createPurchaseItem(momentId: String, label: String, amount: String? = nil, idempotencyKey: String = UUID().uuidString) async throws -> CollabIdResult {
        struct Body: Encodable { let label: String; let amount: String? }
        return try await authorizedPost(path: "v1/moments/\(momentId)/purchase-items", body: Body(label: label, amount: amount), idempotencyKey: idempotencyKey)
    }

    func createDeliveryHandover(
        momentId: String,
        recipientName: String? = nil,
        handoverType: String? = nil,
        scheduledAt: String? = nil,
        address: String? = nil,
        note: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CollabIdResult {
        struct Body: Encodable {
            let recipientName: String?
            let handoverType: String?
            let scheduledAt: String?
            let address: String?
            let note: String?
        }
        struct Result: Decodable { let deliveryHandoverId: String; let momentId: String }
        let r: Result = try await authorizedPost(
            path: "v1/moments/\(momentId)/delivery-handovers",
            body: Body(recipientName: recipientName, handoverType: handoverType, scheduledAt: scheduledAt, address: address, note: note),
            idempotencyKey: idempotencyKey
        )
        return CollabIdResult(
            planningItemId: nil, bookingId: nil, pollId: nil, updateId: nil, memoryId: nil,
            purchaseItemId: nil, residentId: nil, sharedAssetId: nil, maintenanceRecordId: nil,
            momentId: r.momentId
        )
    }

    func createOwnershipRecord(
        momentId: String,
        assetLabel: String? = nil,
        fromOwnerName: String? = nil,
        toParticipantName: String? = nil,
        ownershipShare: Double? = nil,
        ownershipNote: String? = nil,
        effectiveAt: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CollabIdResult {
        struct Body: Encodable {
            let assetLabel: String?
            let fromOwnerName: String?
            let toParticipantName: String?
            let ownershipShare: Double?
            let ownershipNote: String?
            let effectiveAt: String?
        }
        struct Result: Decodable { let ownershipRecordId: String; let momentId: String }
        let r: Result = try await authorizedPost(
            path: "v1/moments/\(momentId)/ownership-records",
            body: Body(
                assetLabel: assetLabel,
                fromOwnerName: fromOwnerName,
                toParticipantName: toParticipantName,
                ownershipShare: ownershipShare,
                ownershipNote: ownershipNote,
                effectiveAt: effectiveAt
            ),
            idempotencyKey: idempotencyKey
        )
        return CollabIdResult(
            planningItemId: nil, bookingId: nil, pollId: nil, updateId: nil, memoryId: nil,
            purchaseItemId: nil, residentId: nil, sharedAssetId: nil, maintenanceRecordId: nil,
            momentId: r.momentId
        )
    }

    func addResident(momentId: String, name: String, roleCode: String? = nil, idempotencyKey: String = UUID().uuidString) async throws -> CollabIdResult {
        struct Body: Encodable { let name: String; let roleCode: String? }
        return try await authorizedPost(path: "v1/moments/\(momentId)/residents", body: Body(name: name, roleCode: roleCode), idempotencyKey: idempotencyKey)
    }

    func createLivingRule(momentId: String, title: String, ruleText: String, idempotencyKey: String = UUID().uuidString) async throws -> CollabIdResult {
        struct Body: Encodable { let title: String; let ruleText: String }
        struct Result: Decodable { let livingRuleId: String; let momentId: String }
        let r: Result = try await authorizedPost(
            path: "v1/moments/\(momentId)/living-rules",
            body: Body(title: title, ruleText: ruleText),
            idempotencyKey: idempotencyKey
        )
        return CollabIdResult(
            planningItemId: nil,
            bookingId: nil,
            pollId: nil,
            updateId: nil,
            memoryId: nil,
            purchaseItemId: nil,
            residentId: nil,
            sharedAssetId: nil,
            maintenanceRecordId: nil,
            momentId: r.momentId
        )
    }

    struct CreateGoalResult: Decodable {
        let goalId: String
        let momentId: String
        let title: String
        let version: Int
    }

    func createGoal(
        momentId: String,
        title: String,
        description: String? = nil,
        targetAt: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateGoalResult {
        struct Body: Encodable {
            let title: String
            let description: String?
            let targetAt: String?
        }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/goals",
            body: Body(title: title, description: description, targetAt: targetAt),
            idempotencyKey: idempotencyKey
        )
    }

    struct CreateTaskResult: Decodable {
        let taskId: String
        let momentId: String
        let title: String
        let version: Int
    }

    func createTask(
        momentId: String,
        title: String,
        description: String? = nil,
        goalId: String? = nil,
        milestoneId: String? = nil,
        dueAt: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateTaskResult {
        struct Body: Encodable {
            let title: String
            let description: String?
            let goalId: String?
            let milestoneId: String?
            let dueAt: String?
        }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/tasks",
            body: Body(
                title: title,
                description: description,
                goalId: goalId,
                milestoneId: milestoneId,
                dueAt: dueAt
            ),
            idempotencyKey: idempotencyKey
        )
    }

    struct ExecuteActionProposalResult: Decodable {
        let status: String
        let executedResourceId: String?
    }

    func executeActionProposal(
        actionProposalId: String,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> ExecuteActionProposalResult {
        struct EmptyBody: Codable {}
        return try await authorizedPost(
            path: "v1/ai/action-proposals/\(actionProposalId)/execute",
            body: EmptyBody(),
            idempotencyKey: idempotencyKey
        )
    }

    func votePoll(pollId: String, pollOptionId: String, idempotencyKey: String = UUID().uuidString) async throws {
        struct Body: Encodable { let pollOptionId: String }
        struct Result: Decodable { let pollId: String }
        let _: Result = try await authorizedPost(path: "v1/polls/\(pollId)/votes", body: Body(pollOptionId: pollOptionId), idempotencyKey: idempotencyKey)
    }

    func closePoll(pollId: String, idempotencyKey: String = UUID().uuidString) async throws {
        struct EmptyBody: Codable {}
        struct Result: Decodable { let pollId: String; let status: String }
        let _: Result = try await authorizedPost(path: "v1/polls/\(pollId)/close", body: EmptyBody(), idempotencyKey: idempotencyKey)
    }

    func createSharedAsset(
        momentId: String,
        title: String,
        assetType: String? = nil,
        conditionCode: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CollabIdResult {
        struct Body: Encodable {
            let title: String
            let assetType: String?
            let conditionCode: String?
        }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/shared-assets",
            body: Body(title: title, assetType: assetType, conditionCode: conditionCode),
            idempotencyKey: idempotencyKey
        )
    }

    func createMaintenanceRecord(
        momentId: String,
        title: String,
        description: String? = nil,
        sharedAssetId: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CollabIdResult {
        struct Body: Encodable {
            let title: String
            let description: String?
            let sharedAssetId: String?
        }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/maintenance-records",
            body: Body(title: title, description: description, sharedAssetId: sharedAssetId),
            idempotencyKey: idempotencyKey
        )
    }

    func createGroupVendor(
        momentId: String,
        vendorName: String,
        vendorType: String? = nil,
        phone: String? = nil,
        email: String? = nil,
        notes: String? = nil,
        quotedPrice: String? = nil,
        statusLabel: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws {
        struct Body: Encodable {
            let vendorName: String
            let vendorType: String?
            let phone: String?
            let email: String?
            let notes: String?
            let quotedPrice: String?
            let statusLabel: String?
        }
        struct Result: Decodable { let vendorId: String?; let momentId: String? }
        let _: Result = try await authorizedPost(
            path: "v1/moments/\(momentId)/vendors",
            body: Body(
                vendorName: vendorName,
                vendorType: vendorType,
                phone: phone,
                email: email,
                notes: notes,
                quotedPrice: quotedPrice,
                statusLabel: statusLabel
            ),
            idempotencyKey: idempotencyKey
        )
    }

    func recordAttendance(
        momentId: String,
        participantId: String,
        attendanceStatus: String,
        note: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws {
        struct Body: Encodable {
            let participantId: String
            let attendanceStatus: String
            let note: String?
        }
        struct Result: Decodable { let attendanceId: String?; let momentId: String? }
        let _: Result = try await authorizedPost(
            path: "v1/moments/\(momentId)/attendance",
            body: Body(participantId: participantId, attendanceStatus: attendanceStatus, note: note),
            idempotencyKey: idempotencyKey
        )
    }

    // MARK: - S4 Business facets + finance

    struct BusinessFinanceTotalsPayload: Decodable {
        let currencyCode: String
        let expenseTotal: String?
        let revenueTotal: String?
        let invoiceOutstandingTotal: String?
    }

    struct BusinessFinancePayload: Decodable {
        let dataQuality: String?
        let totals: [BusinessFinanceTotalsPayload]?
        let snapshotPayload: [String: AnyDecodable]?
    }

    struct BusinessPulsePayload: Decodable {
        let momentId: String?
        let facet: String?
        let title: String?
        let companyId: String?
        let businessFamily: String?
        let status: String?
        let payload: PulseInner?

        struct PulseInner: Decodable {
            let dataQuality: String?
            let attentionCount: Int?
            let activeMomentCount: Int?
            let runwayMonths: String?
            let financialHealthScore: String?
            let widgetPayload: [String: AnyDecodable]?
            let finance: BusinessFinancePayload?
            /// Bundled pulse preview; when present, skip a second /activity GET.
            let activity: [ActivityItemPayload]?
            /// Ops pulse enrichment (BUSINESS_OPERATIONS only).
            let operations: OperationsExtras?

            struct OperationsExtras: Decodable {
                let monthlySpend: String?
                let activeVendorCount: Int?
                let slaCompliancePct: Int?
                let openIssueCount: Int?
                let spendByCategory: [SpendCategorySlice]?
                let needsAttention: [OpsAttentionItem]?
                let sectionQuality: [String: String]?

                struct SpendCategorySlice: Decodable, Identifiable {
                    var id: String { label }
                    let label: String
                    let pct: Int
                }

                struct OpsAttentionItem: Decodable, Identifiable {
                    var id: String { issueId }
                    let title: String
                    let severity: String
                    let issueId: String
                }
            }
        }
    }

    struct BusinessLifePayload: Decodable {
        let momentId: String?
        let facet: String?
        let title: String?
        let companyId: String?
        let businessFamily: String?
        let status: String?
        let payload: LifeInner?

        struct LifeInner: Decodable {
            let dataQuality: String?
            let sections: [String: String]?
            let teamOperationsPayload: [String: AnyDecodable]?
            let runwayPayload: [String: AnyDecodable]?
            let businessOperationsPayload: [String: AnyDecodable]?
            let vendorOperationsPayload: [String: AnyDecodable]?
            let kpis: LifeKpis?
            let modules: LifeModules?
            let signals: [LifeSignal]?
            let activity: [LifeActivity]?
            let journey: [LifeJourney]?
            let trends: LifeTrends?

            struct LifeKpis: Decodable {
                let activeModuleCount: Int?
                let activeMomentCount: Int?
                let runwayMonths: String?
                let financialHealthScore: String?
                let attentionCount: Int?
            }

            struct LifeModuleCard: Decodable {
                let active: Bool?
                let statusLabel: String?
                let runwayMonths: String?
                let score: String?
                let revenueMomPct: Int?
                let expenseMomPct: Int?
            }

            struct LifeModules: Decodable {
                let teamOperations: LifeModuleCard?
                let runway: LifeModuleCard?
                let businessOperations: LifeModuleCard?
                let vendorOperations: LifeModuleCard?
            }

            struct LifeSignal: Decodable, Identifiable {
                var id: String { signalId }
                let signalId: String
                let signalType: String?
                let title: String
                let family: String?
                let statusLabel: String?
                let severity: String?
                let metricValue: AnyDecodable?
            }

            struct LifeActivity: Decodable, Identifiable {
                var id: String { "\(activityCode)-\(occurredAt)-\(title)" }
                let activityCode: String
                let title: String
                let occurredAt: String
                let family: String?
                let description: String?
            }

            struct LifeJourney: Decodable, Identifiable {
                var id: String { "\(familyCode)-\(createdAt)" }
                let familyCode: String
                let family: String?
                let title: String
                let createdAt: String
            }

            struct LifeTrendPoint: Decodable, Identifiable {
                var id: String { month }
                let month: String
                let financialHealthScore: Int?
                let teamScore: Int?
                let runwayScore: Int?
                let opsScore: Int?
            }

            struct LifeTrends: Decodable {
                let status: String?
                let series: [LifeTrendPoint]?
            }
        }
    }

    struct BusinessWeeklyReportPayload: Decodable {
        let title: String?
        let sections: [BusinessWeeklyReportSection]?
        let generatedAt: String?
        let period: String?
        let note: String?

        struct BusinessWeeklyReportSection: Decodable, Identifiable {
            var id: String { heading ?? UUID().uuidString }
            let heading: String?
            let items: [String]?
        }
    }

    struct BusinessShareLinkPayload: Decodable {
        let shareUrl: String?
        let shareToken: String?
        let expiresAt: String?
        let note: String?
    }

    struct BusinessMemoryPayload: Decodable {
        let momentId: String?
        let facet: String?
        let title: String?
        let companyId: String?
        let businessFamily: String?
        let status: String?
        let payload: MemoryInner?

        struct MemoryInner: Decodable {
            let dataQuality: String?
            let items: [BusinessMemoryItem]?
            let memoryCount: Int?

            struct BusinessMemoryItem: Decodable, Identifiable {
                var id: String { memoryId ?? title ?? "memory" }
                let memoryId: String?
                let title: String?
                let body: String?
                let occurredAt: String?
                let memoryType: String?
                let businessFamily: String?
            }
        }
    }

    struct BusinessFinanceFacetPayload: Decodable {
        let momentId: String?
        let facet: String?
        let title: String?
        let companyId: String?
        let businessFamily: String?
        let status: String?
        let payload: BusinessFinancePayload?
    }

    struct BusinessActionsPayload: Decodable {
        let momentId: String?
        let companyId: String?
        let businessFamily: String?
        let availableActions: [BusinessActionItem]?

        struct BusinessActionItem: Decodable {
            let actionCode: String
            let label: String?
            let enabled: Bool?
        }
    }

    struct CompanyMemberPayload: Decodable, Identifiable {
        var id: String { membershipId }
        let membershipId: String
        let userId: String
        let membershipType: String
        let operatingRole: String?
        let status: String
        let displayName: String?
        /// Caller's own membership (backend CM-18); nil on older servers.
        var isSelf: Bool? = nil
    }

    struct CompanyMembersPayload: Decodable {
        let companyId: String?
        let members: [CompanyMemberPayload]
    }

    struct CreateBusinessExpenseResult: Decodable {
        let expenseId: String
        let momentId: String
        let companyId: String?
        let amount: String
        let currencyCode: String
        let categoryCode: String?
        let status: String
        let approvalRequestId: String?
        let version: Int?
        let paidBy: String?
        let effectiveAt: String?
        let receiptUploadId: String?

        var isDraft: Bool { status.uppercased() == "DRAFT" }
        var isPosted: Bool { status.uppercased() == "POSTED" }
    }

    struct CreateBusinessRevenueResult: Decodable {
        let revenueId: String
        let companyId: String?
        let amount: String
        let currencyCode: String
        let status: String
    }

    struct CreateBusinessInvoiceResult: Decodable {
        let invoiceId: String
        let companyId: String?
        let invoiceNumber: String
        let subtotalAmount: String?
        let taxAmount: String?
        let totalAmount: String?
        let status: String
    }

    struct DecideApprovalResult: Decodable {
        let approvalRequestId: String
        let decision: String
        let expenseId: String?
        let expenseStatus: String?
    }

    struct AddCompanyMemberResult: Decodable {
        let membershipId: String
        let companyId: String
        let userId: String
        let membershipType: String
        let status: String
    }

    struct UpdateCompanyMemberRoleResult: Decodable {
        let companyId: String
        let membershipId: String
        let userId: String
        let membershipType: String
        let operatingRole: String
        let status: String
    }

    struct BusinessInvoiceLineInput: Encodable {
        let description: String
        let quantity: String
        let unitPrice: String
        let taxAmount: String?
    }

    struct ForecastLineInput: Encodable {
        let lineLabel: String
        let amount: String
        let currencyCode: String?
        let periodLabel: String?
    }

    struct BusinessCapacityPayload: Decodable {
        let capacityPct: Int?
        let note: String?
    }

    struct BusinessWorkloadDepartmentPayload: Decodable {
        let name: String
        let count: Int
    }

    struct BusinessWorkloadPayload: Decodable {
        let byDepartment: [BusinessWorkloadDepartmentPayload]
        let note: String?

        init(from decoder: Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            byDepartment = try c.decodeIfPresent([BusinessWorkloadDepartmentPayload].self, forKey: .byDepartment) ?? []
            note = try c.decodeIfPresent(String.self, forKey: .note)
        }

        private enum CodingKeys: String, CodingKey {
            case byDepartment
            case note
        }
    }

    func getBusinessCapacity(momentId: String) async throws -> BusinessCapacityPayload {
        try await authorizedGet(path: "v1/business/moments/\(momentId)/capacity")
    }

    func getBusinessWorkload(momentId: String) async throws -> BusinessWorkloadPayload {
        try await authorizedGet(path: "v1/business/moments/\(momentId)/workload")
    }

    func getOperatingMoment(
        momentId: String,
        period: String? = nil,
        status: String? = nil,
        from: String? = nil,
        to: String? = nil
    ) async throws -> OperatingProjectionPayload {
        var query: [String: String] = [:]
        if let period, !period.isEmpty { query["period"] = period }
        if let status, !status.isEmpty { query["status"] = status }
        if let from, !from.isEmpty { query["from"] = from }
        if let to, !to.isEmpty { query["to"] = to }
        return try await authorizedGet(
            path: "v1/business/moments/\(momentId)/operating",
            query: query
        )
    }

    /// Callers: OperatingMomentHubView.reload — P4 GET /widgets.
    func getBusinessMomentWidgets(
        momentId: String,
        period: String? = nil,
        from: String? = nil,
        to: String? = nil
    ) async throws -> WidgetsProjectionPayload {
        var query: [String: String] = [:]
        if let period, !period.isEmpty { query["period"] = period }
        if let from, !from.isEmpty { query["from"] = from }
        if let to, !to.isEmpty { query["to"] = to }
        return try await authorizedGet(
            path: "v1/business/moments/\(momentId)/widgets",
            query: query
        )
    }

    func getBusinessMomentWidgetSources(
        momentId: String,
        widgetId: String,
        period: String? = nil,
        status: String? = nil,
        from: String? = nil,
        to: String? = nil
    ) async throws -> WidgetSourcesPayload {
        // `period` this_month | last_month | custom (+ from/to); `status` all | open | done | overdue | settled.
        var query: [String: String] = [:]
        if let period, !period.isEmpty { query["period"] = period }
        if let status, !status.isEmpty { query["status"] = status }
        if let from, !from.isEmpty { query["from"] = from }
        if let to, !to.isEmpty { query["to"] = to }
        if query.isEmpty {
            return try await authorizedGet(
                path: "v1/business/moments/\(momentId)/widgets/\(widgetId)/sources"
            )
        }
        return try await authorizedGet(
            path: "v1/business/moments/\(momentId)/widgets/\(widgetId)/sources",
            query: query
        )
    }

    /// Advisory HSN / SAC chapter search (`GET /business/gst/hsn`).
    func searchHsn(query: String = "", limit: Int = 25) async throws -> HsnLookupResponsePayload {
        var q: [String: String] = ["limit": String(max(1, min(100, limit)))]
        let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
        if !trimmed.isEmpty { q["q"] = trimmed }
        return try await authorizedGet(path: "v1/business/gst/hsn", query: q)
    }

    // MARK: - Operating masters + price lists (V099)

    func listOperatingMasters(
        companyId: String,
        kind: String? = nil,
        search: String? = nil,
        momentId: String? = nil,
        momentIdExact: Bool = false,
        includeArchived: Bool = false
    ) async throws -> OperatingMasterListPayload {
        var query: [String: String] = [:]
        if let kind, !kind.isEmpty { query["kind"] = kind }
        if let search, !search.isEmpty { query["search"] = search }
        if let momentId, !momentId.isEmpty { query["momentId"] = momentId }
        if momentIdExact { query["momentIdExact"] = "true" }
        if includeArchived { query["includeArchived"] = "true" }
        return try await authorizedGet(path: "v1/companies/\(companyId)/operating-masters", query: query)
    }

    func createOperatingMaster(
        companyId: String,
        body: OperatingMasterCreateBody,
        idempotencyKey: String
    ) async throws -> OperatingMasterPayload {
        do {
            return try await authorizedPost(
                path: "v1/companies/\(companyId)/operating-masters",
                body: body,
                idempotencyKey: idempotencyKey
            )
        } catch let error as APIErrorKind {
            // Production (api.momentra.tech) still uses a create schema that rejects `status`.
            // The column and PATCH already accept it; retry once without the key so Save SKU
            // works until that schema is deployed. Defaults to ACTIVE server-side.
            if case .validation(let message) = error,
               body.status != nil,
               ApiValidationMessage.unrecognizedKeys(message).contains("status") {
                var stripped = body
                stripped.status = nil
                return try await authorizedPost(
                    path: "v1/companies/\(companyId)/operating-masters",
                    body: stripped,
                    idempotencyKey: UUID().uuidString
                )
            }
            throw error
        }
    }

    func updateOperatingMaster(
        companyId: String,
        masterId: String,
        body: OperatingMasterUpdateBody,
        idempotencyKey: String
    ) async throws -> OperatingMasterPayload {
        try await authorizedPatch(
            path: "v1/companies/\(companyId)/operating-masters/\(masterId)",
            body: body,
            idempotencyKey: idempotencyKey
        )
    }

    func archiveOperatingMaster(
        companyId: String,
        masterId: String,
        expectedVersion: Int,
        idempotencyKey: String
    ) async throws -> OperatingMasterPayload {
        struct Body: Encodable { let expectedVersion: Int }
        return try await authorizedDelete(
            path: "v1/companies/\(companyId)/operating-masters/\(masterId)",
            body: Body(expectedVersion: expectedVersion),
            idempotencyKey: idempotencyKey
        )
    }

    func listOperatingPriceLists(
        companyId: String,
        momentId: String? = nil,
        includeArchived: Bool = false
    ) async throws -> OperatingPriceListListPayload {
        var query: [String: String] = [:]
        if let momentId, !momentId.isEmpty { query["momentId"] = momentId }
        if includeArchived { query["includeArchived"] = "true" }
        return try await authorizedGet(path: "v1/companies/\(companyId)/operating-price-lists", query: query)
    }

    func createOperatingPriceList(
        companyId: String,
        body: OperatingPriceListCreateBody,
        idempotencyKey: String
    ) async throws -> OperatingPriceListPayload {
        try await authorizedPost(
            path: "v1/companies/\(companyId)/operating-price-lists",
            body: body,
            idempotencyKey: idempotencyKey
        )
    }

    /// Structured reprint read — `TRD-QA-REPRINT` / `DST-QA-REPRINT`. Nothing is posted.
    func getOperatingDocument(
        momentId: String,
        eventId: String,
        kind: String
    ) async throws -> OperatingDocumentPayload {
        try await authorizedGet(
            path: "v1/business/moments/\(momentId)/operating-events/\(eventId)/document",
            query: ["kind": kind]
        )
    }

    /// `APPROVED` | `REJECTED` | `CHANGES_REQUESTED` (+ reason). Pass a draft-scoped key so a
    /// retry of the same decision dedupes server-side; omitted keys keep the old per-call UUID.
    func decideOperatingEvent(
        momentId: String,
        eventId: String,
        decision: String,
        reason: String? = nil,
        idempotencyKey: String? = nil
    ) async throws -> RecordOperatingEventResult {
        struct Body: Encodable { let decision: String; let reason: String? }
        return try await authorizedPost(
            path: "v1/business/moments/\(momentId)/operating-events/\(eventId)/decision",
            body: Body(decision: decision, reason: reason?.trimmingCharacters(in: .whitespacesAndNewlines).nilIfBlankMkt),
            idempotencyKey: idempotencyKey ?? UUID().uuidString
        )
    }

    /// Backend `occurredAt` is `z.string().datetime({ offset: true })` — needs `Z` or `±HH:MM`.
    /// UI often stores `yyyy-MM-dd`; `ISO8601DateFormatter` may emit `+0530` (no colon) which Zod rejects.
    static func normalizeOperatingOccurredAt(_ raw: String?) -> String? {
        let trimmed = (raw ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return nil }

        if trimmed.contains("T") {
            if trimmed.hasSuffix("Z")
                || trimmed.range(of: #"[+-]\d{2}:\d{2}$"#, options: .regularExpression) != nil {
                return trimmed
            }
            // `+0530` / `-0530` → insert colon for Zod.
            if let m = trimmed.range(of: #"[+-]\d{4}$"#, options: .regularExpression) {
                var s = trimmed
                let i = s.index(m.lowerBound, offsetBy: 3)
                s.insert(":", at: i)
                return s
            }
            return trimmed + "Z"
        }

        let day = String(trimmed.prefix(10))
        guard day.count == 10,
              day.range(of: #"^\d{4}-\d{2}-\d{2}$"#, options: .regularExpression) != nil
        else { return nil }

        let dayFmt = DateFormatter()
        dayFmt.calendar = Calendar(identifier: .gregorian)
        dayFmt.locale = Locale(identifier: "en_US_POSIX")
        dayFmt.timeZone = TimeZone.current
        dayFmt.dateFormat = "yyyy-MM-dd"
        if day == dayFmt.string(from: Date()) { return nil }
        guard let date = dayFmt.date(from: day) else { return nil }

        let out = DateFormatter()
        out.calendar = Calendar(identifier: .gregorian)
        out.locale = Locale(identifier: "en_US_POSIX")
        out.timeZone = TimeZone.current
        out.dateFormat = "yyyy-MM-dd'T'HH:mm:ssXXX"
        return out.string(from: Calendar.current.startOfDay(for: date))
    }

    func recordOperatingEvent(
        momentId: String,
        eventType: String,
        title: String,
        amount: String?,
        note: String? = nil,
        channelName: String? = nil,
        counterpartyName: String? = nil,
        paymentStatus: String? = nil,
        paymentState: String? = nil,
        occurredAt: String? = nil,
        parentEventId: String? = nil,
        quantity: String? = nil,
        unit: String? = nil,
        itemName: String? = nil,
        unitPrice: String? = nil,
        masterKind: String? = nil,
        masterId: String? = nil,
        conversionToBase: String? = nil,
        revisesEventId: String? = nil,
        dueAt: String? = nil,
        contract: OperatingContractInput? = nil,
        lineItems: [(itemName: String, quantity: String?, unit: String?, unitPrice: String?, masterId: String?, taxMode: String?, gstRate: String?)]? = nil,
        lines: [OperatingLineInput]? = nil,
        reportingMode: String? = nil,
        metricCode: String? = nil,
        budgetCategory: String? = nil,
        activityStatus: String? = nil,
        attributedSales: String? = nil,
        revisionKind: String? = nil,
        rejectedQuantity: String? = nil,
        costBasis: String? = nil,
        overlapDeduped: Bool? = nil,
        creativeVersion: String? = nil,
        resultSource: String? = nil,
        idempotencyKey: String? = nil,
        effectiveFrom: String? = nil,
        periodStart: String? = nil,
        periodEnd: String? = nil,
        supersedesEventId: String? = nil,
        masterGstApplicable: String? = nil,
        masterGstClassification: String? = nil,
        masterGstRate: String? = nil,
        masterPriceIncludesGst: String? = nil,
        masterSalePriceIncludesGst: String? = nil,
        masterPurchasePriceIncludesGst: String? = nil,
        masterGstEffectiveFrom: String? = nil,
        masterHsn: String? = nil,
        masterSellPrice: String? = nil,
        masterPurchasePrice: String? = nil,
        masterGstRegistration: String? = nil,
        masterBusinessState: String? = nil,
        masterBillingState: String? = nil,
        masterDeliveryState: String? = nil,
        masterGstin: String? = nil,
        evidenceUrl: String? = nil,
        expectedVersion: Int? = nil
    ) async throws -> RecordOperatingEventResult {
        struct Line: Encodable {
            let itemName: String
            let quantity: String?
            let unit: String?
            let unitPrice: String?
            let masterId: String?
            let taxMode: String?
            let gstRate: String?
            let tracked: Bool?
        }
        struct Master: Encodable {
            let masterId: String?
            let kind: String
            let name: String
            let unit: String?
            let conversionToBase: String?
            let sellPrice: String?
            let purchasePrice: String?
            let gstApplicable: String?
            let gstClassification: String?
            let gstRate: String?
            let priceIncludesGst: String?
            let salePriceIncludesGst: String?
            let purchasePriceIncludesGst: String?
            let gstEffectiveFrom: String?
            let hsn: String?
            let gstRegistration: String?
            let businessState: String?
            let billingState: String?
            let deliveryState: String?
            let gstin: String?
        }
        struct Body: Encodable {
            let eventType: String
            let title: String
            let amount: String?
            let note: String?
            let channelName: String?
            let counterpartyName: String?
            let paymentStatus: String?
            let paymentState: String?
            let occurredAt: String?
            let parentEventId: String?
            let quantity: String?
            let unit: String?
            let lines: [Line]?
            let master: Master?
            let dueAt: String?
            let contract: OperatingContractInput?
            let reportingMode: String?
            let metricCode: String?
            let budgetCategory: String?
            let activityStatus: String?
            let attributedSales: String?
            let revisionKind: String?
            let rejectedQuantity: String?
            let costBasis: String?
            let overlapDeduped: Bool?
            let creativeVersion: String?
            let resultSource: String?
            let idempotencyKey: String?
            let effectiveFrom: String?
            let periodStart: String?
            let periodEnd: String?
            let supersedesEventId: String?
            let evidenceUrl: String?
            /// Optimistic concurrency on a PATCH (409 when the row moved on).
            let expectedVersion: Int?
        }
        func wireLineAmount(_ raw: String?) -> String? {
            let plain = BusinessSetupAmountFormatting.plainAmount(raw ?? "")
                .trimmingCharacters(in: .whitespacesAndNewlines)
            return plain.isEmpty ? nil : plain
        }
        func encodeLine(_ itemName: String, quantity: String?, unit: String?, unitPrice: String?, masterId: String?, taxMode: String?, gstRate: String?, tracked: Bool?) -> Line? {
            let name = itemName.trimmingCharacters(in: .whitespaces)
            guard !name.isEmpty else { return nil }
            let tax = taxMode?.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
            let wireTax = (tax == "INCLUSIVE" || tax == "EXCLUSIVE") ? tax : nil
            return Line(
                itemName: name,
                quantity: wireLineAmount(quantity) ?? quantity,
                unit: unit,
                unitPrice: wireLineAmount(unitPrice),
                masterId: masterId,
                taxMode: wireTax,
                gstRate: wireTax == nil ? nil : wireLineAmount(gstRate),
                tracked: tracked
            )
        }
        let fromTyped = (lines ?? []).compactMap {
            encodeLine($0.itemName, quantity: $0.quantity, unit: $0.unit, unitPrice: $0.unitPrice, masterId: $0.masterId, taxMode: $0.taxMode, gstRate: $0.gstRate, tracked: $0.tracked)
        }
        let fromItems = (lineItems ?? []).compactMap {
            encodeLine($0.itemName, quantity: $0.quantity, unit: $0.unit, unitPrice: $0.unitPrice, masterId: $0.masterId, taxMode: $0.taxMode, gstRate: $0.gstRate, tracked: nil)
        }
        let encodedLines: [Line]? = {
            if !fromTyped.isEmpty { return fromTyped }
            if !fromItems.isEmpty { return fromItems }
            if let itemName, !itemName.trimmingCharacters(in: .whitespaces).isEmpty {
                return [Line(
                    itemName: itemName.trimmingCharacters(in: .whitespaces),
                    quantity: quantity,
                    unit: unit,
                    unitPrice: unitPrice,
                    masterId: nil,
                    taxMode: nil,
                    gstRate: nil,
                    tracked: nil
                )]
            }
            return nil
        }()
        let master = masterKind?.isEmpty == false
            ? Master(
                masterId: masterId,
                kind: masterKind!,
                name: title,
                unit: unit,
                conversionToBase: conversionToBase,
                sellPrice: masterSellPrice,
                purchasePrice: masterPurchasePrice,
                gstApplicable: masterGstApplicable,
                gstClassification: masterGstClassification,
                gstRate: masterGstRate,
                priceIncludesGst: masterPriceIncludesGst,
                salePriceIncludesGst: masterSalePriceIncludesGst,
                purchasePriceIncludesGst: masterPurchasePriceIncludesGst,
                gstEffectiveFrom: masterGstEffectiveFrom,
                hsn: masterHsn,
                gstRegistration: masterGstRegistration,
                businessState: masterBusinessState,
                billingState: masterBillingState,
                deliveryState: masterDeliveryState,
                gstin: masterGstin
            )
            : nil
        let body = Body(
            eventType: eventType,
            title: title,
            amount: amount,
            note: note,
            channelName: channelName,
            counterpartyName: counterpartyName,
            paymentStatus: paymentStatus,
            paymentState: paymentState,
            occurredAt: Self.normalizeOperatingOccurredAt(occurredAt),
            parentEventId: parentEventId,
            quantity: quantity,
            unit: unit,
            lines: encodedLines,
            master: master,
            dueAt: dueAt,
            contract: contract,
            reportingMode: reportingMode,
            metricCode: metricCode,
            budgetCategory: budgetCategory,
            activityStatus: activityStatus,
            attributedSales: attributedSales,
            revisionKind: revisionKind,
            rejectedQuantity: rejectedQuantity,
            costBasis: costBasis,
            overlapDeduped: overlapDeduped,
            creativeVersion: creativeVersion,
            resultSource: resultSource,
            idempotencyKey: idempotencyKey,
            effectiveFrom: effectiveFrom,
            periodStart: periodStart,
            periodEnd: periodEnd,
            supersedesEventId: supersedesEventId,
            evidenceUrl: evidenceUrl,
            expectedVersion: (revisesEventId?.isEmpty == false) ? expectedVersion : nil
        )
        if let revisesEventId, !revisesEventId.isEmpty {
            return try await authorizedPatch(
                path: "v1/business/moments/\(momentId)/operating-events/\(revisesEventId)",
                body: body,
                idempotencyKey: idempotencyKey ?? UUID().uuidString
            )
        }
        // Draft-scoped key: a retry of the same Quick Add draft reuses the key so the
        // backend dedupes instead of double-posting (DST-QA validation/permission retry).
        return try await authorizedPost(
            path: "v1/business/moments/\(momentId)/operating-events",
            body: body,
            idempotencyKey: idempotencyKey ?? UUID().uuidString
        )
    }

    /// Manufacturing writes: the request is already the exact wire body (see `ManufacturingPayload`).
    /// PATCHes when `request.revisesEventId` is set; otherwise POSTs a new event.
    func recordManufacturingEvent(
        momentId: String,
        request: ManufacturingWriteRequest,
        idempotencyKey: String? = nil
    ) async throws -> RecordOperatingEventResult {
        var body = request
        body.occurredAt = Self.normalizeOperatingOccurredAt(request.occurredAt)
        if let target = request.revisesEventId, !target.isEmpty {
            return try await authorizedPatch(
                path: "v1/business/moments/\(momentId)/operating-events/\(target)",
                body: body,
                idempotencyKey: idempotencyKey ?? UUID().uuidString
            )
        }
        return try await authorizedPost(
            path: "v1/business/moments/\(momentId)/operating-events",
            body: body,
            idempotencyKey: idempotencyKey ?? UUID().uuidString
        )
    }

    func getBusinessPulse(momentId: String) async throws -> BusinessPulsePayload {
        try await authorizedGet(path: "v1/business/moments/\(momentId)/pulse")
    }

    func getBusinessLife(momentId: String) async throws -> BusinessLifePayload {
        try await authorizedGet(path: "v1/business/moments/\(momentId)/life")
    }

    func getBusinessWeeklyReport(momentId: String, period: String = "7d") async throws -> BusinessWeeklyReportPayload {
        try await authorizedGet(
            path: "v1/business/moments/\(momentId)/weekly-report",
            query: ["period": period]
        )
    }

    func createBusinessShareLink(momentId: String) async throws -> BusinessShareLinkPayload {
        struct EmptyBody: Codable {}
        return try await authorizedPost(
            path: "v1/business/moments/\(momentId)/share-link",
            body: EmptyBody(),
            idempotencyKey: UUID().uuidString
        )
    }

    func getBusinessMemory(momentId: String) async throws -> BusinessMemoryPayload {
        try await authorizedGet(path: "v1/business/moments/\(momentId)/memory")
    }

    func getBusinessFinance(momentId: String) async throws -> BusinessFinanceFacetPayload {
        try await authorizedGet(path: "v1/business/moments/\(momentId)/finance")
    }

    func getBusinessActions(momentId: String) async throws -> BusinessActionsPayload {
        try await authorizedGet(path: "v1/business/moments/\(momentId)/actions")
    }

    struct BusinessProjectionPayload: Decodable {
        let momentId: String?
        let payload: AnyDecodable?
        let items: [AnyDecodable]?
    }

    func getBusinessMomDeltas(momentId: String) async throws -> BusinessProjectionPayload {
        try await authorizedGet(path: "v1/business/moments/\(momentId)/mom-deltas")
    }

    func getBusinessProgressSnapshot(momentId: String) async throws -> BusinessProjectionPayload {
        try await authorizedGet(path: "v1/business/moments/\(momentId)/progress-snapshot")
    }

    struct BusinessRosterBody: Decodable {
        let members: [Member]
        struct Member: Decodable {
            let userId: String?
            let displayName: String?
        }
    }

    struct BusinessIssueListBody: Decodable {
        let items: [Item]
        struct Item: Decodable {
            let issueId: String
            let title: String
            let status: String?
        }
    }

    struct BusinessApprovalListBody: Decodable {
        let items: [Item]
        struct Item: Decodable {
            let approvalRequestId: String
            let title: String?
            let status: String?
        }
    }

    func getBusinessRoster(momentId: String) async throws -> BusinessRosterBody {
        let body: BusinessRosterBody =
            try await authorizedGet(path: "v1/business/moments/\(momentId)/roster")
        WidgetSnapshotManager.writeBusinessRoster(
            momentId: momentId,
            payload: BusinessRosterWidgetSnapshot(
                members: body.members.map {
                    BusinessRosterWidgetSnapshot.RosterMember(
                        displayName: $0.displayName,
                        membershipType: nil
                    )
                },
                updatedAt: Date().timeIntervalSince1970
            )
        )
        return body
    }

    func listBusinessExpenses(momentId: String) async throws -> BusinessProjectionPayload {
        try await authorizedGet(path: "v1/business/moments/\(momentId)/expenses")
    }

    func listBusinessRevenues(momentId: String) async throws -> BusinessProjectionPayload {
        try await authorizedGet(path: "v1/business/moments/\(momentId)/revenues")
    }

    func listBusinessInvoices(momentId: String) async throws -> BusinessProjectionPayload {
        try await authorizedGet(path: "v1/business/moments/\(momentId)/invoices")
    }

    func listBusinessIssues(momentId: String) async throws -> BusinessIssueListBody {
        try await authorizedGet(path: "v1/business/moments/\(momentId)/issues")
    }

    func listBusinessImprovements(momentId: String) async throws -> BusinessProjectionPayload {
        try await authorizedGet(path: "v1/business/moments/\(momentId)/improvements")
    }

    func listBusinessUpdates(momentId: String) async throws -> BusinessProjectionPayload {
        try await authorizedGet(path: "v1/business/moments/\(momentId)/updates")
    }

    func listBusinessApprovals(momentId: String) async throws -> BusinessApprovalListBody {
        try await authorizedGet(path: "v1/business/moments/\(momentId)/approvals")
    }

    func listBusinessMemories(momentId: String) async throws -> BusinessProjectionPayload {
        try await authorizedGet(path: "v1/business/moments/\(momentId)/memories")
    }

    func listBusinessActivity(momentId: String, limit: Int = 20) async throws -> [ActivityItemPayload] {
        try await listBusinessActivityPage(momentId: momentId, limit: limit).items
    }

    func listBusinessActivityPage(
        momentId: String,
        cursor: String? = nil,
        limit: Int = 20
    ) async throws -> ActivityPagePayload {
        var query: [String: String] = ["limit": String(limit)]
        if let cursor, !cursor.isEmpty { query["cursor"] = cursor }
        let page: CursorPagePayload<ActivityItemPayload> =
            try await authorizedGet(
                path: "v1/business/moments/\(momentId)/activity",
                query: query
            )
        return ActivityPagePayload(items: page.items, nextCursor: page.nextCursor)
    }

    struct BusinessTimelineItem: Decodable, Identifiable {
        var id: String { eventId }
        let eventId: String
        let eventType: String
        let title: String
        let category: String
        let description: String?
        let occurredAt: String
    }

    struct BusinessTimelineKpis: Decodable {
        let spendEvents: Int?
        let issueCount: Int?
        let highPriorityIssues: Int?
        let updateCount: Int?
        let activeContracts: Int?
        let vendorCount: Int?
    }

    struct BusinessTimelinePayload: Decodable {
        let momentId: String
        let companyId: String
        let items: [BusinessTimelineItem]
        let kpis: BusinessTimelineKpis?
    }

    func getBusinessMomentTimeline(momentId: String, limit: Int = 50) async throws -> BusinessTimelinePayload {
        try await authorizedGet(
            path: "v1/business/moments/\(momentId)/moments",
            query: ["limit": String(limit)]
        )
    }

    func createBusinessMemory(
        momentId: String,
        title: String,
        body: String? = nil,
        memoryType: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> BusinessCreateMemoryResult {
        struct Body: Encodable {
            let title: String
            let body: String?
            let memoryType: String?
        }
        return try await authorizedPostOrQueue(
            path: "v1/business/moments/\(momentId)/memories",
            body: Body(title: title, body: body, memoryType: memoryType),
            idempotencyKey: idempotencyKey,
            momentId: momentId,
            placeholder: BusinessCreateMemoryResult(
                memoryId: OfflineOutbox.localId,
                momentId: momentId,
                title: title
            )
        )
    }

    struct BusinessCreateMemoryResult: Decodable {
        let memoryId: String
        let momentId: String
        let title: String
    }

    func createBusinessExpense(
        momentId: String,
        amount: String,
        currencyCode: String,
        description: String? = nil,
        merchantName: String? = nil,
        categoryCode: String? = nil,
        vendorId: String? = nil,
        paidBy: String? = nil,
        effectiveAt: String? = nil,
        receiptUploadId: String? = nil,
        paymentMethodCode: String? = nil,
        taxNote: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateBusinessExpenseResult {
        struct Body: Encodable {
            let amount: String
            let currencyCode: String
            let description: String?
            let merchantName: String?
            let categoryCode: String?
            let vendorId: String?
            let paidBy: String?
            let effectiveAt: String?
            let receiptUploadId: String?
            let paymentMethodCode: String?
            let taxNote: String?
        }
        return try await authorizedPostOrQueue(
            path: "v1/moments/\(momentId)/business-expenses",
            body: Body(
                amount: amount,
                currencyCode: currencyCode,
                description: description,
                merchantName: merchantName,
                categoryCode: categoryCode,
                vendorId: vendorId,
                paidBy: paidBy,
                effectiveAt: effectiveAt,
                receiptUploadId: receiptUploadId,
                paymentMethodCode: paymentMethodCode,
                taxNote: taxNote
            ),
            idempotencyKey: idempotencyKey,
            momentId: momentId,
            placeholder: CreateBusinessExpenseResult(
                expenseId: OfflineOutbox.localId,
                momentId: momentId,
                companyId: nil,
                amount: amount,
                currencyCode: currencyCode,
                categoryCode: categoryCode,
                status: "QUEUED",
                approvalRequestId: nil,
                version: 0,
                paidBy: paidBy,
                effectiveAt: effectiveAt,
                receiptUploadId: nil
            )
        )
    }

    func createBusinessRevenue(
        momentId: String,
        amount: String,
        currencyCode: String,
        description: String? = nil,
        categoryCode: String? = nil,
        partyId: String? = nil,
        paymentMethodCode: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateBusinessRevenueResult {
        struct Body: Encodable {
            let amount: String
            let currencyCode: String
            let description: String?
            let categoryCode: String?
            let partyId: String?
            let paymentMethodCode: String?
        }
        return try await authorizedPostOrQueue(
            path: "v1/moments/\(momentId)/revenues",
            body: Body(
                amount: amount,
                currencyCode: currencyCode,
                description: description,
                categoryCode: categoryCode,
                partyId: partyId,
                paymentMethodCode: paymentMethodCode
            ),
            idempotencyKey: idempotencyKey,
            momentId: momentId,
            placeholder: CreateBusinessRevenueResult(
                revenueId: OfflineOutbox.localId,
                companyId: nil,
                amount: amount,
                currencyCode: currencyCode,
                status: "QUEUED"
            )
        )
    }

    func createBusinessInvoice(
        momentId: String,
        invoiceNumber: String,
        invoiceDate: String,
        dueDate: String? = nil,
        currencyCode: String,
        lines: [BusinessInvoiceLineInput],
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateBusinessInvoiceResult {
        struct Body: Encodable {
            let invoiceNumber: String
            let invoiceDate: String
            let dueDate: String?
            let currencyCode: String
            let lines: [BusinessInvoiceLineInput]
        }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/invoices",
            body: Body(
                invoiceNumber: invoiceNumber,
                invoiceDate: invoiceDate,
                dueDate: dueDate,
                currencyCode: currencyCode,
                lines: lines
            ),
            idempotencyKey: idempotencyKey
        )
    }

    func decideApproval(
        approvalRequestId: String,
        decision: String,
        reason: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> DecideApprovalResult {
        struct Body: Encodable {
            let decision: String
            let reason: String?
        }
        return try await authorizedPost(
            path: "v1/approvals/\(approvalRequestId)/decide",
            body: Body(decision: decision, reason: reason),
            idempotencyKey: idempotencyKey
        )
    }

    func listCompanyMembers(companyId: String) async throws -> [CompanyMemberPayload] {
        let page: CompanyMembersPayload =
            try await authorizedGet(path: "v1/companies/\(companyId)/members")
        return page.members
    }

    func addCompanyMember(
        companyId: String,
        userId: String,
        membershipType: String = "MEMBER",
        idempotencyKey: String = UUID().uuidString
    ) async throws -> AddCompanyMemberResult {
        struct Body: Encodable {
            let userId: String
            let membershipType: String
        }
        return try await authorizedPost(
            path: "v1/companies/\(companyId)/members",
            body: Body(userId: userId, membershipType: membershipType),
            idempotencyKey: idempotencyKey
        )
    }

    func updateCompanyMemberRole(
        companyId: String,
        membershipId: String,
        operatingRole: String,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> UpdateCompanyMemberRoleResult {
        struct Body: Encodable {
            let operatingRole: String
        }
        return try await authorizedPatch(
            path: "v1/companies/\(companyId)/members/\(membershipId)",
            body: Body(operatingRole: operatingRole),
            idempotencyKey: idempotencyKey
        )
    }

    // MARK: - Business Operations writers

    struct CreateVendorResult: Decodable {
        let vendorId: String
        let companyId: String?
        let name: String?
    }

    struct UpdateVendorResult: Decodable {
        let vendorId: String
        let companyId: String?
    }

    struct CreateVendorContractResult: Decodable {
        let vendorContractId: String
    }

    struct CreateSlaDefinitionResult: Decodable {
        let slaDefinitionId: String
    }

    struct CreateSlaCheckResult: Decodable {
        let slaCheckId: String
        let vendorId: String?
    }

    struct CreateIssueResult: Decodable {
        let issueId: String
        let momentId: String?
    }

    struct CreateImprovementResult: Decodable {
        let improvementId: String
        let momentId: String?
    }

    struct CreateBusinessUpdateResult: Decodable {
        let updateId: String
        let momentId: String?
    }

    struct CreateApprovalRequestResult: Decodable {
        let approvalRequestId: String
        let momentId: String?
    }

    // MARK: - Business Deployment Closure result types

    struct CreateMilestoneResult: Decodable {
        let milestoneId: String
        let momentId: String?
    }

    struct CreateRiskResult: Decodable {
        let riskId: String
        let momentId: String?
    }

    struct CreateTaxObligationResult: Decodable {
        let taxObligationId: String
        let momentId: String?
    }

    struct CreateForecastScenarioResult: Decodable {
        let forecastScenarioId: String
        let momentId: String?
    }

    struct CreateInvestorUpdateResult: Decodable {
        let investorUpdateId: String
        let momentId: String?
    }

    struct CreateBudgetAlertResult: Decodable {
        let budgetAlertId: String
        let momentId: String?
    }

    struct CreateBusinessReviewResult: Decodable {
        let businessReviewId: String
        let momentId: String?
    }

    struct CreateDecisionResult: Decodable {
        let decisionId: String
        let momentId: String?
    }

    struct CreateMeetingRecordResult: Decodable {
        let meetingRecordId: String
        let momentId: String?
    }

    struct CreateRecognitionResult: Decodable {
        let recognitionId: String
        let momentId: String?
    }

    struct CreateRetrospectiveResult: Decodable {
        let retrospectiveId: String
        let momentId: String?
    }

    struct CreateActivityLogEntryResult: Decodable {
        let activityLogEntryId: String
        let momentId: String?
    }

    struct VendorItem: Decodable {
        let vendorId: String
        let name: String
        let vendorType: String?
        let status: String?
    }

    struct VendorListResult: Decodable {
        let items: [VendorItem]
    }

    // MARK: - Business Deployment Closure POST methods

    func createMilestone(
        momentId: String,
        title: String,
        targetAt: String? = nil,
        status: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateMilestoneResult {
        struct Body: Encodable { let title: String; let targetAt: String?; let status: String? }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/milestones",
            body: Body(title: title, targetAt: targetAt, status: status),
            idempotencyKey: idempotencyKey
        )
    }

    func createRisk(
        momentId: String,
        title: String,
        description: String? = nil,
        likelihood: String? = nil,
        impact: String? = nil,
        mitigationText: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateRiskResult {
        struct Body: Encodable { let title: String; let description: String?; let likelihood: String?; let impact: String?; let mitigationText: String? }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/risks",
            body: Body(title: title, description: description, likelihood: likelihood, impact: impact, mitigationText: mitigationText),
            idempotencyKey: idempotencyKey
        )
    }

    func createTaxObligation(
        momentId: String,
        title: String,
        taxType: String? = nil,
        amount: String? = nil,
        currencyCode: String? = nil,
        dueDate: String? = nil,
        notes: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateTaxObligationResult {
        struct Body: Encodable { let title: String; let taxType: String?; let amount: String?; let currencyCode: String?; let dueDate: String?; let notes: String? }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/tax-obligations",
            body: Body(title: title, taxType: taxType, amount: amount, currencyCode: currencyCode, dueDate: dueDate, notes: notes),
            idempotencyKey: idempotencyKey
        )
    }

    func createForecastScenario(
        momentId: String,
        name: String,
        horizonMonths: Int? = nil,
        assumptions: String? = nil,
        lines: [ForecastLineInput]? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateForecastScenarioResult {
        struct Body: Encodable { let name: String; let horizonMonths: Int?; let assumptions: String?; let lines: [ForecastLineInput]? }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/forecast-scenarios",
            body: Body(name: name, horizonMonths: horizonMonths, assumptions: assumptions, lines: lines),
            idempotencyKey: idempotencyKey
        )
    }

    func createInvestorUpdate(
        momentId: String,
        updateType: String? = nil,
        subject: String,
        keyMetrics: String? = nil,
        runwayStatus: String? = nil,
        highlights: String? = nil,
        nextSteps: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateInvestorUpdateResult {
        struct Body: Encodable { let updateType: String?; let subject: String; let keyMetrics: String?; let runwayStatus: String?; let highlights: String?; let nextSteps: String? }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/investor-updates",
            body: Body(updateType: updateType, subject: subject, keyMetrics: keyMetrics, runwayStatus: runwayStatus, highlights: highlights, nextSteps: nextSteps),
            idempotencyKey: idempotencyKey
        )
    }

    func createBudgetAlert(
        momentId: String,
        title: String,
        metricLabel: String? = nil,
        thresholdValue: String? = nil,
        currencyCode: String? = nil,
        severity: String? = nil,
        note: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateBudgetAlertResult {
        struct Body: Encodable { let title: String; let metricLabel: String?; let thresholdValue: String?; let currencyCode: String?; let severity: String?; let note: String? }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/budget-alerts",
            body: Body(title: title, metricLabel: metricLabel, thresholdValue: thresholdValue, currencyCode: currencyCode, severity: severity, note: note),
            idempotencyKey: idempotencyKey
        )
    }

    func createBusinessReview(
        momentId: String,
        period: String? = nil,
        summary: String,
        outcome: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateBusinessReviewResult {
        struct Body: Encodable { let period: String?; let summary: String; let outcome: String? }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/business-reviews",
            body: Body(period: period, summary: summary, outcome: outcome),
            idempotencyKey: idempotencyKey
        )
    }

    func createDecision(
        momentId: String,
        title: String,
        decisionText: String,
        rationale: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateDecisionResult {
        struct Body: Encodable { let title: String; let decisionText: String; let rationale: String? }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/decisions",
            body: Body(title: title, decisionText: decisionText, rationale: rationale),
            idempotencyKey: idempotencyKey
        )
    }

    func createMeetingRecord(
        momentId: String,
        title: String,
        meetingAt: String? = nil,
        attendeesText: String? = nil,
        notes: String? = nil,
        decisionsText: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateMeetingRecordResult {
        struct Body: Encodable { let title: String; let meetingAt: String?; let attendeesText: String?; let notes: String?; let decisionsText: String? }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/meeting-records",
            body: Body(title: title, meetingAt: meetingAt, attendeesText: attendeesText, notes: notes, decisionsText: decisionsText),
            idempotencyKey: idempotencyKey
        )
    }

    func createRecognition(
        momentId: String,
        recipientName: String,
        recognitionType: String? = nil,
        whyText: String,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateRecognitionResult {
        struct Body: Encodable { let recipientName: String; let recognitionType: String?; let whyText: String }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/recognitions",
            body: Body(recipientName: recipientName, recognitionType: recognitionType, whyText: whyText),
            idempotencyKey: idempotencyKey
        )
    }

    func createRetrospective(
        momentId: String,
        wentWell: String? = nil,
        improveNext: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateRetrospectiveResult {
        struct Body: Encodable { let wentWell: String?; let improveNext: String? }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/retrospectives",
            body: Body(wentWell: wentWell, improveNext: improveNext),
            idempotencyKey: idempotencyKey
        )
    }

    func createActivityLogEntry(
        momentId: String,
        title: String,
        ownerLabel: String? = nil,
        categoryCode: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateActivityLogEntryResult {
        struct Body: Encodable { let title: String; let ownerLabel: String?; let categoryCode: String? }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/activity-log-entries",
            body: Body(title: title, ownerLabel: ownerLabel, categoryCode: categoryCode),
            idempotencyKey: idempotencyKey
        )
    }

    func listCompanyVendors(companyId: String) async throws -> VendorListResult {
        return try await authorizedGet(path: "v1/companies/\(companyId)/vendors")
    }

    struct KhataPartyItem: Decodable, Identifiable {
        let partyId: String
        let name: String
        let phone: String?
        let partyKind: String?
        let balanceDue: String
        let currencyCode: String?
        let lastActivityAt: String?
        let overdue: Bool?
        var id: String { partyId }
    }

    struct KhataPartyListResult: Decodable {
        let companyId: String?
        let partyKind: String?
        let items: [KhataPartyItem]
    }

    struct CreateKhataPartyResult: Decodable {
        let partyId: String
        let companyId: String?
        let name: String?
        let partyKind: String?
        let phone: String?
    }

    struct CreateKhataEntryResult: Decodable {
        let entryId: String
        let partyId: String
        let companyId: String?
        let entryType: String?
        let amount: String?
        let currencyCode: String?
        let balanceDue: String?
    }

    func listKhataParties(companyId: String, partyKind: String = "CUSTOMER") async throws -> KhataPartyListResult {
        // Query must be separate — embedding `?` in path is percent-encoded to `%3F` by
        // `appendingPathComponent`, which 404s as `/khata/parties%3FpartyKind=…`.
        try await authorizedGet(
            path: "v1/companies/\(companyId)/khata/parties",
            query: ["partyKind": partyKind]
        )
    }

    struct KhataEntryItem: Decodable, Identifiable {
        let entryId: String
        let entryType: String
        let amount: String
        let currencyCode: String?
        let paymentMethodCode: String?
        let note: String?
        let effectiveAt: String?
        var id: String { entryId }
    }

    struct KhataPartyEntriesResult: Decodable {
        let companyId: String?
        let partyId: String
        let partyName: String?
        let balanceDue: String?
        let currencyCode: String?
        let items: [KhataEntryItem]
    }

    func listKhataPartyEntries(companyId: String, partyId: String) async throws -> KhataPartyEntriesResult {
        try await authorizedGet(path: "v1/companies/\(companyId)/khata/parties/\(partyId)/entries")
    }

    func createKhataParty(
        companyId: String,
        name: String,
        partyKind: String,
        phone: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateKhataPartyResult {
        struct Body: Encodable {
            let name: String
            let partyKind: String
            let phone: String?
        }
        return try await authorizedPost(
            path: "v1/companies/\(companyId)/khata/parties",
            body: Body(name: name, partyKind: partyKind, phone: phone),
            idempotencyKey: idempotencyKey
        )
    }

    func createKhataEntry(
        momentId: String,
        partyId: String,
        entryType: String,
        amount: String,
        currencyCode: String? = "INR",
        note: String? = nil,
        paymentMethodCode: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateKhataEntryResult {
        struct Body: Encodable {
            let partyId: String
            let entryType: String
            let amount: String
            let currencyCode: String?
            let note: String?
            let paymentMethodCode: String?
        }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/khata/entries",
            body: Body(
                partyId: partyId,
                entryType: entryType,
                amount: amount,
                currencyCode: currencyCode,
                note: note,
                paymentMethodCode: paymentMethodCode
            ),
            idempotencyKey: idempotencyKey
        )
    }

    func createCompanyVendor(
        companyId: String,
        name: String,
        vendorType: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateVendorResult {
        struct Body: Encodable {
            let name: String
            let vendorType: String?
        }
        return try await authorizedPost(
            path: "v1/companies/\(companyId)/vendors",
            body: Body(name: name, vendorType: vendorType),
            idempotencyKey: idempotencyKey
        )
    }

    func patchCompanyVendor(
        companyId: String,
        vendorId: String,
        name: String? = nil,
        vendorType: String? = nil,
        status: String? = nil,
        note: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> UpdateVendorResult {
        struct Body: Encodable {
            let name: String?
            let vendorType: String?
            let status: String?
            let note: String?
        }
        return try await authorizedPatch(
            path: "v1/companies/\(companyId)/vendors/\(vendorId)",
            body: Body(name: name, vendorType: vendorType, status: status, note: note),
            idempotencyKey: idempotencyKey
        )
    }

    func createVendorContract(
        companyId: String,
        vendorId: String,
        contractName: String,
        contractReference: String? = nil,
        startDate: String? = nil,
        endDate: String? = nil,
        contractValue: String? = nil,
        currencyCode: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateVendorContractResult {
        struct Body: Encodable {
            let contractName: String
            let contractReference: String?
            let startDate: String?
            let endDate: String?
            let contractValue: String?
            let currencyCode: String?
        }
        return try await authorizedPost(
            path: "v1/companies/\(companyId)/vendors/\(vendorId)/contracts",
            body: Body(
                contractName: contractName,
                contractReference: contractReference,
                startDate: startDate,
                endDate: endDate,
                contractValue: contractValue,
                currencyCode: currencyCode
            ),
            idempotencyKey: idempotencyKey
        )
    }

    func createSlaDefinition(
        companyId: String,
        vendorId: String,
        name: String,
        metricCode: String,
        comparator: String,
        targetValue: Double? = nil,
        unitCode: String? = nil,
        measurementPeriod: String? = nil,
        vendorContractId: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateSlaDefinitionResult {
        struct Body: Encodable {
            let name: String
            let metricCode: String
            let targetValue: Double?
            let comparator: String
            let unitCode: String?
            let measurementPeriod: String?
            let vendorContractId: String?
        }
        return try await authorizedPost(
            path: "v1/companies/\(companyId)/vendors/\(vendorId)/sla-definitions",
            body: Body(
                name: name,
                metricCode: metricCode,
                targetValue: targetValue,
                comparator: comparator,
                unitCode: unitCode,
                measurementPeriod: measurementPeriod,
                vendorContractId: vendorContractId
            ),
            idempotencyKey: idempotencyKey
        )
    }

    func createSlaCheck(
        companyId: String,
        slaDefinitionId: String,
        result: String,
        observedValue: Double? = nil,
        note: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateSlaCheckResult {
        struct Body: Encodable {
            let result: String
            let observedValue: Double?
            let note: String?
        }
        return try await authorizedPost(
            path: "v1/companies/\(companyId)/sla-definitions/\(slaDefinitionId)/checks",
            body: Body(result: result, observedValue: observedValue, note: note),
            idempotencyKey: idempotencyKey
        )
    }

    func createBusinessIssue(
        momentId: String,
        title: String,
        description: String? = nil,
        severity: String? = nil,
        vendorId: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateIssueResult {
        struct Body: Encodable {
            let title: String
            let description: String?
            let severity: String?
            let vendorId: String?
        }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/issues",
            body: Body(title: title, description: description, severity: severity, vendorId: vendorId),
            idempotencyKey: idempotencyKey
        )
    }

    struct CreateIssueEvidenceResult: Decodable {
        let evidenceId: String
        let issueId: String?
    }

    func createIssueEvidence(
        momentId: String,
        issueId: String,
        note: String? = nil,
        url: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateIssueEvidenceResult {
        struct Body: Encodable {
            let note: String?
            let url: String?
        }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/issues/\(issueId)/evidence",
            body: Body(note: note, url: url),
            idempotencyKey: idempotencyKey
        )
    }

    func createBusinessImprovement(
        momentId: String,
        title: String,
        description: String? = nil,
        categoryCode: String? = nil,
        impactEstimate: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateImprovementResult {
        struct Body: Encodable {
            let title: String
            let description: String?
            let categoryCode: String?
            let impactEstimate: String?
        }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/improvements",
            body: Body(
                title: title,
                description: description,
                categoryCode: categoryCode,
                impactEstimate: impactEstimate
            ),
            idempotencyKey: idempotencyKey
        )
    }

    func createBusinessUpdate(
        momentId: String,
        body: String,
        title: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateBusinessUpdateResult {
        struct Body: Encodable {
            let title: String?
            let body: String
        }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/business-updates",
            body: Body(title: title, body: body),
            idempotencyKey: idempotencyKey
        )
    }

    func createBusinessApprovalRequest(
        momentId: String,
        title: String,
        amount: String? = nil,
        currencyCode: String? = nil,
        note: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CreateApprovalRequestResult {
        struct Body: Encodable {
            let title: String
            let amount: String?
            let currencyCode: String?
            let note: String?
        }
        return try await authorizedPost(
            path: "v1/moments/\(momentId)/approval-requests",
            body: Body(title: title, amount: amount, currencyCode: currencyCode, note: note),
            idempotencyKey: idempotencyKey
        )
    }

    struct PersonalProjectionPayload: Decodable {
        let momentId: String?
        let payload: AnyDecodable?
        let items: [AnyDecodable]?
    }

    struct ExpenseAttachmentsPayload: Decodable {
        let items: [ExpenseAttachment]?
    }

    func listExpenseAttachments(momentId: String, expenseId: String) async throws -> [ExpenseAttachment] {
        // Projection envelope may unwrap either a bare array or `{ items: [...] }`.
        if let list: [ExpenseAttachment] = try? await authorizedGet(
            path: "v1/moments/\(momentId)/expenses/\(expenseId)/attachments"
        ) {
            return list
        }
        let wrapped: ExpenseAttachmentsPayload = try await authorizedGet(
            path: "v1/moments/\(momentId)/expenses/\(expenseId)/attachments"
        )
        return wrapped.items ?? []
    }

    func deleteExpenseAttachment(
        momentId: String,
        expenseId: String,
        uploadId: String,
        idempotencyKey: String = UUID().uuidString
    ) async throws {
        struct EmptyBody: Codable {}
        let _: EmptyBody = try await authorizedDelete(
            path: "v1/moments/\(momentId)/expenses/\(expenseId)/attachments/\(uploadId)",
            body: EmptyBody(),
            idempotencyKey: idempotencyKey
        )
    }

    func getCompany(companyId: String) async throws -> CompanyDetailPayload {
        try await authorizedGet(path: "v1/companies/\(companyId)")
    }

    func patchCompany(
        companyId: String,
        body: [String: Any],
        idempotencyKey: String = UUID().uuidString
    ) async throws -> CompanyDetailPayload {
        struct Body: Encodable {
            let values: [String: JSONEncodableValue]
            init(_ dict: [String: Any]) { values = JSONEncodableValue.map(dict) }
            func encode(to encoder: Encoder) throws {
                var container = encoder.singleValueContainer()
                try container.encode(values)
            }
        }
        return try await authorizedPatch(
            path: "v1/companies/\(companyId)",
            body: Body(body),
            idempotencyKey: idempotencyKey
        )
    }

    func patchLocation(
        companyId: String,
        locationId: String,
        body: [String: Any],
        idempotencyKey: String = UUID().uuidString
    ) async throws -> PersonalProjectionPayload {
        struct Body: Encodable {
            let values: [String: JSONEncodableValue]
            init(_ dict: [String: Any]) { values = JSONEncodableValue.map(dict) }
            func encode(to encoder: Encoder) throws {
                var container = encoder.singleValueContainer()
                try container.encode(values)
            }
        }
        return try await authorizedPatch(
            path: "v1/companies/\(companyId)/locations/\(locationId)",
            body: Body(body),
            idempotencyKey: idempotencyKey
        )
    }

    func listTeams(companyId: String) async throws -> PersonalProjectionPayload {
        try await authorizedGet(path: "v1/companies/\(companyId)/teams")
    }

    func createTeam(
        companyId: String,
        body: [String: Any],
        idempotencyKey: String = UUID().uuidString
    ) async throws -> PersonalProjectionPayload {
        struct Body: Encodable {
            let values: [String: JSONEncodableValue]
            init(_ dict: [String: Any]) { values = JSONEncodableValue.map(dict) }
            func encode(to encoder: Encoder) throws {
                var container = encoder.singleValueContainer()
                try container.encode(values)
            }
        }
        return try await authorizedPost(
            path: "v1/companies/\(companyId)/teams",
            body: Body(body),
            idempotencyKey: idempotencyKey
        )
    }

    func getMomentActivity(momentId: String, limit: Int = 20) async throws -> [ActivityItemPayload] {
        let page: CursorPagePayload<ActivityItemPayload> =
            try await authorizedGet(path: "v1/moments/\(momentId)/activity", query: ["limit": String(limit)])
        return page.items
    }

    func getIncome(momentId: String, incomeId: String) async throws -> PersonalProjectionPayload {
        try await authorizedGet(path: "v1/moments/\(momentId)/income/\(incomeId)")
    }

    func patchIncome(
        momentId: String,
        incomeId: String,
        body: [String: Any],
        idempotencyKey: String = UUID().uuidString
    ) async throws -> PersonalProjectionPayload {
        struct Body: Encodable {
            let values: [String: JSONEncodableValue]
            init(_ dict: [String: Any]) { values = JSONEncodableValue.map(dict) }
            func encode(to encoder: Encoder) throws {
                var container = encoder.singleValueContainer()
                try container.encode(values)
            }
        }
        return try await authorizedPatch(
            path: "v1/moments/\(momentId)/income/\(incomeId)",
            body: Body(body),
            idempotencyKey: idempotencyKey
        )
    }

    func getPersonalMoodHistory(momentId: String) async throws -> PersonalProjectionPayload {
        try await authorizedGet(path: "v1/personal/moments/\(momentId)/mood-history")
    }

    func getPersonalAdjustmentInsight(momentId: String) async throws -> PersonalProjectionPayload {
        try await authorizedGet(path: "v1/personal/moments/\(momentId)/adjustment-insight")
    }

    func getPersonalActivitySummary(momentId: String, period: String = "WEEK") async throws -> PersonalProjectionPayload {
        try await authorizedGet(
            path: "v1/personal/moments/\(momentId)/activity-summary",
            query: ["period": period]
        )
    }

    func getPersonalMoneyJourney(momentId: String) async throws -> PersonalProjectionPayload {
        try await authorizedGet(path: "v1/personal/moments/\(momentId)/money-journey")
    }

    func getPersonalFutureRuntimeSummary(momentId: String) async throws -> PersonalProjectionPayload {
        try await authorizedGet(path: "v1/personal/moments/\(momentId)/future-runtime-summary")
    }

    func getPersonalFutureInventory(momentId: String) async throws -> PersonalProjectionPayload {
        try await authorizedGet(path: "v1/personal/moments/\(momentId)/future-inventory")
    }

    func getPersonalFutureJourney(momentId: String) async throws -> PersonalProjectionPayload {
        try await authorizedGet(path: "v1/personal/moments/\(momentId)/future-journey")
    }

    func patchPersonalFutureProfile(
        momentId: String,
        body: [String: Any],
        idempotencyKey: String = UUID().uuidString
    ) async throws -> PersonalProjectionPayload {
        struct Body: Encodable {
            let values: [String: JSONEncodableValue]
            init(_ dict: [String: Any]) { values = JSONEncodableValue.map(dict) }
            func encode(to encoder: Encoder) throws {
                var container = encoder.singleValueContainer()
                try container.encode(values)
            }
        }
        return try await authorizedPatch(
            path: "v1/personal/moments/\(momentId)/future-profile",
            body: Body(body),
            idempotencyKey: idempotencyKey
        )
    }

    func getPersonalLifestyleRuntimeSummary(momentId: String) async throws -> PersonalProjectionPayload {
        try await authorizedGet(path: "v1/personal/moments/\(momentId)/lifestyle-runtime-summary")
    }

    func getPersonalLifestyleInventory(momentId: String) async throws -> PersonalProjectionPayload {
        try await authorizedGet(path: "v1/personal/moments/\(momentId)/lifestyle-inventory")
    }

    func getPersonalLifestyleJourney(momentId: String) async throws -> PersonalProjectionPayload {
        try await authorizedGet(path: "v1/personal/moments/\(momentId)/lifestyle-journey")
    }

    func patchPersonalLifestyleProfile(
        momentId: String,
        body: [String: Any],
        idempotencyKey: String = UUID().uuidString
    ) async throws -> PersonalProjectionPayload {
        struct Body: Encodable {
            let values: [String: JSONEncodableValue]
            init(_ dict: [String: Any]) { values = JSONEncodableValue.map(dict) }
            func encode(to encoder: Encoder) throws {
                var container = encoder.singleValueContainer()
                try container.encode(values)
            }
        }
        return try await authorizedPatch(
            path: "v1/personal/moments/\(momentId)/lifestyle-profile",
            body: Body(body),
            idempotencyKey: idempotencyKey
        )
    }

    func getPersonalRelationshipsRuntimeSummary(momentId: String) async throws -> PersonalProjectionPayload {
        try await authorizedGet(path: "v1/personal/moments/\(momentId)/relationships-runtime-summary")
    }

    func getPersonalRelationshipsConnections(momentId: String) async throws -> PersonalProjectionPayload {
        try await authorizedGet(path: "v1/personal/moments/\(momentId)/relationships-connections")
    }

    func getPersonalRelationshipsJourney(momentId: String) async throws -> PersonalProjectionPayload {
        try await authorizedGet(path: "v1/personal/moments/\(momentId)/relationships-journey")
    }

    func patchPersonalRelationshipsProfile(
        momentId: String,
        body: [String: Any],
        idempotencyKey: String = UUID().uuidString
    ) async throws -> PersonalProjectionPayload {
        struct Body: Encodable {
            let values: [String: JSONEncodableValue]
            init(_ dict: [String: Any]) { values = JSONEncodableValue.map(dict) }
            func encode(to encoder: Encoder) throws {
                var container = encoder.singleValueContainer()
                try container.encode(values)
            }
        }
        return try await authorizedPatch(
            path: "v1/personal/moments/\(momentId)/relationships-profile",
            body: Body(body),
            idempotencyKey: idempotencyKey
        )
    }

    func patchPersonalLifeOpsProfile(
        momentId: String,
        body: [String: Any],
        idempotencyKey: String = UUID().uuidString
    ) async throws -> PersonalProjectionPayload {
        struct Body: Encodable {
            let values: [String: JSONEncodableValue]
            init(_ dict: [String: Any]) { values = JSONEncodableValue.map(dict) }
            func encode(to encoder: Encoder) throws {
                var container = encoder.singleValueContainer()
                try container.encode(values)
            }
        }
        return try await authorizedPatch(
            path: "v1/personal/moments/\(momentId)/life-ops-profile",
            body: Body(body),
            idempotencyKey: idempotencyKey
        )
    }

    func listMemoryMedia(momentId: String, memoryId: String) async throws -> PersonalProjectionPayload {
        try await authorizedGet(path: "v1/moments/\(momentId)/memories/\(memoryId)/media")
    }

    func ingestTelemetry(_ payload: TelemetryIngestPayload) async throws {
        var request = URLRequest(url: APIConfig.baseURL.appendingPathComponent("v1/telemetry/events"))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        request.setValue("true", forHTTPHeaderField: "ngrok-skip-browser-warning")
        if Auth.auth().currentUser != nil {
            let token = try await AuthTokenCache.shared.get()
            request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }
        request.httpBody = try JSONEncoder().encode(payload)

        let (_, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse, (200 ..< 300).contains(http.statusCode) else {
            throw URLError(.badServerResponse)
        }
    }

    private func authorizedGetData(
        path: String,
        accept: String,
        forceRefreshToken: Bool = false,
        networkAttempt: Int = 0
    ) async throws -> Data {
        guard Auth.auth().currentUser != nil else {
            throw APIErrorKind.unauthenticated("UNAUTHORIZED")
        }
        let token = try await AuthTokenCache.shared.get(forceRefresh: forceRefreshToken)
        var request = URLRequest(url: APIConfig.baseURL.appendingPathComponent(path))
        request.httpMethod = "GET"
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        request.setValue(accept, forHTTPHeaderField: "Accept")
        request.setValue(QaCorrelationHolder.takeCorrelationId(), forHTTPHeaderField: "X-Correlation-Id")
        if let runId = QaCorrelationHolder.peekRunId() {
            request.setValue(runId, forHTTPHeaderField: "X-Maestro-Run-Id")
        }
        request.setValue("true", forHTTPHeaderField: "ngrok-skip-browser-warning")

        let data: Data
        let response: URLResponse
        do {
            (data, response) = try await session.data(for: request)
        } catch {
            if Self.isCancellation(error) { throw CancellationError() }
            if networkAttempt < 1 {
                return try await authorizedGetData(
                    path: path,
                    accept: accept,
                    forceRefreshToken: forceRefreshToken,
                    networkAttempt: networkAttempt + 1
                )
            }
            throw APIErrorKind.network(Self.networkFailureMessage(error))
        }
        guard let http = response as? HTTPURLResponse else {
            throw APIErrorKind.network("NETWORK_UNAVAILABLE")
        }
        if http.statusCode == 401, !forceRefreshToken {
            return try await authorizedGetData(path: path, accept: accept, forceRefreshToken: true)
        }
        guard (200 ..< 300).contains(http.statusCode) else {
            let body = try? decoder.decode(APIErrorBody.self, from: data)
            throw APIErrorKind.from(status: http.statusCode, code: body?.code, message: body?.message)
        }
        return data
    }

    private func authorizedGet<T: Decodable>(
        path: String,
        query: [String: String] = [:],
        forceRefreshToken: Bool = false,
        networkAttempt: Int = 0
    ) async throws -> T {
        guard Auth.auth().currentUser != nil else {
            throw APIErrorKind.unauthenticated("UNAUTHORIZED")
        }
        let token = try await AuthTokenCache.shared.get(forceRefresh: forceRefreshToken)
        var components = URLComponents(
            url: APIConfig.baseURL.appendingPathComponent(path),
            resolvingAgainstBaseURL: false
        )!
        if !query.isEmpty {
            components.queryItems = query.map { URLQueryItem(name: $0.key, value: $0.value) }
        }
        var request = URLRequest(url: components.url!)
        request.httpMethod = "GET"
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        request.setValue(QaCorrelationHolder.takeCorrelationId(), forHTTPHeaderField: "X-Correlation-Id")
        if let runId = QaCorrelationHolder.peekRunId() {
            request.setValue(runId, forHTTPHeaderField: "X-Maestro-Run-Id")
        }
        request.setValue("true", forHTTPHeaderField: "ngrok-skip-browser-warning")

        let data: Data
        let response: URLResponse
        do {
            (data, response) = try await session.data(for: request)
        } catch {
            if Self.isCancellation(error) { throw CancellationError() }
            // Bounded GET-only network retry (one extra attempt). Skip cancellations.
            if networkAttempt < 1 {
                return try await authorizedGet(
                    path: path,
                    query: query,
                    forceRefreshToken: forceRefreshToken,
                    networkAttempt: networkAttempt + 1
                )
            }
            throw APIErrorKind.network(Self.networkFailureMessage(error))
        }
        guard let http = response as? HTTPURLResponse else {
            throw APIErrorKind.network("NETWORK_UNAVAILABLE")
        }
        if http.statusCode == 401, !forceRefreshToken {
            return try await authorizedGet(path: path, query: query, forceRefreshToken: true)
        }
        guard (200 ..< 300).contains(http.statusCode) else {
            let body = try? decoder.decode(APIErrorBody.self, from: data)
            throw APIErrorKind.from(status: http.statusCode, code: body?.code, message: body?.message)
        }
        let envelope = try decoder.decode(SuccessEnvelope<T>.self, from: data)
        return envelope.data
    }

    private func authorizedPostWithHints<B: Encodable>(
        path: String,
        body: B,
        idempotencyKey: String,
        forceRefreshToken: Bool = false
    ) async throws -> CreateMomentAPIResponse {
        guard Auth.auth().currentUser != nil else {
            throw APIErrorKind.unauthenticated("UNAUTHORIZED")
        }
        let token = try await AuthTokenCache.shared.get(forceRefresh: forceRefreshToken)
        var request = URLRequest(url: APIConfig.baseURL.appendingPathComponent(path))
        request.httpMethod = "POST"
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        request.setValue(idempotencyKey, forHTTPHeaderField: "Idempotency-Key")
        request.setValue(QaCorrelationHolder.takeCorrelationId(), forHTTPHeaderField: "X-Correlation-Id")
        if let runId = QaCorrelationHolder.peekRunId() {
            request.setValue(runId, forHTTPHeaderField: "X-Maestro-Run-Id")
        }
        request.setValue("true", forHTTPHeaderField: "ngrok-skip-browser-warning")
        request.httpBody = try JSONEncoder().encode(body)

        let data: Data
        let response: URLResponse
        do {
            (data, response) = try await session.data(for: request)
        } catch {
            if Self.isCancellation(error) { throw CancellationError() }
            throw APIErrorKind.network(Self.networkFailureMessage(error))
        }
        guard let http = response as? HTTPURLResponse else {
            throw APIErrorKind.network("NETWORK_UNAVAILABLE")
        }
        if http.statusCode == 401, !forceRefreshToken {
            return try await authorizedPostWithHints(
                path: path,
                body: body,
                idempotencyKey: idempotencyKey,
                forceRefreshToken: true
            )
        }
        guard (200 ..< 300).contains(http.statusCode) else {
            let errBody = try? decoder.decode(APIErrorBody.self, from: data)
            throw APIErrorKind.from(status: http.statusCode, code: errBody?.code, message: errBody?.message)
        }
        let envelope = try decoder.decode(SuccessEnvelopeWithHints<CreateMomentResult>.self, from: data)
        return CreateMomentAPIResponse(
            result: envelope.data,
            projectionHints: envelope.projectionHints ?? []
        )
    }

    private func queueIfOffline<T, B: Encodable>(
        method: String,
        path: String,
        body: B,
        idempotencyKey: String,
        momentId: String,
        placeholder: T,
        perform: () async throws -> T
    ) async throws -> T {
        do {
            return try await perform()
        } catch let error as APIErrorKind {
            guard case .network = error else { throw error }
            let data = (try? JSONEncoder().encode(body)) ?? Data()
            let json = String(data: data, encoding: .utf8) ?? "{}"
            OfflineOutbox.shared.enqueue(
                path: path,
                momentId: momentId,
                idempotencyKey: idempotencyKey,
                bodyJson: json,
                method: method
            )
            return placeholder
        }
    }

    private func queueIfOffline<T>(
        method: String,
        path: String,
        idempotencyKey: String,
        momentId: String,
        placeholder: T,
        perform: () async throws -> T
    ) async throws -> T {
        do {
            return try await perform()
        } catch let error as APIErrorKind {
            guard case .network = error else { throw error }
            OfflineOutbox.shared.enqueue(
                path: path,
                momentId: momentId,
                idempotencyKey: idempotencyKey,
                bodyJson: "{}",
                method: method
            )
            return placeholder
        }
    }

    private func authorizedPostOrQueue<T: Decodable, B: Encodable>(
        path: String,
        body: B,
        idempotencyKey: String,
        momentId: String,
        placeholder: T
    ) async throws -> T {
        do {
            return try await authorizedPost(path: path, body: body, idempotencyKey: idempotencyKey)
        } catch let error as APIErrorKind {
            if case .network = error {
                let data = (try? JSONEncoder().encode(body)) ?? Data()
                let json = String(data: data, encoding: .utf8) ?? "{}"
                OfflineOutbox.shared.enqueue(
                    path: path,
                    momentId: momentId,
                    idempotencyKey: idempotencyKey,
                    bodyJson: json
                )
                return placeholder
            }
            throw error
        }
    }

    func replayQueued(_ command: OfflineCommand, media: Data?) async -> OfflineReplay {
        let method = command.method ?? "POST"
        if method == "MEDIA" {
            guard let media else { return .rejected("The saved photo is missing on this device.") }
            return await replayMedia(attachPath: command.path, bodyJson: command.bodyJson, bytes: media)
        }
        let body = method == "DELETE" ? nil : command.bodyJson
        return await replayRaw(method: method, path: command.path, idempotencyKey: command.idempotencyKey, bodyJson: body)
    }

    private func replayMedia(attachPath: String, bodyJson: String, bytes: Data) async -> OfflineReplay {
        guard let rawBody = bodyJson.data(using: .utf8),
              let obj = try? JSONSerialization.jsonObject(with: rawBody) as? [String: Any] else {
            return .rejected("Saved photo details were unreadable.")
        }
        let contentType = obj["contentType"] as? String ?? "image/jpeg"
        let scopeType = obj["scopeType"] as? String ?? "MOMENT"
        guard let scopeId = obj["scopeId"] as? String else {
            return .rejected("Saved photo is missing its moment.")
        }
        let intentBody: [String: Any] = [
            "contentType": contentType,
            "byteSize": bytes.count,
            "scopeType": scopeType,
            "scopeId": scopeId,
        ]
        let intentJson = String(data: (try? JSONSerialization.data(withJSONObject: intentBody)) ?? Data(), encoding: .utf8) ?? "{}"
        let intent = await replayRaw(
            method: "POST",
            path: "v1/media/uploads",
            idempotencyKey: UUID().uuidString,
            bodyJson: intentJson
        )
        guard case .synced(let raw) = intent else { return intent }
        guard let fields = Self.jsonObjectData(raw),
              let uploadId = fields["uploadId"] as? String,
              let signedUrl = fields["signedUrl"] as? String,
              let storageKey = fields["storageKey"] as? String else {
            return .rejected("Upload did not start.")
        }
        guard let url = URL(string: signedUrl) else { return .rejected("Upload link missing.") }
        var put = URLRequest(url: url)
        put.httpMethod = "PUT"
        put.setValue(contentType, forHTTPHeaderField: "Content-Type")
        put.httpBody = bytes
        do {
            let (_, response) = try await URLSession.shared.data(for: put)
            guard let http = response as? HTTPURLResponse else { return .offline }
            if !(200..<300).contains(http.statusCode) {
                if (400..<500).contains(http.statusCode) {
                    return .rejected("Could not upload the saved photo.")
                }
                return .offline
            }
        } catch {
            return .offline
        }
        let completeJson = String(
            data: (try? JSONSerialization.data(withJSONObject: ["storageKey": storageKey])) ?? Data(),
            encoding: .utf8
        ) ?? "{}"
        let complete = await replayRaw(
            method: "POST",
            path: "v1/media/uploads/\(uploadId)/complete",
            idempotencyKey: UUID().uuidString,
            bodyJson: completeJson
        )
        guard case .synced = complete else { return complete }
        let attachJson = String(
            data: (try? JSONSerialization.data(withJSONObject: ["uploadId": uploadId])) ?? Data(),
            encoding: .utf8
        ) ?? "{}"
        return await replayRaw(
            method: "POST",
            path: attachPath,
            idempotencyKey: UUID().uuidString,
            bodyJson: attachJson
        )
    }

    private func replayRaw(method: String, path: String, idempotencyKey: String, bodyJson: String?) async -> OfflineReplay {
        guard Auth.auth().currentUser != nil else { return .unauthorized }
        let token: String
        do {
            token = try await AuthTokenCache.shared.get()
        } catch {
            return .unauthorized
        }
        var request = URLRequest(url: APIConfig.baseURL.appendingPathComponent(path))
        request.httpMethod = method
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        request.setValue(idempotencyKey, forHTTPHeaderField: "Idempotency-Key")
        request.setValue("true", forHTTPHeaderField: "ngrok-skip-browser-warning")
        if let bodyJson {
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = bodyJson.data(using: .utf8)
        }
        let data: Data
        let response: URLResponse
        do {
            (data, response) = try await session.data(for: request)
        } catch {
            return .offline
        }
        guard let http = response as? HTTPURLResponse else { return .offline }
        if (200 ..< 300).contains(http.statusCode) {
            return .synced(String(data: data, encoding: .utf8))
        }
        if http.statusCode == 401 { return .unauthorized }
        if (400 ..< 500).contains(http.statusCode) {
            let message = (try? JSONDecoder().decode(APIErrorBody.self, from: data))?.message
            return .rejected(message)
        }
        return .offline
    }

    private static func jsonObjectData(_ raw: String?) -> [String: Any]? {
        guard let raw, let data = raw.data(using: .utf8),
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return nil }
        return obj["data"] as? [String: Any] ?? obj
    }

    private func authorizedPost<T: Decodable, B: Encodable>(
        path: String,
        body: B,
        idempotencyKey: String,
        forceRefreshToken: Bool = false
    ) async throws -> T {
        guard Auth.auth().currentUser != nil else {
            throw APIErrorKind.unauthenticated("UNAUTHORIZED")
        }
        let token = try await AuthTokenCache.shared.get(forceRefresh: forceRefreshToken)
        var request = URLRequest(url: APIConfig.baseURL.appendingPathComponent(path))
        request.httpMethod = "POST"
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        request.setValue(idempotencyKey, forHTTPHeaderField: "Idempotency-Key")
        request.setValue("true", forHTTPHeaderField: "ngrok-skip-browser-warning")
        request.httpBody = try JSONEncoder().encode(body)

        let data: Data
        let response: URLResponse
        do {
            (data, response) = try await session.data(for: request)
        } catch {
            if Self.isCancellation(error) { throw CancellationError() }
            throw APIErrorKind.network(Self.networkFailureMessage(error))
        }
        guard let http = response as? HTTPURLResponse else {
            throw APIErrorKind.network("NETWORK_UNAVAILABLE")
        }
        if http.statusCode == 401, !forceRefreshToken {
            return try await authorizedPost(
                path: path,
                body: body,
                idempotencyKey: idempotencyKey,
                forceRefreshToken: true
            )
        }
        guard (200 ..< 300).contains(http.statusCode) else {
            let errBody = try? decoder.decode(APIErrorBody.self, from: data)
            OperatingFieldErrorsRegistry.record(errBody?.fieldErrors, reason: errBody?.reason, key: idempotencyKey)
            throw APIErrorKind.from(status: http.statusCode, code: errBody?.code, message: errBody?.message)
        }
        let envelope = try decoder.decode(SuccessEnvelope<T>.self, from: data)
        return envelope.data
    }

    private func authorizedPatch<T: Decodable, B: Encodable>(
        path: String,
        body: B,
        idempotencyKey: String? = nil,
        forceRefreshToken: Bool = false
    ) async throws -> T {
        guard Auth.auth().currentUser != nil else {
            throw APIErrorKind.unauthenticated("UNAUTHORIZED")
        }
        let token = try await AuthTokenCache.shared.get(forceRefresh: forceRefreshToken)
        var request = URLRequest(url: APIConfig.baseURL.appendingPathComponent(path))
        request.httpMethod = "PATCH"
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if let idempotencyKey {
            request.setValue(idempotencyKey, forHTTPHeaderField: "Idempotency-Key")
        }
        request.setValue("true", forHTTPHeaderField: "ngrok-skip-browser-warning")
        request.httpBody = try JSONEncoder().encode(body)

        let data: Data
        let response: URLResponse
        do {
            (data, response) = try await session.data(for: request)
        } catch {
            if Self.isCancellation(error) { throw CancellationError() }
            throw APIErrorKind.network(Self.networkFailureMessage(error))
        }
        guard let http = response as? HTTPURLResponse else {
            throw APIErrorKind.network("NETWORK_UNAVAILABLE")
        }
        if http.statusCode == 401, !forceRefreshToken {
            return try await authorizedPatch(
                path: path,
                body: body,
                idempotencyKey: idempotencyKey,
                forceRefreshToken: true
            )
        }
        guard (200 ..< 300).contains(http.statusCode) else {
            let errBody = try? decoder.decode(APIErrorBody.self, from: data)
            OperatingFieldErrorsRegistry.record(errBody?.fieldErrors, reason: errBody?.reason, key: idempotencyKey)
            throw APIErrorKind.from(status: http.statusCode, code: errBody?.code, message: errBody?.message)
        }
        let envelope = try decoder.decode(SuccessEnvelope<T>.self, from: data)
        return envelope.data
    }

    private func authorizedDelete<T: Decodable>(
        path: String,
        forceRefreshToken: Bool = false
    ) async throws -> T {
        try await authorizedDelete(path: path, body: Optional<String>.none as String?, idempotencyKey: nil, forceRefreshToken: forceRefreshToken)
    }

    private func authorizedDelete<T: Decodable, B: Encodable>(
        path: String,
        body: B?,
        idempotencyKey: String? = nil,
        forceRefreshToken: Bool = false
    ) async throws -> T {
        guard Auth.auth().currentUser != nil else {
            throw APIErrorKind.unauthenticated("UNAUTHORIZED")
        }
        let token = try await AuthTokenCache.shared.get(forceRefresh: forceRefreshToken)
        var request = URLRequest(url: APIConfig.baseURL.appendingPathComponent(path))
        request.httpMethod = "DELETE"
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        request.setValue("true", forHTTPHeaderField: "ngrok-skip-browser-warning")
        if let idempotencyKey {
            request.setValue(idempotencyKey, forHTTPHeaderField: "Idempotency-Key")
        }
        if let body {
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = try JSONEncoder().encode(body)
        }

        let data: Data
        let response: URLResponse
        do {
            (data, response) = try await session.data(for: request)
        } catch {
            if Self.isCancellation(error) { throw CancellationError() }
            throw APIErrorKind.network(Self.networkFailureMessage(error))
        }
        guard let http = response as? HTTPURLResponse else {
            throw APIErrorKind.network("NETWORK_UNAVAILABLE")
        }
        if http.statusCode == 401, !forceRefreshToken {
            return try await authorizedDelete(
                path: path,
                body: body,
                idempotencyKey: idempotencyKey,
                forceRefreshToken: true
            )
        }
        guard (200 ..< 300).contains(http.statusCode) else {
            let errBody = try? decoder.decode(APIErrorBody.self, from: data)
            throw APIErrorKind.from(status: http.statusCode, code: errBody?.code, message: errBody?.message)
        }
        let envelope = try decoder.decode(SuccessEnvelope<T>.self, from: data)
        return envelope.data
    }

    func getPersonalExperience() async throws -> PersonalExperiencePayload {
        try await authorizedGet(path: "v1/personal/experience")
    }

    func createPersonalLifeExpense(_ body: PersonalLifeExpenseRequest) async throws -> PersonalExpenseConfirmationPayload {
        try await authorizedPost(path: "v1/personal/expenses", body: body, idempotencyKey: UUID().uuidString)
    }

    func correctPersonalLifeExpense(expenseId: String, body: PersonalLifeExpenseCorrectionRequest) async throws -> PersonalExpenseConfirmationPayload {
        try await authorizedPatch(path: "v1/personal/expenses/\(expenseId)", body: body, idempotencyKey: UUID().uuidString)
    }

    func refundPersonalLifeExpense(expenseId: String) async throws -> PersonalLifeRefundPayload {
        try await authorizedPost(path: "v1/personal/expenses/\(expenseId)/refund", body: PersonalLifeRefundRequest(), idempotencyKey: UUID().uuidString)
    }

    func voidPersonalLifeExpense(expenseId: String) async throws -> PersonalLifeVoidPayload {
        try await authorizedPost(path: "v1/personal/expenses/\(expenseId)/void", body: PersonalLifeRefundRequest(), idempotencyKey: UUID().uuidString)
    }

    /// URLSession surfaces Swift concurrency cancellation as NSURLErrorCancelled (-999).
    private static func isCancellation(_ error: Error) -> Bool {
        if error is CancellationError { return true }
        let ns = error as NSError
        return ns.domain == NSURLErrorDomain && ns.code == NSURLErrorCancelled
    }

    private static func networkFailureMessage(_ error: Error) -> String {
        let ns = error as NSError
        if ns.domain == NSURLErrorDomain {
            // Cancelled requests are not connectivity failures (tab switch / .task refresh).
            if ns.code == NSURLErrorCancelled {
                return "Request cancelled"
            }
            let detail: String = switch ns.code {
            case NSURLErrorNotConnectedToInternet: "device is offline"
            case NSURLErrorTimedOut: "request timed out"
            case NSURLErrorCannotFindHost: "host not found (DNS)"
            case NSURLErrorCannotConnectToHost: "could not connect to host"
            case NSURLErrorNetworkConnectionLost: "connection lost"
            case NSURLErrorSecureConnectionFailed: "TLS/SSL failed"
            case NSURLErrorAppTransportSecurityRequiresSecureConnection: "ATS blocked insecure URL"
            default: "NSURLError \(ns.code)"
            }
            return """
            Cannot reach the API at \(APIConfig.baseURLDescription) (\(detail)). \
            Confirm the backend is running and Info.plist MomentraAPIBaseURL \
            matches your computer’s LAN IP (same as Android API_BASE_URL). \
            Do not use 127.0.0.1 on a physical device.
            """
        }
        return error.localizedDescription
    }
}
