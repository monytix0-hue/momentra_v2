import SwiftUI

enum BizMomentTypeId: String, CaseIterable, Identifiable {
    case tradingDistribution = "TRADING_DISTRIBUTION"
    case retailStore = "RETAIL_STORE"
    case manufacturing = "MANUFACTURING"
    case clientCampaign = "CLIENT_CAMPAIGN"
    case ownBusinessCampaign = "OWN_BUSINESS_CAMPAIGN"

    var id: String { rawValue }
    var apiCode: String { rawValue }
}

struct BizSetupStage: Identifiable {
    let id: String
    let title: String
    let subtitle: String
    let fieldKeys: [String]
}

struct BizMomentTypeSpec: Identifiable {
    let type: BizMomentTypeId
    let category: String
    let shortName: String
    let title: String
    let headline: String
    let body: String
    let accent: Color
    let defaultOperatingModel: String?
    let capabilityChoices: [(String, String)]
    let stages: [BizSetupStage]

    var id: String { type.rawValue }
}

enum BusinessMomentCatalog {
    static let types: [BizMomentTypeSpec] = [
        BizMomentTypeSpec(
            type: .tradingDistribution,
            category: "Trading & Distribution",
            shortName: "Trading",
            title: "Buy. Sell. Grow.",
            headline: "Your next big deal starts here.",
            body: "One Moment for trading and distribution. Capabilities stay together — not separate Moments.",
            accent: Color(hex: 0x79E9BC),
            defaultOperatingModel: "OWN_STOCK",
            capabilityChoices: [
                ("BUY_RESELL", "Buy & resell"),
                ("DISTRIBUTE", "Distribute"),
                ("WHOLESALE", "Wholesale"),
                ("DEALERSHIP", "Dealership"),
            ],
            stages: [
                BizSetupStage(id: "identity", title: "Business identity", subtitle: "Name this Moment and how it operates.", fieldKeys: ["momentName", "description", "operatingModel"]),
                BizSetupStage(id: "capabilities", title: "Capabilities", subtitle: "Mixed trading capabilities are allowed.", fieldKeys: ["capabilities"]),
                BizSetupStage(id: "channels", title: "Commercial channels", subtitle: "Where you sell and fulfil.", fieldKeys: ["channels"]),
                BizSetupStage(id: "locations", title: "Locations", subtitle: "Warehouses, hubs, or yards.", fieldKeys: ["locations"]),
                BizSetupStage(id: "inventory", title: "Inventory ownership", subtitle: "Who owns stock in motion.", fieldKeys: ["inventoryOwnership"]),
                BizSetupStage(id: "products", title: "Products & units", subtitle: "Catalog and units of measure.", fieldKeys: ["productsNote"]),
                BizSetupStage(id: "parties", title: "Customers & suppliers", subtitle: "Who you buy from and sell to.", fieldKeys: ["partiesNote"]),
                BizSetupStage(id: "accounts", title: "Financial accounts", subtitle: "Cash, bank, and ledgers used here.", fieldKeys: ["accountsNote"]),
                BizSetupStage(id: "tax", title: "Tax configuration", subtitle: "Applicable tax profile for this Moment.", fieldKeys: ["taxNote"]),
                BizSetupStage(id: "team", title: "Team", subtitle: "Who participates in this Moment.", fieldKeys: ["teamNote"]),
                BizSetupStage(id: "goals", title: "Goals & preferences", subtitle: "Targets and operating preferences.", fieldKeys: ["goalsNote"]),
                BizSetupStage(id: "review", title: "Review & activate", subtitle: "Confirm settings before going live.", fieldKeys: ["reviewAck"]),
            ]
        ),
        BizMomentTypeSpec(
            type: .retailStore,
            category: "Retail Store",
            shortName: "Retail",
            title: "Open for business.",
            headline: "Ready for your first customer?",
            body: "Counter-first retail. No obsolete order or fulfilment workflows.",
            accent: Color(hex: 0x76D9FA),
            defaultOperatingModel: "STORE",
            capabilityChoices: [("RETAIL_SELL", "Retail sell")],
            stages: [
                BizSetupStage(id: "identity", title: "Store identity", subtitle: "Name your store Moment.", fieldKeys: ["momentName", "description"]),
                BizSetupStage(id: "model", title: "Operating model", subtitle: "Counter-first retail posture.", fieldKeys: ["operatingModel"]),
                BizSetupStage(id: "categories", title: "Categories", subtitle: "Product categories and subcategories.", fieldKeys: ["categoriesNote"]),
                BizSetupStage(id: "variants", title: "Variants & units", subtitle: "Sizes, SKUs, and units.", fieldKeys: ["variantsNote"]),
                BizSetupStage(id: "locations", title: "Store locations", subtitle: "Floor, warehouse, or multi-store.", fieldKeys: ["locations"]),
                BizSetupStage(id: "channels", title: "Sales channels", subtitle: "Counter, online, marketplace.", fieldKeys: ["channels"]),
                BizSetupStage(id: "payments", title: "Payment methods", subtitle: "How customers pay.", fieldKeys: ["paymentsNote"]),
                BizSetupStage(id: "accounts", title: "Financial accounts", subtitle: "Till and bank accounts.", fieldKeys: ["accountsNote"]),
                BizSetupStage(id: "inventory", title: "Inventory preferences", subtitle: "Stock tracking preferences.", fieldKeys: ["inventoryOwnership"]),
                BizSetupStage(id: "tax", title: "Tax configuration", subtitle: "Applicable retail tax.", fieldKeys: ["taxNote"]),
                BizSetupStage(id: "opening", title: "Opening stock", subtitle: "Opening stock where supported.", fieldKeys: ["openingStockNote"]),
                BizSetupStage(id: "review", title: "Review & activate", subtitle: "Confirm before opening.", fieldKeys: ["reviewAck"]),
            ]
        ),
        BizMomentTypeSpec(
            type: .manufacturing,
            category: "Manufacturing & Job Work",
            shortName: "Manufacturing",
            title: "Make something great.",
            headline: "Great things are made here.",
            body: "One unified Manufacturing Moment. Capabilities decide what you can do next.",
            accent: Color(hex: 0xFFCF71),
            defaultOperatingModel: "MIXED",
            capabilityChoices: [
                ("STANDARD_PRODUCTION", "Stock production"),
                ("MTO", "Customer-order production"),
                ("GIVE_JOB_WORK", "Outsourced processing"),
                ("TAKE_JOB_WORK", "Customer-owned processing"),
            ],
            stages: [
                BizSetupStage(id: "identity", title: "Manufacturing identity", subtitle: "Name this production Moment.", fieldKeys: ["momentName", "description"]),
                BizSetupStage(id: "capabilities", title: "Operating capabilities", subtitle: "Select what this plant can do.", fieldKeys: ["capabilities", "operatingModel"]),
                BizSetupStage(id: "materials", title: "Raw materials", subtitle: "Inputs you consume.", fieldKeys: ["materialsNote"]),
                BizSetupStage(id: "products", title: "Finished products", subtitle: "What you produce.", fieldKeys: ["productsNote"]),
                BizSetupStage(id: "locations", title: "Locations", subtitle: "Shops, stores, and yards.", fieldKeys: ["locations"]),
                BizSetupStage(id: "units", title: "Units & conversions", subtitle: "Production units of measure.", fieldKeys: ["unitsNote"]),
                BizSetupStage(id: "preferences", title: "Production preferences", subtitle: "How work is planned.", fieldKeys: ["goalsNote"]),
                BizSetupStage(id: "parties", title: "Customers, suppliers, processors", subtitle: "Who you work with.", fieldKeys: ["partiesNote"]),
                BizSetupStage(id: "accounts", title: "Financial configuration", subtitle: "Accounts for this Moment.", fieldKeys: ["accountsNote"]),
                BizSetupStage(id: "review", title: "Review & activate", subtitle: "Confirm manufacturing setup.", fieldKeys: ["reviewAck"]),
            ]
        ),
        BizMomentTypeSpec(
            type: .clientCampaign,
            category: "Marketing · Client Campaign",
            shortName: "Client",
            title: "Make an impact for a client.",
            headline: "Turn ideas into client impact.",
            body: "External client relationship, deliverables, and commercial arrangements.",
            accent: Color(hex: 0xBCA8FA),
            defaultOperatingModel: "CLIENT",
            capabilityChoices: [("SETUP_CAMPAIGN_MODE", "Campaign mode")],
            stages: [
                BizSetupStage(id: "identity", title: "Campaign identity", subtitle: "Name the client campaign.", fieldKeys: ["momentName", "description"]),
                BizSetupStage(id: "client", title: "External client", subtitle: "Who this campaign is for.", fieldKeys: ["clientName"]),
                BizSetupStage(id: "objectives", title: "Campaign objective", subtitle: "What success looks like.", fieldKeys: ["objectives"]),
                BizSetupStage(id: "audience", title: "Audience", subtitle: "Who the campaign reaches.", fieldKeys: ["audienceNote"]),
                BizSetupStage(id: "channels", title: "Channels & deliverables", subtitle: "Where the work runs and what you deliver.", fieldKeys: ["channels", "deliverables"]),
                BizSetupStage(id: "schedule", title: "Schedule", subtitle: "Campaign window and milestones.", fieldKeys: ["scheduleNote"]),
                BizSetupStage(id: "budget", title: "Budget & targets", subtitle: "Spend envelope and campaign targets.", fieldKeys: ["budgetNote", "goalsNote"]),
                BizSetupStage(id: "team", title: "Team", subtitle: "Who participates in this campaign.", fieldKeys: ["teamNote"]),
                BizSetupStage(id: "approvals", title: "Approval policy", subtitle: "Who approves spend, creative, and revisions.", fieldKeys: ["approvalPolicyNote"]),
                BizSetupStage(id: "commercial", title: "Commercial arrangements", subtitle: "Client billing posture (Client Campaign only).", fieldKeys: ["commercialNote"]),
                BizSetupStage(id: "review", title: "Review & activate", subtitle: "Confirm client campaign.", fieldKeys: ["reviewAck"]),
            ]
        ),
        BizMomentTypeSpec(
            type: .ownBusinessCampaign,
            category: "Marketing · Own Business",
            shortName: "Own brand",
            title: "Grow your own brand.",
            headline: "Promote what you already own.",
            body: "No external client. No client invoices, collections, or receivables.",
            accent: Color(hex: 0xE8A0F0),
            defaultOperatingModel: "OWN_BUSINESS",
            capabilityChoices: [("SETUP_CAMPAIGN_MODE", "Campaign mode")],
            stages: [
                BizSetupStage(id: "identity", title: "Campaign identity", subtitle: "Name your brand campaign.", fieldKeys: ["momentName", "description"]),
                BizSetupStage(id: "brand", title: "Own brand, products or services", subtitle: "What this campaign promotes.", fieldKeys: ["brandNote"]),
                BizSetupStage(id: "objectives", title: "Campaign objective", subtitle: "What you want to achieve.", fieldKeys: ["objectives"]),
                BizSetupStage(id: "audience", title: "Audience", subtitle: "Who the campaign reaches.", fieldKeys: ["audienceNote"]),
                BizSetupStage(id: "channels", title: "Channels & activities", subtitle: "Where you will show up and what you will run.", fieldKeys: ["channels", "activitiesNote"]),
                BizSetupStage(id: "schedule", title: "Schedule", subtitle: "Campaign window and milestones.", fieldKeys: ["scheduleNote"]),
                BizSetupStage(id: "budget", title: "Budget & targets", subtitle: "Spend envelope and performance targets.", fieldKeys: ["budgetNote", "goalsNote"]),
                BizSetupStage(id: "team", title: "Team", subtitle: "Who runs this campaign.", fieldKeys: ["teamNote"]),
                BizSetupStage(id: "approvals", title: "Approval policy", subtitle: "Who approves spend, creative, and revisions.", fieldKeys: ["approvalPolicyNote"]),
                BizSetupStage(id: "review", title: "Review & activate", subtitle: "Confirm own-brand campaign.", fieldKeys: ["reviewAck"]),
            ]
        ),
    ]

    static func byApiCode(_ code: String) -> BizMomentTypeSpec? {
        types.first { $0.type.rawValue.caseInsensitiveCompare(code) == .orderedSame }
    }
}
