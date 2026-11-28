package com.example.momentra.ui.shell.business.setup

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class BusinessSetupFieldModelTest {

    @Test
    fun fieldKindsRoundTripInMinimalSpec() {
        val fields = listOf(
            BusinessSetupFieldSpec("t", "T", "p", BusinessSetupFieldSpec.Kind.Text, helper = "hint"),
            BusinessSetupFieldSpec("c", "C", kind = BusinessSetupFieldSpec.Kind.Choice(listOf("A", "B"))),
            BusinessSetupFieldSpec("m", "M", kind = BusinessSetupFieldSpec.Kind.MultiChoice(listOf("X", "Y"))),
            BusinessSetupFieldSpec("g", "G", kind = BusinessSetupFieldSpec.Kind.Toggle),
            BusinessSetupFieldSpec("d", "D", "date", BusinessSetupFieldSpec.Kind.Date),
            BusinessSetupFieldSpec("r", "R", "Add", BusinessSetupFieldSpec.Kind.RowAction("Add")),
            BusinessSetupFieldSpec("mem", "Mem", kind = BusinessSetupFieldSpec.Kind.MemberList(listOf("You"))),
            BusinessSetupFieldSpec(
                "mod",
                "Mod",
                kind = BusinessSetupFieldSpec.Kind.ModuleList(
                    listOf(BusinessSetupModuleRow("A", "sub-a"), BusinessSetupModuleRow("B")),
                ),
            ),
            BusinessSetupFieldSpec("rev", "Rev", kind = BusinessSetupFieldSpec.Kind.ReviewSummary(listOf("t", "c"))),
            BusinessSetupFieldSpec("ph", "Identity", kind = BusinessSetupFieldSpec.Kind.PanelHeader("Identity")),
        )
        val section = BusinessSetupSectionSpec("s", "S", "", fields)
        val spec = BusinessSetupDocumentSpec(
            typeCode = "TEST",
            familyTitle = "T",
            eyebrow = "e",
            heroTitle = "h",
            heroSubtitle = "sub",
            activateLabel = "Go",
            defaultTitleKey = "t",
            sections = listOf(section),
        )
        val prefs = spec.defaultPreferences()
        assertEquals("", prefs["t"])
        assertEquals("A", prefs["c"])
        assertEquals("X", prefs["m"])
        assertEquals("Yes", prefs["g"])
        assertEquals("", prefs["d"])
        assertEquals("", prefs["r"])
        assertEquals("You", prefs["mem"])
        assertEquals("", prefs["mod"])
        assertEquals("", prefs["rev"])
        assertEquals("", prefs["ph"])
        assertEquals("hint", fields[0].helper)
        assertEquals(10, fields.size)
        val moduleKind = fields[7].kind as BusinessSetupFieldSpec.Kind.ModuleList
        assertEquals("sub-a", moduleKind.modules[0].subtitle)
        assertTrue(BusinessSetupFieldChrome.hasError("bad"))
        assertTrue(!BusinessSetupFieldChrome.hasError(null))
        assertTrue(!BusinessSetupFieldChrome.hasError(""))
    }

    @Test
    fun consumerServiceMatchesFigma71162() {
        val spec = BusinessSetupDocuments.spec("CONSUMER_SERVICE")
        assertEquals("BrightCare Setup", spec.heroTitle)
        assertEquals("Start this business", spec.activateLabel)
        assertEquals("serviceName", spec.defaultTitleKey)
        assertEquals(
            listOf(
                "Business Basics",
                "People & Roles",
                "Channels & Monthly Plan",
                "GST & Tax Details",
                "Review your setup",
            ),
            spec.sectionTitles,
        )
        assertTrue(spec.sections.none { it.id == "network" })
        val keys = spec.sections.flatMap { it.fields.map { f -> f.key } }.toSet()
        assertTrue(keys.containsAll(listOf(
            "serviceName", "companyName", "gstin", "currency", "startDate", "endDate",
            "description", "location", "roles", "channels", "planMonth",
            "monthlyBudget", "monthlyChargeTarget", "targetMetric",
            "gstTracking", "gstRegistration", "gstState", "salePriceIncludesGst",
        )))
        assertTrue(!keys.contains("modules"))
        val channels = spec.sections
            .flatMap { it.fields }
            .first { it.key == "channels" }
            .kind as BusinessSetupFieldSpec.Kind.MultiChoice
        assertEquals(listOf("Studio", "Home", "Online", "Corporate", "Events"), channels.options)
        val roles = spec.sections
            .flatMap { it.fields }
            .first { it.key == "roles" }
            .kind as BusinessSetupFieldSpec.Kind.MultiChoice
        assertEquals(listOf("Owner", "Manager", "Stylist", "Front desk", "Therapist"), roles.options)
    }

    @Test
    fun restaurantMatchesFigma90612() {
        val spec = BusinessSetupDocuments.spec("RESTAURANT_FOOD")
        assertEquals("Spice Route Setup", spec.heroTitle)
        assertEquals("Start this restaurant", spec.activateLabel)
        assertEquals("outletName", spec.defaultTitleKey)
        assertEquals(
            listOf(
                "Business Basics",
                "People & Roles",
                "Channels & Monthly Plan",
                "Kitchen, Menu & Network",
                "GST & Tax Details",
                "Review your setup",
            ),
            spec.sectionTitles,
        )
        val keys = spec.sections.flatMap { it.fields.map { f -> f.key } }.toSet()
        assertTrue(keys.containsAll(listOf(
            "outletName", "companyName", "gstin", "currency", "startDate", "endDate",
            "description", "location", "roles", "channels", "planMonth",
            "monthlyBudget", "monthlyTarget", "targetMetric",
            "gstTracking", "gstRegistration", "gstState", "salePriceIncludesGst",
        )))
        val channels = spec.sections
            .flatMap { it.fields }
            .first { it.key == "channels" }
            .kind as BusinessSetupFieldSpec.Kind.MultiChoice
        assertEquals(listOf("Dine-in", "Direct", "Zomato", "Takeaway", "Swiggy"), channels.options)
        val roles = spec.sections
            .flatMap { it.fields }
            .first { it.key == "roles" }
            .kind as BusinessSetupFieldSpec.Kind.MultiChoice
        assertEquals(listOf("Owner", "Manager", "Cashier", "Kitchen", "Waiter"), roles.options)
        val modules = spec.sections
            .flatMap { it.fields }
            .first { it.key == "modules" }
            .kind as BusinessSetupFieldSpec.Kind.ModuleList
        assertEquals(4, modules.modules.size)
        assertEquals("Menu", modules.modules[0].title)
        assertEquals("Stations", modules.modules[1].title)
        assertEquals("Vendors", modules.modules[2].title)
    }

    @Test
    fun emptyValuesMapDoesNotCrashDefaultPreferences() {
        BusinessSetupFamily.entries.forEach { family ->
            family.chips.forEach { chip ->
                val prefs = BusinessSetupDocuments.spec(chip.typeCode).defaultPreferences()
                assertTrue(prefs.isNotEmpty())
            }
        }
    }

    @Test
    fun clientCampaignMatchesFigma33148FiveSections() {
        val spec = BusinessSetupDocuments.spec("CLIENT_CAMPAIGN")
        assertEquals("Brightline Setup", spec.heroTitle)
        assertEquals(
            "Bring your business, people, and monthly plan together before you start.",
            spec.heroSubtitle,
        )
        assertEquals("Start this business", spec.activateLabel)
        assertEquals("campaignName", spec.defaultTitleKey)
        assertEquals("Client campaign", spec.eyebrow)
        assertEquals(
            listOf(
                "Business Basics",
                "People & Roles",
                "Channels & Monthly Plan",
                "GST & Tax Details",
                "Review your setup",
            ),
            spec.sectionTitles,
        )
        assertTrue(spec.sections.none { it.id == "network" })
        val keys = spec.sections.flatMap { it.fields.map { f -> f.key } }.toSet()
        assertTrue(
            keys.containsAll(
                listOf(
                    "campaignName", "companyName", "clientName", "currency", "startDate", "endDate",
                    "gstin", "campaignPurpose", "roles", "channels", "clientFee",
                    "monthlyBudget", "monthlyTarget", "targetMetric",
                    "gstTracking", "gstRegistration",
                ),
            ),
        )
        assertTrue(!keys.contains("modules"))
        assertTrue(!keys.contains("leadGoal"))
        assertTrue(!keys.contains("billingFrequency"))
        assertTrue(!keys.contains("addPeople"))
        val channels = spec.sections
            .flatMap { it.fields }
            .first { it.key == "channels" }
            .kind as BusinessSetupFieldSpec.Kind.MultiChoice
        assertEquals(
            listOf("Paid social", "Search", "Print", "Influencer", "Events"),
            channels.options,
        )
        val roles = spec.sections
            .flatMap { it.fields }
            .first { it.key == "roles" }
            .kind as BusinessSetupFieldSpec.Kind.MultiChoice
        assertEquals(
            listOf("Owner", "Admin", "Campaign Lead", "Finance", "Approver"),
            roles.options,
        )
    }

    @Test
    fun ownMarketingMatchesMarketingPair() {
        val spec = BusinessSetupDocuments.spec("OWN_BUSINESS_CAMPAIGN")
        assertEquals("Start this business", spec.activateLabel)
        assertEquals(
            listOf(
                "Business Basics",
                "People & Roles",
                "Channels & Monthly Plan",
                "GST & Tax Details",
                "Review your setup",
            ),
            spec.sectionTitles,
        )
        assertTrue(spec.sections.none { it.id == "network" })
    }

    @Test
    fun ownMarketingMatchesFigma38325() {
        val spec = BusinessSetupDocuments.spec("OWN_BUSINESS_CAMPAIGN")
        assertEquals("Harbor & Loom Setup", spec.heroTitle)
        assertTrue(spec.eyebrow.contains("Own"))
        assertEquals("Start this business", spec.activateLabel)
        assertEquals("campaignName", spec.defaultTitleKey)
        assertEquals(
            listOf(
                "Business Basics",
                "People & Roles",
                "Channels & Monthly Plan",
                "GST & Tax Details",
                "Review your setup",
            ),
            spec.sectionTitles,
        )
        assertTrue(spec.sections.none { it.id == "network" })
        val keys = spec.sections.flatMap { it.fields.map { f -> f.key } }.toSet()
        assertTrue(
            keys.containsAll(
                listOf(
                    "brandName", "endDate", "campaignPurpose", "offerType", "promotedProducts",
                    "location", "description", "channels", "marketingBudget", "planMonth",
                    "monthlyBudget", "conversionGoal", "targetMetric", "gstTracking",
                    "gstRegistration", "salePriceIncludesGst",
                ),
            ),
        )
        assertTrue(!keys.contains("modules"))
        assertTrue(!keys.contains("addPeople"))
        val channels = spec.sections
            .flatMap { it.fields }
            .first { it.key == "channels" }
            .kind as BusinessSetupFieldSpec.Kind.MultiChoice
        assertEquals(
            listOf("Paid social", "Search", "Print", "Influencer", "Events", "Store window"),
            channels.options,
        )
        val roles = spec.sections
            .flatMap { it.fields }
            .first { it.key == "roles" }
            .kind as BusinessSetupFieldSpec.Kind.MultiChoice
        assertEquals(
            listOf("Owner", "Admin", "Campaign Lead", "Finance", "Approver"),
            roles.options,
        )
    }

    @Test
    fun tradingActivateLabelIsStartTheBusiness() {
        val trading = BusinessSetupDocuments.spec("TRADING_WHOLESALE")
        val distribution = BusinessSetupDocuments.spec("DISTRIBUTION_DEALERSHIP")
        assertEquals("Start this business", trading.activateLabel)
        assertEquals("Start this business", distribution.activateLabel)
        assertTrue(!trading.sectionTitles.contains("Catalogue, Warehouses & Network"))
        assertEquals(
            com.example.momentra.ui.theme.generated.BusinessDomain.TRADING,
            BusinessSetupTheme.forTypeCode("TRADING_WHOLESALE").domain,
        )
    }

    @Test
    fun distributionMatchesFigma8637FiveSections() {
        val spec = BusinessSetupDocuments.spec("DISTRIBUTION_DEALERSHIP")
        assertEquals("Metro Distribution Setup", spec.heroTitle)
        assertEquals(
            "Bring your business, people, and monthly plan together before you start.",
            spec.heroSubtitle,
        )
        assertEquals("Start this business", spec.activateLabel)
        assertEquals("businessName", spec.defaultTitleKey)
        assertEquals(
            listOf(
                "Business Basics",
                "People & Roles",
                "Channels & Monthly Plan",
                "GST & Tax Details",
                "Review your setup",
            ),
            spec.sectionTitles,
        )
        assertTrue(spec.sections.none { it.id == "network" })
        val keys = spec.sections.flatMap { it.fields.map { f -> f.key } }.toSet()
        assertTrue(
            keys.containsAll(
                listOf(
                    "businessName", "companyName", "gstin", "currency", "startDate", "endDate",
                    "description", "location", "roles", "channels", "planMonth",
                    "monthlyBudget", "monthlyTarget", "targetMetric",
                    "gstTracking", "gstRegistration", "gstState", "salePriceIncludesGst",
                ),
            ),
        )
        assertTrue(!keys.contains("principalBrand"))
        assertTrue(!keys.contains("territory"))
        assertTrue(!keys.contains("routeStyle"))
        assertTrue(!keys.contains("dealerCount"))
        assertTrue(!keys.contains("targetSales"))
        assertTrue(!keys.contains("modules"))
        val channels = spec.sections
            .flatMap { it.fields }
            .first { it.key == "channels" }
            .kind as BusinessSetupFieldSpec.Kind.MultiChoice
        assertEquals(
            listOf("Retail dealers", "Wholesale", "Modern trade", "Van sales"),
            channels.options,
        )
        val roles = spec.sections
            .flatMap { it.fields }
            .first { it.key == "roles" }
            .kind as BusinessSetupFieldSpec.Kind.MultiChoice
        assertEquals(
            listOf("Owner", "Manager", "Route lead", "Warehouse", "Salesman"),
            roles.options,
        )
    }

    @Test
    fun tradingMatchesFigma18833() {
        val spec = BusinessSetupDocuments.spec("TRADING_WHOLESALE")
        assertEquals("Northstar Trading Setup", spec.heroTitle)
        assertEquals("Start this business", spec.activateLabel)
        assertEquals("businessName", spec.defaultTitleKey)
        assertEquals(
            listOf(
                "Business Basics",
                "People & Roles",
                "Channels & Monthly Plan",
                "GST & Tax Details",
                "Review your setup",
            ),
            spec.sectionTitles,
        )
        assertTrue(spec.sections.none { it.id == "network" })
        val keys = spec.sections.flatMap { it.fields.map { f -> f.key } }.toSet()
        assertTrue(keys.containsAll(listOf(
            "businessName", "companyName", "gstin", "currency", "startDate", "endDate",
            "description", "location", "roles", "channels", "planMonth",
            "monthlyBudget", "monthlyTarget", "targetMetric",
            "gstTracking", "gstRegistration", "gstState", "salePriceIncludesGst",
        )))
        assertTrue(!keys.contains("modules"))
        val channels = spec.sections
            .flatMap { it.fields }
            .first { it.key == "channels" }
            .kind as BusinessSetupFieldSpec.Kind.MultiChoice
        assertEquals(listOf("Retail buyers", "Wholesale", "Modern trade", "Online"), channels.options)
        val roles = spec.sections
            .flatMap { it.fields }
            .first { it.key == "roles" }
            .kind as BusinessSetupFieldSpec.Kind.MultiChoice
        assertEquals(listOf("Owner", "Manager", "Sales exec", "Warehouse", "Sales rep"), roles.options)
    }

    @Test
    fun retailStoreMatchesFigma80797FiveSections() {
        val spec = BusinessSetupDocuments.spec("RETAIL_STORE")
        assertEquals("Harbor Mart Setup", spec.heroTitle)
        assertEquals("Start this store", spec.activateLabel)
        assertEquals("storeName", spec.defaultTitleKey)
        assertEquals(
            listOf(
                "Business Basics",
                "People & Roles",
                "Channels & Monthly Plan",
                "GST & Tax Details",
                "Review your setup",
            ),
            spec.sectionTitles,
        )
        assertTrue(spec.sections.none { it.id == "network" })
        val keys = spec.sections.flatMap { it.fields.map { f -> f.key } }.toSet()
        assertTrue(
            keys.containsAll(
                listOf(
                    "storeName", "companyName", "gstin", "currency", "startDate", "endDate",
                    "description", "location", "roles", "channels", "planMonth",
                    "monthlyBudget", "monthlyTarget", "targetMetric",
                    "gstTracking", "gstRegistration", "gstState", "salePriceIncludesGst",
                ),
            ),
        )
        assertTrue(!keys.contains("modules"))
        assertTrue(!keys.contains("posStyle"))
        assertTrue(!keys.contains("locality"))
        val channels = spec.sections
            .flatMap { it.fields }
            .first { it.key == "channels" }
            .kind as BusinessSetupFieldSpec.Kind.MultiChoice
        assertEquals(listOf("Counter", "Home", "Online", "B2B", "Market"), channels.options)
    }

    @Test
    fun retailTrioSectionParity() {
        val expectedLabels = mapOf(
            "RETAIL_STORE" to "Start this store",
            "RESTAURANT_FOOD" to "Start this restaurant",
            "CONSUMER_SERVICE" to "Start this business",
        )
        expectedLabels.forEach { (code, label) ->
            val spec = BusinessSetupDocuments.spec(code)
            assertEquals(label, spec.activateLabel)
            assertTrue(spec.sectionTitles.contains("Business Basics"))
            assertTrue(spec.sectionTitles.contains("People & Roles"))
            assertTrue(spec.sectionTitles.contains("GST & Tax Details"))
            assertTrue(spec.sectionTitles.contains("Review your setup"))
        }
    }

    @Test
    fun manufacturingPairSectionParity() {
        val mfg = BusinessSetupDocuments.spec("STANDARD_PRODUCTION")
        assertEquals("Start this business", mfg.activateLabel)
        assertTrue(mfg.sectionTitles.contains("Business Basics"))
        assertTrue(mfg.sectionTitles.contains("People & Roles"))
        assertTrue(mfg.sectionTitles.contains("GST & Tax Details"))
        assertTrue(mfg.sectionTitles.contains("Review your setup"))

        val mto = BusinessSetupDocuments.spec("MADE_TO_ORDER")
        assertEquals("Activate Moment", mto.activateLabel)
        assertEquals("Job order", mto.eyebrow)
        assertEquals("businessName", mto.defaultTitleKey)
        assertEquals("Forge & Form Setup", mto.heroTitle)
        assertTrue(mto.sectionTitles.contains("Business Basics"))
        assertTrue(mto.sectionTitles.contains("People & Roles"))
        assertTrue(mto.sectionTitles.contains("Job order · Quotes & order approval"))
        assertTrue(mto.sectionTitles.contains("GST & Tax Details"))
        assertTrue(mto.sectionTitles.contains("Activate"))
        assertTrue(!mto.sectionTitles.any { it.contains("Plan · Monthly") || it == "Channels & Monthly Plan" })
        val keys = mto.sections.flatMap { s -> s.fields.map { it.key } }.toSet()
        assertTrue(keys.containsAll(listOf(
            "businessName", "companyName", "monthlyBudget", "monthlyTarget",
            "channels", "targetMetric", "gstRegistered", "priceIncludesGst",
            "quoteValidity", "specificationTemplate", "orderApproval", "jobOnConfirm",
            "productsBomNote",
        )))
        assertTrue(!keys.contains("planMonth"))
    }

    @Test
    fun requiredTitleKeyPresentOnEveryDocument() {
        BusinessSetupFamily.entries.forEach { family ->
            family.chips.forEach { chip ->
                val spec = BusinessSetupDocuments.spec(chip.typeCode)
                val keys = spec.sections.flatMap { it.fields.map { f -> f.key } }.toSet()
                assertTrue(keys.contains(spec.defaultTitleKey))
            }
        }
    }

    @Test
    fun allNineSetupsUseCurrencyDropdownOptions() {
        val expected = listOf(
            "INR · Indian Rupee (₹)",
            "USD · US Dollar ($)",
            "EUR · Euro (€)",
            "GBP · British Pound (£)",
            "AED · UAE Dirham (د.إ)",
        )
        listOf(
            "CLIENT_CAMPAIGN", "OWN_BUSINESS_CAMPAIGN", "TRADING_WHOLESALE",
            "DISTRIBUTION_DEALERSHIP", "RETAIL_STORE", "RESTAURANT_FOOD",
            "CONSUMER_SERVICE", "STANDARD_PRODUCTION", "MADE_TO_ORDER",
        ).forEach { code ->
            val field = BusinessSetupDocuments.spec(code).sections
                .flatMap { it.fields }.first { it.key == "currency" }
            assertTrue(field.kind is BusinessSetupFieldSpec.Kind.Choice)
            assertEquals(expected, (field.kind as BusinessSetupFieldSpec.Kind.Choice).options)
        }
    }

    @Test
    fun noDocumentLabelsItsPrimaryFieldBusinessName() {
        listOf(
            "CLIENT_CAMPAIGN", "OWN_BUSINESS_CAMPAIGN", "TRADING_WHOLESALE",
            "DISTRIBUTION_DEALERSHIP", "RETAIL_STORE", "RESTAURANT_FOOD",
            "CONSUMER_SERVICE", "STANDARD_PRODUCTION", "MADE_TO_ORDER",
        ).forEach { code ->
            val labels = BusinessSetupDocuments.spec(code).sections
                .flatMap { it.fields }
                .map { it.label }
            assertFalse("$code still says Business name", labels.contains("Business name"))
        }
    }

    @Test
    fun theFiveSharedNameFieldsAreLabelledBrandName() {
        listOf(
            "TRADING_WHOLESALE",
            "DISTRIBUTION_DEALERSHIP",
            "CONSUMER_SERVICE",
            "STANDARD_PRODUCTION",
            "MADE_TO_ORDER",
        ).forEach { code ->
            val spec = BusinessSetupDocuments.spec(code)
            val primary = spec.sections.flatMap { it.fields }
                .first { it.key == spec.defaultTitleKey }
            assertEquals("$code primary field label", "Brand name", primary.label)
        }
    }

    @Test
    fun brandNameRelabelKeepsTheStoredKey() {
        assertEquals("businessName", BusinessSetupDocuments.spec("TRADING_WHOLESALE").defaultTitleKey)
        assertEquals("businessName", BusinessSetupDocuments.spec("DISTRIBUTION_DEALERSHIP").defaultTitleKey)
        assertEquals("serviceName", BusinessSetupDocuments.spec("CONSUMER_SERVICE").defaultTitleKey)
        assertEquals("businessName", BusinessSetupDocuments.spec("STANDARD_PRODUCTION").defaultTitleKey)
        assertEquals("businessName", BusinessSetupDocuments.spec("MADE_TO_ORDER").defaultTitleKey)
    }

    @Test
    fun unrenamedNameFieldsKeepTheirDistinctLabels() {
        assertEquals(
            "Campaign name",
            BusinessSetupDocuments.spec("CLIENT_CAMPAIGN").sections.flatMap { it.fields }
                .first { it.key == "campaignName" }.label,
        )
        assertEquals(
            "Campaign name",
            BusinessSetupDocuments.spec("OWN_BUSINESS_CAMPAIGN").sections.flatMap { it.fields }
                .first { it.key == "campaignName" }.label,
        )
        assertEquals(
            "Store name",
            BusinessSetupDocuments.spec("RETAIL_STORE").sections.flatMap { it.fields }
                .first { it.key == "storeName" }.label,
        )
        assertEquals(
            "Restaurant name",
            BusinessSetupDocuments.spec("RESTAURANT_FOOD").sections.flatMap { it.fields }
                .first { it.key == "outletName" }.label,
        )
    }

    @Test
    fun marketingPromotedBrandIsDistinctFromBrandName() {
        listOf("CLIENT_CAMPAIGN", "OWN_BUSINESS_CAMPAIGN").forEach { code ->
            val labels = BusinessSetupDocuments.spec(code).sections
                .flatMap { it.fields }
                .map { it.label }
            assertTrue("$code missing promoted-brand / product", labels.contains("Promoted brand / product"))
            assertFalse("$code still has the ambiguous label", labels.contains("Promoted brand"))
        }
    }

    @Test
    fun allNineTargetMetricsAreChoiceChips() {
        val expected = mapOf(
            "CLIENT_CAMPAIGN" to listOf("Leads", "Reach", "Clicks", "Sales", "Client billing", "Custom"),
            "OWN_BUSINESS_CAMPAIGN" to listOf("Leads", "Reach", "Clicks", "Attributed sales", "Engagements", "Custom"),
            "TRADING_WHOLESALE" to listOf("Revenue", "Orders", "Count"),
            "DISTRIBUTION_DEALERSHIP" to listOf("Revenue", "Orders", "Count"),
            "RETAIL_STORE" to listOf("Revenue", "Orders", "Count"),
            "RESTAURANT_FOOD" to listOf("Revenue", "Orders", "Count"),
            "CONSUMER_SERVICE" to listOf("Revenue", "Appointments", "Count"),
            "STANDARD_PRODUCTION" to listOf(
                "Invoiced value (or accepted job units)",
                "Production output",
                "Delivery count",
                "Orders",
            ),
            "MADE_TO_ORDER" to listOf(
                "Invoiced value (or accepted job units)",
                "Production output",
                "Delivery count",
                "Orders",
            ),
        )
        expected.forEach { (code, options) ->
            val kind = BusinessSetupDocuments.spec(code).sections
                .flatMap { it.fields }
                .first { it.key == "targetMetric" }
                .kind as BusinessSetupFieldSpec.Kind.Choice
            assertEquals(code, options, kind.options)
        }
    }

    @Test
    fun clientCampaignFigma33148TwoColumnRowsAndOrder() {
        val spec = BusinessSetupDocuments.spec("CLIENT_CAMPAIGN")
        val basics = spec.sections.first { it.id == "basics" }
        val rows = BusinessSetupFieldRowPair.rows(basics.fields, spec.pairs)
        val pairKeys = rows.filter { it.second != null }.map { it.first.key to it.second!!.key }
        assertEquals(listOf("startDate" to "endDate", "currency" to "gstin"), pairKeys)
        assertEquals(
            listOf("campaignName", "companyName", "startDate", "endDate", "currency", "gstin"),
            basics.fields.filter { it.kind !is BusinessSetupFieldSpec.Kind.PanelHeader }.map { it.key }.take(6),
        )
        val purpose = basics.fields.first { it.key == "campaignPurpose" }.kind
        assertTrue(purpose is BusinessSetupFieldSpec.Kind.MultiChoice)
        assertTrue(basics.fields.any { it.key == "offerType" })
        val channels = spec.sections.first { it.id == "channels" }
        val budgetOrder = channels.fields.map { it.key }.filter {
            it in setOf("campaignBudget", "clientApprovedMediaBudget", "agencyOperatingBudget", "planMonth", "monthlyBudget")
        }
        assertEquals(
            listOf("campaignBudget", "clientApprovedMediaBudget", "agencyOperatingBudget", "planMonth", "monthlyBudget"),
            budgetOrder,
        )
        assertEquals("Why", BusinessSetupDocuments.sectionNote("CLIENT_CAMPAIGN", "channels")?.first)
        assertEquals(null, BusinessSetupDocuments.sectionNote("RETAIL_STORE", "channels"))
    }

    @Test
    fun pairFallsBackToFullWidthWhenPartnerHidden() {
        val spec = BusinessSetupDocuments.spec("CLIENT_CAMPAIGN")
        val basics = spec.sections.first { it.id == "basics" }.fields.filterNot { it.key == "gstin" }
        val currencyRow = BusinessSetupFieldRowPair.rows(basics, spec.pairs).first { it.first.key == "currency" }
        assertEquals(null, currencyRow.second)
    }

    @Test
    fun compactCurrencyAndAmountHelperDisplay() {
        assertEquals("INR ₹", BusinessSetupFieldRowPair.compactCurrency("INR · Indian Rupee (₹)"))
        assertEquals("USD $", BusinessSetupFieldRowPair.compactCurrency("USD · US Dollar ($)"))
        assertEquals("XYZ", BusinessSetupFieldRowPair.compactCurrency("XYZ"))
        assertEquals("", BusinessSetupAmountFormatting.visibleHelper("Amount"))
        assertEquals("Optional", BusinessSetupAmountFormatting.visibleHelper("Amount · Optional"))
        assertEquals("Amount / count", BusinessSetupAmountFormatting.visibleHelper("Amount / count"))
        assertEquals("30,000", BusinessSetupAmountFormatting.displayAmount("30000"))
        assertEquals("5,50,000", BusinessSetupAmountFormatting.displayAmount("5,50,000"))
        assertEquals("", BusinessSetupAmountFormatting.displayAmount(""))
    }

    // CM-18 Client Campaign extras (Figma 5:33148)

    @Test
    fun clientCampaignHasPaymentTermsAndTaxPaired() {
        val spec = BusinessSetupDocuments.spec("CLIENT_CAMPAIGN")
        val fields = spec.sections.flatMap { it.fields }
        val terms = fields.first { it.key == "paymentTerms" }.kind as BusinessSetupFieldSpec.Kind.Choice
        assertEquals(listOf("Due on receipt", "Net 7", "Net 15", "Net 30", "Net 45", "Net 60"), terms.options)
        val tax = fields.first { it.key == "taxRate" }.kind as BusinessSetupFieldSpec.Kind.Choice
        assertEquals(listOf("GST 18%", "GST 12%", "GST 5%", "GST 0%", "Exempt"), tax.options)
        assertEquals("taxRate", spec.pairs["paymentTerms"])
        assertTrue(BusinessSetupClientCampaign.DROPDOWN_KEYS.containsAll(listOf("currency", "paymentTerms", "taxRate")))
    }

    @Test
    fun clientCampaignBadgesOnlyForFilledFields() {
        assertEquals("Client only", BusinessSetupClientCampaign.badge("clientName", "Northstar"))
        assertEquals("Invoiced", BusinessSetupClientCampaign.badge("clientFee", "1,20,000"))
        assertEquals("Primary", BusinessSetupClientCampaign.badge("monthlyTarget", "300"))
        assertEquals(null, BusinessSetupClientCampaign.badge("clientName", "  "))
        assertEquals(null, BusinessSetupClientCampaign.badge("campaignBudget", "550000"))
        assertEquals("3 selected.", BusinessSetupClientCampaign.selectedCountText("Paid social|Print|Events"))
        assertEquals(null, BusinessSetupClientCampaign.selectedCountText(""))
    }

    @Test
    fun clientCampaignModeCardAndReviewFromValues() {
        val values = mapOf(
            "campaignName" to "Skyline Phase II",
            "companyName" to "Brightline Creative",
            "clientName" to "Northstar Residences",
            "currency" to "INR · Indian Rupee (₹)",
            "startDate" to "01 Nov 2026",
            "channels" to "Paid social|Print",
            "monthlyBudget" to "5,50,000",
            "monthlyTarget" to "300",
        )
        assertEquals("Brightline Creative for Northstar Residences", BusinessSetupClientCampaign.modeSubtitle(values))
        assertEquals(null, BusinessSetupClientCampaign.modeSubtitle(emptyMap()))
        assertEquals("BC", BusinessSetupClientCampaign.modeInitials(values, "x"))
        assertEquals("Client Campaign · INR · 01 Nov 2026 · Still open", BusinessSetupClientCampaign.momentLine(values))
        assertEquals("Client Campaign", BusinessSetupClientCampaign.momentLine(emptyMap()))
        assertEquals("Channels · Paid social, Print", BusinessSetupClientCampaign.channelsLine(values))
        assertEquals(null, BusinessSetupClientCampaign.channelsLine(emptyMap()))
        assertEquals(2, BusinessSetupClientCampaign.readinessLines(values).size)
        assertTrue(BusinessSetupClientCampaign.isReadyToStart(values))
        val missing = values + ("monthlyBudget" to "")
        assertEquals(listOf("Name, currency and channels are set."), BusinessSetupClientCampaign.readinessLines(missing))
        assertFalse(BusinessSetupClientCampaign.isReadyToStart(missing))
    }

    @Test
    fun clientCampaignTeamCardsUseRealMembersOnly() {
        val members = BusinessSetupClientCampaign.members(
            listOf(
                com.example.momentra.data.api.CompanyMemberDto("1", "u1", "OWNER", "ACTIVE", "Kiran Rao", isSelf = true),
                com.example.momentra.data.api.CompanyMemberDto("2", "u2", "ADMIN", "ACTIVE", "Arjun Shah"),
                com.example.momentra.data.api.CompanyMemberDto("3", "u3", "MEMBER", "INVITED", "Meera Patel"),
                com.example.momentra.data.api.CompanyMemberDto("4", "u4", "MEMBER", "LEFT", "Gone"),
            ),
        )
        assertEquals(3, members.size)
        assertEquals("Kiran Rao", BusinessSetupClientCampaign.me(members)?.name)
        assertEquals(2, BusinessSetupClientCampaign.others(members).size)
        assertEquals(1, BusinessSetupClientCampaign.pendingCount(members))
        assertEquals("Invite sent · Team Member", BusinessSetupClientCampaign.memberSubtitle(members[2]))
        assertEquals("Added · Admin", BusinessSetupClientCampaign.memberSubtitle(members[1]))
        assertEquals("Team on Brightline", BusinessSetupClientCampaign.teamTitle("Brightline"))
        assertEquals("Team", BusinessSetupClientCampaign.teamTitle(""))
        assertEquals(
            "Kiran can open Brightline without a manager. Invite is not approval and not payment.",
            BusinessSetupClientCampaign.noApprovalText(members[0], "Brightline"),
        )
        assertEquals(null, BusinessSetupClientCampaign.noApprovalText(members[1], "Brightline"))
        assertEquals(null, BusinessSetupClientCampaign.noApprovalText(members[0], " "))
        assertEquals(null, BusinessSetupClientCampaign.noApprovalText(null, "Brightline"))
        assertEquals("KR", members[0].initials)
    }
}
