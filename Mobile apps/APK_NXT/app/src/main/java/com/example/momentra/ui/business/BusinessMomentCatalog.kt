package com.example.momentra.ui.business

import androidx.compose.ui.graphics.Color

/**
 * Authoritative five Business Moment types (backend BIZ_CANONICAL_MOMENT_TYPES)
 * + pack create_moment_v1 / industry guided-setup stage coverage for NXT-B02.
 */
enum class BizMomentTypeId(val apiCode: String) {
    TRADING_DISTRIBUTION("TRADING_DISTRIBUTION"),
    RETAIL_STORE("RETAIL_STORE"),
    MANUFACTURING("MANUFACTURING"),
    CLIENT_CAMPAIGN("CLIENT_CAMPAIGN"),
    OWN_BUSINESS_CAMPAIGN("OWN_BUSINESS_CAMPAIGN"),
}

data class BizSetupStage(
    val id: String,
    val title: String,
    val subtitle: String,
    /** Keys persisted under setupConfig for this stage (coverage, not invented required fields). */
    val fieldKeys: List<String>,
)

data class BizMomentTypeSpec(
    val type: BizMomentTypeId,
    val category: String,
    val shortName: String,
    val title: String,
    val headline: String,
    val body: String,
    val accent: Color,
    val icon: String,
    val defaultOperatingModel: String?,
    val capabilityChoices: List<Pair<String, String>>,
    val stages: List<BizSetupStage>,
)

object BusinessMomentCatalog {
    val types: List<BizMomentTypeSpec> = listOf(
        BizMomentTypeSpec(
            type = BizMomentTypeId.TRADING_DISTRIBUTION,
            category = "Trading & Distribution",
            shortName = "Trading",
            title = "Buy. Sell. Grow.",
            headline = "Your next big deal starts here.",
            body = "One Moment for trading and distribution. Capabilities stay together — not separate Moments.",
            accent = Color(0xFF79E9BC),
            icon = "truck",
            defaultOperatingModel = "OWN_STOCK",
            capabilityChoices = listOf(
                "BUY_RESELL" to "Buy & resell",
                "DISTRIBUTE" to "Distribute",
                "WHOLESALE" to "Wholesale",
                "DEALERSHIP" to "Dealership",
            ),
            stages = listOf(
                BizSetupStage("identity", "Business identity", "Name this Moment and how it operates.", listOf("momentName", "description", "operatingModel")),
                BizSetupStage("capabilities", "Capabilities", "Mixed trading capabilities are allowed.", listOf("capabilities")),
                BizSetupStage("channels", "Commercial channels", "Where you sell and fulfil.", listOf("channels")),
                BizSetupStage("locations", "Locations", "Warehouses, hubs, or yards.", listOf("locations")),
                BizSetupStage("inventory", "Inventory ownership", "Who owns stock in motion.", listOf("inventoryOwnership")),
                BizSetupStage("products", "Products & units", "Catalog and units of measure.", listOf("productsNote")),
                BizSetupStage("parties", "Customers & suppliers", "Who you buy from and sell to.", listOf("partiesNote")),
                BizSetupStage("accounts", "Financial accounts", "Cash, bank, and ledgers used here.", listOf("accountsNote")),
                BizSetupStage("tax", "Tax configuration", "Applicable tax profile for this Moment.", listOf("taxNote")),
                BizSetupStage("team", "Team", "Who participates in this Moment.", listOf("teamNote")),
                BizSetupStage("goals", "Goals & preferences", "Targets and operating preferences.", listOf("goalsNote")),
                BizSetupStage("review", "Review & activate", "Confirm settings before going live.", listOf("reviewAck")),
            ),
        ),
        BizMomentTypeSpec(
            type = BizMomentTypeId.RETAIL_STORE,
            category = "Retail Store",
            shortName = "Retail",
            title = "Open for business.",
            headline = "Ready for your first customer?",
            body = "Counter-first retail. No obsolete order or fulfilment workflows.",
            accent = Color(0xFF76D9FA),
            icon = "store",
            defaultOperatingModel = "STORE",
            capabilityChoices = listOf("RETAIL_SELL" to "Retail sell"),
            stages = listOf(
                BizSetupStage("identity", "Store identity", "Name your store Moment.", listOf("momentName", "description")),
                BizSetupStage("model", "Operating model", "Counter-first retail posture.", listOf("operatingModel")),
                BizSetupStage("categories", "Categories", "Product categories and subcategories.", listOf("categoriesNote")),
                BizSetupStage("variants", "Variants & units", "Sizes, SKUs, and units.", listOf("variantsNote")),
                BizSetupStage("locations", "Store locations", "Floor, warehouse, or multi-store.", listOf("locations")),
                BizSetupStage("channels", "Sales channels", "Counter, online, marketplace.", listOf("channels")),
                BizSetupStage("payments", "Payment methods", "How customers pay.", listOf("paymentsNote")),
                BizSetupStage("accounts", "Financial accounts", "Till and bank accounts.", listOf("accountsNote")),
                BizSetupStage("inventory", "Inventory preferences", "Stock tracking preferences.", listOf("inventoryOwnership")),
                BizSetupStage("tax", "Tax configuration", "Applicable retail tax.", listOf("taxNote")),
                BizSetupStage("opening", "Opening stock", "Opening stock where supported.", listOf("openingStockNote")),
                BizSetupStage("review", "Review & activate", "Confirm before opening.", listOf("reviewAck")),
            ),
        ),
        BizMomentTypeSpec(
            type = BizMomentTypeId.MANUFACTURING,
            category = "Manufacturing & Job Work",
            shortName = "Manufacturing",
            title = "Make something great.",
            headline = "Great things are made here.",
            body = "One unified Manufacturing Moment. Capabilities decide what you can do next.",
            accent = Color(0xFFFFCF71),
            icon = "factory",
            defaultOperatingModel = "MIXED",
            capabilityChoices = listOf(
                "STANDARD_PRODUCTION" to "Stock production",
                "MTO" to "Customer-order production",
                "GIVE_JOB_WORK" to "Outsourced processing",
                "TAKE_JOB_WORK" to "Customer-owned processing",
            ),
            stages = listOf(
                BizSetupStage("identity", "Manufacturing identity", "Name this production Moment.", listOf("momentName", "description")),
                BizSetupStage("capabilities", "Operating capabilities", "Select what this plant can do.", listOf("capabilities", "operatingModel")),
                BizSetupStage("materials", "Raw materials", "Inputs you consume.", listOf("materialsNote")),
                BizSetupStage("products", "Finished products", "What you produce.", listOf("productsNote")),
                BizSetupStage("locations", "Locations", "Shops, stores, and yards.", listOf("locations")),
                BizSetupStage("units", "Units & conversions", "Production units of measure.", listOf("unitsNote")),
                BizSetupStage("preferences", "Production preferences", "How work is planned.", listOf("goalsNote")),
                BizSetupStage("parties", "Customers, suppliers, processors", "Who you work with.", listOf("partiesNote")),
                BizSetupStage("accounts", "Financial configuration", "Accounts for this Moment.", listOf("accountsNote")),
                BizSetupStage("review", "Review & activate", "Confirm manufacturing setup.", listOf("reviewAck")),
            ),
        ),
        BizMomentTypeSpec(
            type = BizMomentTypeId.CLIENT_CAMPAIGN,
            category = "Marketing · Client Campaign",
            shortName = "Client",
            title = "Make an impact for a client.",
            headline = "Turn ideas into client impact.",
            body = "External client relationship, deliverables, and commercial arrangements.",
            accent = Color(0xFFBCA8FA),
            icon = "megaphone",
            defaultOperatingModel = "CLIENT",
            capabilityChoices = listOf("SETUP_CAMPAIGN_MODE" to "Campaign mode"),
            stages = listOf(
                BizSetupStage("identity", "Campaign identity", "Name the client campaign.", listOf("momentName", "description")),
                BizSetupStage("client", "External client", "Who this campaign is for.", listOf("clientName")),
                BizSetupStage("objectives", "Campaign objective", "What success looks like.", listOf("objectives")),
                BizSetupStage("audience", "Audience", "Who the campaign reaches.", listOf("audienceNote")),
                BizSetupStage("channels", "Channels & deliverables", "Where the work runs and what you deliver.", listOf("channels", "deliverables")),
                BizSetupStage("schedule", "Schedule", "Campaign window and milestones.", listOf("scheduleNote")),
                BizSetupStage("budget", "Budget & targets", "Spend envelope and campaign targets.", listOf("budgetNote", "goalsNote")),
                BizSetupStage("team", "Team", "Who participates in this campaign.", listOf("teamNote")),
                BizSetupStage("approvals", "Approval policy", "Who approves spend, creative, and revisions.", listOf("approvalPolicyNote")),
                BizSetupStage("commercial", "Commercial arrangements", "Client billing posture (Client Campaign only).", listOf("commercialNote")),
                BizSetupStage("review", "Review & activate", "Confirm client campaign.", listOf("reviewAck")),
            ),
        ),
        BizMomentTypeSpec(
            type = BizMomentTypeId.OWN_BUSINESS_CAMPAIGN,
            category = "Marketing · Own Business",
            shortName = "Own brand",
            title = "Grow your own brand.",
            headline = "Promote what you already own.",
            body = "No external client. No client invoices, collections, or receivables.",
            accent = Color(0xFFE8A0F0),
            icon = "growth",
            defaultOperatingModel = "OWN_BUSINESS",
            capabilityChoices = listOf("SETUP_CAMPAIGN_MODE" to "Campaign mode"),
            stages = listOf(
                BizSetupStage("identity", "Campaign identity", "Name your brand campaign.", listOf("momentName", "description")),
                BizSetupStage("brand", "Own brand, products or services", "What this campaign promotes.", listOf("brandNote")),
                BizSetupStage("objectives", "Campaign objective", "What you want to achieve.", listOf("objectives")),
                BizSetupStage("audience", "Audience", "Who the campaign reaches.", listOf("audienceNote")),
                BizSetupStage("channels", "Channels & activities", "Where you will show up and what you will run.", listOf("channels", "activitiesNote")),
                BizSetupStage("schedule", "Schedule", "Campaign window and milestones.", listOf("scheduleNote")),
                BizSetupStage("budget", "Budget & targets", "Spend envelope and performance targets.", listOf("budgetNote", "goalsNote")),
                BizSetupStage("team", "Team", "Who runs this campaign.", listOf("teamNote")),
                BizSetupStage("approvals", "Approval policy", "Who approves spend, creative, and revisions.", listOf("approvalPolicyNote")),
                BizSetupStage("review", "Review & activate", "Confirm own-brand campaign.", listOf("reviewAck")),
            ),
        ),
    )

    fun byApiCode(code: String): BizMomentTypeSpec? =
        types.firstOrNull { it.type.apiCode.equals(code, ignoreCase = true) }
}
