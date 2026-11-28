import Foundation
import Testing
@testable import momentra

struct BusinessSetupFieldModelTests {

    @Test func fieldKindsRoundTripInMinimalSpec() {
        let fields: [BusinessSetupFieldSpec] = [
            BusinessSetupFieldSpec(key: "t", label: "T", placeholder: "p", kind: .text, helper: "hint"),
            BusinessSetupFieldSpec(key: "c", label: "C", placeholder: "", kind: .choice(["A", "B"])),
            BusinessSetupFieldSpec(key: "m", label: "M", placeholder: "", kind: .multiChoice(["X", "Y"])),
            BusinessSetupFieldSpec(key: "g", label: "G", placeholder: "", kind: .toggle),
            BusinessSetupFieldSpec(key: "d", label: "D", placeholder: "date", kind: .date),
            BusinessSetupFieldSpec(key: "r", label: "R", placeholder: "Add", kind: .rowAction("Add")),
            BusinessSetupFieldSpec(key: "mem", label: "Mem", placeholder: "", kind: .memberList(["You"])),
            BusinessSetupFieldSpec(
                key: "mod",
                label: "Mod",
                placeholder: "",
                kind: .moduleList([
                    BusinessSetupModuleRow("A", subtitle: "sub-a"),
                    BusinessSetupModuleRow("B"),
                ])
            ),
            BusinessSetupFieldSpec(key: "rev", label: "Rev", placeholder: "", kind: .reviewSummary(["t", "c"])),
            BusinessSetupFieldSpec(key: "ph", label: "Identity", placeholder: "", kind: .panelHeader("Identity")),
        ]
        let section = BusinessSetupSectionSpec(id: "s", title: "S", subtitle: "", fields: fields)
        let spec = BusinessSetupDocumentSpec(
            typeCode: "TEST",
            familyTitle: "T",
            eyebrow: "e",
            heroTitle: "h",
            heroSubtitle: "sub",
            activateLabel: "Go",
            defaultTitleKey: "t",
            sections: [section]
        )
        let prefs = spec.defaultPreferences
        #expect(prefs["t"] == "")
        #expect(prefs["c"] == "A")
        #expect(prefs["m"] == "X")
        #expect(prefs["g"] == "Yes")
        #expect(prefs["d"] == "")
        #expect(prefs["r"] == "")
        #expect(prefs["mem"] == "You")
        #expect(prefs["mod"] == "")
        #expect(prefs["rev"] == "")
        #expect(prefs["ph"] == "")
        #expect(fields[0].helper == "hint")
        #expect(fields.count == 10)
        if case .moduleList(let modules) = fields[7].kind {
            #expect(modules[0].subtitle == "sub-a")
        } else {
            Issue.record("expected moduleList")
        }
        #expect(BusinessSetupFieldChrome.hasError("bad"))
        #expect(!BusinessSetupFieldChrome.hasError(nil))
        #expect(!BusinessSetupFieldChrome.hasError(""))
    }

    @Test func consumerServiceMatchesFigma71162() {
        let spec = BusinessSetupDocuments.spec(for: "CONSUMER_SERVICE")
        #expect(spec.heroTitle == "BrightCare Setup")
        #expect(spec.activateLabel == "Start this business")
        #expect(spec.defaultTitleKey == "serviceName")
        #expect(spec.sectionTitles == [
            "Business Basics",
            "People & Roles",
            "Channels & Monthly Plan",
            "GST & Tax Details",
            "Review your setup",
        ])
        #expect(spec.sections.allSatisfy { $0.id != "network" })
        let keys = Set(spec.sections.flatMap { $0.fields.map(\.key) })
        for key in [
            "serviceName", "companyName", "gstin", "currency", "startDate", "endDate",
            "description", "location", "roles", "channels", "planMonth",
            "monthlyBudget", "monthlyChargeTarget", "targetMetric",
            "gstTracking", "gstRegistration", "gstState", "salePriceIncludesGst",
        ] {
            #expect(keys.contains(key))
        }
        #expect(!keys.contains("modules"))
        let channelsField = spec.sections.flatMap(\.fields).first { $0.key == "channels" }
        if case .multiChoice(let options) = channelsField?.kind {
            #expect(options == ["Studio", "Home", "Online", "Corporate", "Events"])
        } else {
            Issue.record("channels missing")
        }
        let rolesField = spec.sections.flatMap(\.fields).first { $0.key == "roles" }
        if case .multiChoice(let options) = rolesField?.kind {
            #expect(options == ["Owner", "Manager", "Stylist", "Front desk", "Therapist"])
        } else {
            Issue.record("roles missing")
        }
    }

    @Test func restaurantMatchesFigma90612() {
        let spec = BusinessSetupDocuments.spec(for: "RESTAURANT_FOOD")
        #expect(spec.heroTitle == "Spice Route Setup")
        #expect(spec.activateLabel == "Start this restaurant")
        #expect(spec.defaultTitleKey == "outletName")
        #expect(spec.sectionTitles == [
            "Business Basics",
            "People & Roles",
            "Channels & Monthly Plan",
            "Kitchen, Menu & Network",
            "GST & Tax Details",
            "Review your setup",
        ])
        let keys = Set(spec.sections.flatMap { $0.fields.map(\.key) })
        for key in [
            "outletName", "companyName", "gstin", "currency", "startDate", "endDate",
            "description", "location", "roles", "channels", "planMonth",
            "monthlyBudget", "monthlyTarget", "targetMetric",
            "gstTracking", "gstRegistration", "gstState", "salePriceIncludesGst",
        ] {
            #expect(keys.contains(key))
        }
        let channelsField = spec.sections.flatMap(\.fields).first { $0.key == "channels" }
        if case .multiChoice(let options) = channelsField?.kind {
            #expect(options == ["Dine-in", "Direct", "Zomato", "Takeaway", "Swiggy"])
        } else {
            Issue.record("channels missing")
        }
        let rolesField = spec.sections.flatMap(\.fields).first { $0.key == "roles" }
        if case .multiChoice(let options) = rolesField?.kind {
            #expect(options == ["Owner", "Manager", "Cashier", "Kitchen", "Waiter"])
        } else {
            Issue.record("roles missing")
        }
        let modulesField = spec.sections.flatMap(\.fields).first { $0.key == "modules" }
        if case .moduleList(let modules) = modulesField?.kind {
            #expect(modules.count == 4)
            #expect(modules[0].title == "Menu")
            #expect(modules[1].title == "Stations")
            #expect(modules[2].title == "Vendors")
        } else {
            Issue.record("modules missing")
        }
    }

    @Test func emptyValuesMapDoesNotCrashDefaultPreferences() {
        for family in BusinessSetupFamily.allCases {
            for chip in family.chips {
                let prefs = BusinessSetupDocuments.spec(for: chip.typeCode).defaultPreferences
                #expect(!prefs.isEmpty)
            }
        }
    }

    @Test func clientCampaignMatchesFigma33148FiveSections() {
        let spec = BusinessSetupDocuments.spec(for: "CLIENT_CAMPAIGN")
        #expect(spec.heroTitle == "Brightline Setup")
        #expect(spec.heroSubtitle == "Bring your business, people, and monthly plan together before you start.")
        #expect(spec.activateLabel == "Start this business")
        #expect(spec.defaultTitleKey == "campaignName")
        #expect(spec.eyebrow == "Client campaign")
        #expect(spec.sectionTitles == [
            "Business Basics",
            "People & Roles",
            "Channels & Monthly Plan",
            "GST & Tax Details",
            "Review your setup",
        ])
        #expect(spec.sections.allSatisfy { $0.id != "network" })
        let keys = Set(spec.sections.flatMap { $0.fields.map(\.key) })
        for key in [
            "campaignName", "companyName", "clientName", "currency", "startDate", "endDate",
            "gstin", "campaignPurpose", "roles", "channels", "clientFee",
            "monthlyBudget", "monthlyTarget", "targetMetric",
            "gstTracking", "gstRegistration",
        ] {
            #expect(keys.contains(key))
        }
        #expect(!keys.contains("modules"))
        #expect(!keys.contains("leadGoal"))
        #expect(!keys.contains("billingFrequency"))
        #expect(!keys.contains("addPeople"))
        let channelsField = spec.sections.flatMap(\.fields).first { $0.key == "channels" }
        if case .multiChoice(let options) = channelsField?.kind {
            #expect(options == ["Paid social", "Search", "Print", "Influencer", "Events"])
        } else {
            Issue.record("channels missing")
        }
        let rolesField = spec.sections.flatMap(\.fields).first { $0.key == "roles" }
        if case .multiChoice(let options) = rolesField?.kind {
            #expect(options == ["Owner", "Admin", "Campaign Lead", "Finance", "Approver"])
        } else {
            Issue.record("roles missing")
        }
    }

    @Test func ownMarketingMatchesMarketingPair() {
        let spec = BusinessSetupDocuments.spec(for: "OWN_BUSINESS_CAMPAIGN")
        #expect(spec.activateLabel == "Start this business")
        #expect(spec.sectionTitles == [
            "Business Basics",
            "People & Roles",
            "Channels & Monthly Plan",
            "GST & Tax Details",
            "Review your setup",
        ])
        #expect(spec.sections.allSatisfy { $0.id != "network" })
    }

    @Test func ownMarketingMatchesFigma38325() {
        let spec = BusinessSetupDocuments.spec(for: "OWN_BUSINESS_CAMPAIGN")
        #expect(spec.heroTitle == "Harbor & Loom Setup")
        #expect(spec.eyebrow.contains("Own"))
        #expect(spec.activateLabel == "Start this business")
        #expect(spec.defaultTitleKey == "campaignName")
        #expect(spec.sectionTitles == [
            "Business Basics",
            "People & Roles",
            "Channels & Monthly Plan",
            "GST & Tax Details",
            "Review your setup",
        ])
        #expect(spec.sections.allSatisfy { $0.id != "network" })
        let keys = Set(spec.sections.flatMap { $0.fields.map(\.key) })
        for key in [
            "brandName", "endDate", "campaignPurpose", "offerType", "promotedProducts", "location",
            "description", "channels", "marketingBudget", "planMonth", "monthlyBudget",
            "conversionGoal", "targetMetric", "gstTracking", "gstRegistration", "salePriceIncludesGst",
        ] {
            #expect(keys.contains(key))
        }
        #expect(!keys.contains("modules"))
        #expect(!keys.contains("addPeople"))
        let channelsField = spec.sections.flatMap(\.fields).first { $0.key == "channels" }
        if case .multiChoice(let options) = channelsField?.kind {
            #expect(options == [
                "Paid social", "Search", "Print", "Influencer", "Events", "Store window",
            ])
        } else {
            Issue.record("channels missing")
        }
        let rolesField = spec.sections.flatMap(\.fields).first { $0.key == "roles" }
        if case .multiChoice(let options) = rolesField?.kind {
            #expect(options == ["Owner", "Admin", "Campaign Lead", "Finance", "Approver"])
        } else {
            Issue.record("roles missing")
        }
    }

    @Test func tradingActivateLabelIsStartTheBusiness() {
        let trading = BusinessSetupDocuments.spec(for: "TRADING_WHOLESALE")
        let distribution = BusinessSetupDocuments.spec(for: "DISTRIBUTION_DEALERSHIP")
        #expect(trading.activateLabel == "Start this business")
        #expect(distribution.activateLabel == "Start this business")
        #expect(!trading.sectionTitles.contains("Catalogue, Warehouses & Network"))
        #expect(BusinessSetupTheme.forTypeCode("TRADING_WHOLESALE").domain == .trading)
    }

    @Test func distributionMatchesFigma8637FiveSections() {
        let spec = BusinessSetupDocuments.spec(for: "DISTRIBUTION_DEALERSHIP")
        #expect(spec.heroTitle == "Metro Distribution Setup")
        #expect(spec.heroSubtitle == "Bring your business, people, and monthly plan together before you start.")
        #expect(spec.activateLabel == "Start this business")
        #expect(spec.defaultTitleKey == "businessName")
        #expect(spec.sectionTitles == [
            "Business Basics",
            "People & Roles",
            "Channels & Monthly Plan",
            "GST & Tax Details",
            "Review your setup",
        ])
        #expect(spec.sections.allSatisfy { $0.id != "network" })
        let keys = Set(spec.sections.flatMap { $0.fields.map(\.key) })
        for key in [
            "businessName", "companyName", "gstin", "currency", "startDate", "endDate",
            "description", "location", "roles", "channels", "planMonth",
            "monthlyBudget", "monthlyTarget", "targetMetric",
            "gstTracking", "gstRegistration", "gstState", "salePriceIncludesGst",
        ] {
            #expect(keys.contains(key))
        }
        #expect(!keys.contains("principalBrand"))
        #expect(!keys.contains("territory"))
        #expect(!keys.contains("routeStyle"))
        #expect(!keys.contains("dealerCount"))
        #expect(!keys.contains("targetSales"))
        #expect(!keys.contains("modules"))
        let channelsField = spec.sections.flatMap(\.fields).first { $0.key == "channels" }
        if case .multiChoice(let options) = channelsField?.kind {
            #expect(options == ["Retail dealers", "Wholesale", "Modern trade", "Van sales"])
        } else {
            Issue.record("channels missing")
        }
        let rolesField = spec.sections.flatMap(\.fields).first { $0.key == "roles" }
        if case .multiChoice(let options) = rolesField?.kind {
            #expect(options == ["Owner", "Manager", "Route lead", "Warehouse", "Salesman"])
        } else {
            Issue.record("roles missing")
        }
    }

    @Test func tradingMatchesFigma18833() {
        let spec = BusinessSetupDocuments.spec(for: "TRADING_WHOLESALE")
        #expect(spec.heroTitle == "Northstar Trading Setup")
        #expect(spec.activateLabel == "Start this business")
        #expect(spec.defaultTitleKey == "businessName")
        #expect(spec.sectionTitles == [
            "Business Basics",
            "People & Roles",
            "Channels & Monthly Plan",
            "GST & Tax Details",
            "Review your setup",
        ])
        #expect(spec.sections.allSatisfy { $0.id != "network" })
        let keys = Set(spec.sections.flatMap { $0.fields.map(\.key) })
        for key in [
            "businessName", "companyName", "gstin", "currency", "startDate", "endDate",
            "description", "location", "roles", "channels", "planMonth",
            "monthlyBudget", "monthlyTarget", "targetMetric",
            "gstTracking", "gstRegistration", "gstState", "salePriceIncludesGst",
        ] {
            #expect(keys.contains(key))
        }
        #expect(!keys.contains("modules"))
        let channelsField = spec.sections.flatMap(\.fields).first { $0.key == "channels" }
        if case .multiChoice(let options) = channelsField?.kind {
            #expect(options == ["Retail buyers", "Wholesale", "Modern trade", "Online"])
        } else {
            Issue.record("channels missing")
        }
        let rolesField = spec.sections.flatMap(\.fields).first { $0.key == "roles" }
        if case .multiChoice(let options) = rolesField?.kind {
            #expect(options == ["Owner", "Manager", "Sales exec", "Warehouse", "Sales rep"])
        } else {
            Issue.record("roles missing")
        }
    }

    @Test func retailStoreMatchesFigma80797FiveSections() {
        let spec = BusinessSetupDocuments.spec(for: "RETAIL_STORE")
        #expect(spec.heroTitle == "Harbor Mart Setup")
        #expect(spec.activateLabel == "Start this store")
        #expect(spec.defaultTitleKey == "storeName")
        #expect(spec.sectionTitles == [
            "Business Basics",
            "People & Roles",
            "Channels & Monthly Plan",
            "GST & Tax Details",
            "Review your setup",
        ])
        #expect(spec.sections.allSatisfy { $0.id != "network" })
        let keys = Set(spec.sections.flatMap { $0.fields.map(\.key) })
        for key in [
            "storeName", "companyName", "gstin", "currency", "startDate", "endDate",
            "description", "location", "roles", "channels", "planMonth",
            "monthlyBudget", "monthlyTarget", "targetMetric",
            "gstTracking", "gstRegistration", "gstState", "salePriceIncludesGst",
        ] {
            #expect(keys.contains(key))
        }
        #expect(!keys.contains("modules"))
        #expect(!keys.contains("posStyle"))
        #expect(!keys.contains("locality"))
        let channelsField = spec.sections.flatMap(\.fields).first { $0.key == "channels" }
        if case .multiChoice(let options) = channelsField?.kind {
            #expect(options == ["Counter", "Home", "Online", "B2B", "Market"])
        } else {
            Issue.record("channels missing")
        }
    }

    @Test func retailTrioSectionParity() {
        let expectedLabels = [
            "RETAIL_STORE": "Start this store",
            "RESTAURANT_FOOD": "Start this restaurant",
            "CONSUMER_SERVICE": "Start this business",
        ]
        for (code, label) in expectedLabels {
            let spec = BusinessSetupDocuments.spec(for: code)
            #expect(spec.activateLabel == label)
            #expect(spec.sectionTitles.contains("Business Basics"))
            #expect(spec.sectionTitles.contains("People & Roles"))
            #expect(spec.sectionTitles.contains("GST & Tax Details"))
            #expect(spec.sectionTitles.contains("Review your setup"))
        }
    }

    @Test func manufacturingPairSectionParity() {
        let mfg = BusinessSetupDocuments.spec(for: "STANDARD_PRODUCTION")
        #expect(mfg.activateLabel == "Start this business")
        #expect(mfg.sectionTitles.contains("Business Basics"))
        #expect(mfg.sectionTitles.contains("People & Roles"))
        #expect(mfg.sectionTitles.contains("GST & Tax Details"))
        #expect(mfg.sectionTitles.contains("Review your setup"))

        let mto = BusinessSetupDocuments.spec(for: "MADE_TO_ORDER")
        #expect(mto.activateLabel == "Activate Moment")
        #expect(mto.eyebrow == "Job order")
        #expect(mto.defaultTitleKey == "businessName")
        #expect(mto.heroTitle == "Forge & Form Setup")
        #expect(mto.sectionTitles.contains("Business Basics"))
        #expect(mto.sectionTitles.contains("People & Roles"))
        #expect(mto.sectionTitles.contains("Job order · Quotes & order approval"))
        #expect(mto.sectionTitles.contains("GST & Tax Details"))
        #expect(mto.sectionTitles.contains("Activate"))
        #expect(!mto.sectionTitles.contains(where: { $0.contains("Plan · Monthly") || $0 == "Channels & Monthly Plan" }))
        let keys = Set(mto.sections.flatMap { $0.fields.map(\.key) })
        for key in [
            "businessName", "companyName", "monthlyBudget", "monthlyTarget",
            "channels", "targetMetric", "gstRegistered", "priceIncludesGst",
            "quoteValidity", "specificationTemplate", "orderApproval", "jobOnConfirm",
            "productsBomNote",
        ] {
            #expect(keys.contains(key))
        }
        #expect(!keys.contains("planMonth"))
        let mtoChannels = mto.sections.flatMap(\.fields).first { $0.key == "channels" }
        if case .multiChoice(let options) = mtoChannels?.kind {
            #expect(options == ["Direct B2B", "Dealers", "OEM", "Export", "Job work"])
        } else {
            Issue.record("MTO channels missing")
        }
    }

    @Test func requiredTitleKeyPresentOnEveryDocument() {
        for family in BusinessSetupFamily.allCases {
            for chip in family.chips {
                let spec = BusinessSetupDocuments.spec(for: chip.typeCode)
                let keys = Set(spec.sections.flatMap { $0.fields.map(\.key) })
                #expect(keys.contains(spec.defaultTitleKey))
            }
        }
    }

    @Test func allNineSetupsUseCurrencyDropdownOptions() {
        let expected = [
            "INR · Indian Rupee (₹)",
            "USD · US Dollar ($)",
            "EUR · Euro (€)",
            "GBP · British Pound (£)",
            "AED · UAE Dirham (د.إ)",
        ]
        for code in [
            "CLIENT_CAMPAIGN", "OWN_BUSINESS_CAMPAIGN", "TRADING_WHOLESALE",
            "DISTRIBUTION_DEALERSHIP", "RETAIL_STORE", "RESTAURANT_FOOD",
            "CONSUMER_SERVICE", "STANDARD_PRODUCTION", "MADE_TO_ORDER",
        ] {
            let field = BusinessSetupDocuments.spec(for: code).sections
                .flatMap(\.fields).first { $0.key == "currency" }
            guard let field else {
                Issue.record("currency missing for \(code)")
                continue
            }
            if case .choice(let options) = field.kind {
                #expect(options == expected)
            } else {
                Issue.record("currency not choice for \(code)")
            }
        }
    }

    @Test func clientCampaignFigma33148TwoColumnRowsAndOrder() {
        let spec = BusinessSetupDocuments.spec(for: "CLIENT_CAMPAIGN")
        let basics = spec.sections.first { $0.id == "basics" }!
        let rows = BusinessSetupFieldRowPair.rows(fields: basics.fields, pairs: spec.pairs)
        let pairKeys = rows.compactMap { row in row.second.map { "\(row.first.key)|\($0.key)" } }
        #expect(pairKeys == ["startDate|endDate", "currency|gstin"])
        let ordered = basics.fields.filter {
            if case .panelHeader = $0.kind { return false }
            return true
        }.map(\.key)
        #expect(Array(ordered.prefix(6)) == ["campaignName", "companyName", "startDate", "endDate", "currency", "gstin"])
        if case .multiChoice = basics.fields.first(where: { $0.key == "campaignPurpose" })?.kind {
        } else {
            Issue.record("campaignPurpose should be multi-select")
        }
        #expect(basics.fields.contains { $0.key == "offerType" })
        let channels = spec.sections.first { $0.id == "channels" }!
        let budgetKeys: Set<String> = ["campaignBudget", "clientApprovedMediaBudget", "agencyOperatingBudget", "planMonth", "monthlyBudget"]
        #expect(channels.fields.map(\.key).filter { budgetKeys.contains($0) } == [
            "campaignBudget", "clientApprovedMediaBudget", "agencyOperatingBudget", "planMonth", "monthlyBudget",
        ])
        #expect(BusinessSetupDocuments.sectionNote(typeCode: "CLIENT_CAMPAIGN", sectionId: "channels")?.title == "Why")
        #expect(BusinessSetupDocuments.sectionNote(typeCode: "RETAIL_STORE", sectionId: "channels") == nil)
    }

    @Test func pairFallsBackToFullWidthWhenPartnerHidden() {
        let spec = BusinessSetupDocuments.spec(for: "CLIENT_CAMPAIGN")
        let basics = spec.sections.first { $0.id == "basics" }!.fields.filter { $0.key != "gstin" }
        let currencyRow = BusinessSetupFieldRowPair.rows(fields: basics, pairs: spec.pairs).first { $0.first.key == "currency" }
        #expect(currencyRow?.second == nil)
    }

    @Test func compactCurrencyAndAmountHelperDisplay() {
        #expect(BusinessSetupFieldRowPair.compactCurrency("INR · Indian Rupee (₹)") == "INR ₹")
        #expect(BusinessSetupFieldRowPair.compactCurrency("USD · US Dollar ($)") == "USD $")
        #expect(BusinessSetupFieldRowPair.compactCurrency("XYZ") == "XYZ")
        #expect(BusinessSetupAmountFormatting.visibleHelper("Amount") == "")
        #expect(BusinessSetupAmountFormatting.visibleHelper("Amount · Optional") == "Optional")
        #expect(BusinessSetupAmountFormatting.visibleHelper("Amount / count") == "Amount / count")
        #expect(BusinessSetupAmountFormatting.displayAmount("30000") == "30,000")
        #expect(BusinessSetupAmountFormatting.displayAmount("5,50,000") == "5,50,000")
        #expect(BusinessSetupAmountFormatting.displayAmount("") == "")
    }

    // MARK: CM-18 Client Campaign extras (Figma 5:33148)

    @Test func clientCampaignHasPaymentTermsAndTaxPaired() {
        let spec = BusinessSetupDocuments.spec(for: "CLIENT_CAMPAIGN")
        let fields = spec.sections.flatMap(\.fields)
        if case .choice(let terms) = fields.first(where: { $0.key == "paymentTerms" })?.kind {
            #expect(terms == ["Due on receipt", "Net 7", "Net 15", "Net 30", "Net 45", "Net 60"])
        } else {
            Issue.record("paymentTerms missing")
        }
        if case .choice(let tax) = fields.first(where: { $0.key == "taxRate" })?.kind {
            #expect(tax == ["GST 18%", "GST 12%", "GST 5%", "GST 0%", "Exempt"])
        } else {
            Issue.record("taxRate missing")
        }
        #expect(spec.pairs["paymentTerms"] == "taxRate")
        #expect(BusinessSetupClientCampaign.dropdownKeys.isSuperset(of: ["currency", "paymentTerms", "taxRate"]))
    }

    @Test func clientCampaignBadgesOnlyForFilledFields() {
        #expect(BusinessSetupClientCampaign.badge(forKey: "clientName", value: "Northstar") == "Client only")
        #expect(BusinessSetupClientCampaign.badge(forKey: "clientFee", value: "1,20,000") == "Invoiced")
        #expect(BusinessSetupClientCampaign.badge(forKey: "monthlyTarget", value: "300") == "Primary")
        #expect(BusinessSetupClientCampaign.badge(forKey: "clientName", value: "  ") == nil)
        #expect(BusinessSetupClientCampaign.badge(forKey: "campaignBudget", value: "550000") == nil)
        #expect(BusinessSetupClientCampaign.selectedCountText("Paid social|Print|Events") == "3 selected.")
        #expect(BusinessSetupClientCampaign.selectedCountText("") == nil)
    }

    @Test func clientCampaignModeCardAndReviewFromValues() {
        let values = [
            "campaignName": "Skyline Phase II",
            "companyName": "Brightline Creative",
            "clientName": "Northstar Residences",
            "currency": "INR · Indian Rupee (₹)",
            "startDate": "01 Nov 2026",
            "channels": "Paid social|Print",
            "monthlyBudget": "5,50,000",
            "monthlyTarget": "300",
        ]
        #expect(BusinessSetupClientCampaign.modeSubtitle(values: values) == "Brightline Creative for Northstar Residences")
        #expect(BusinessSetupClientCampaign.modeSubtitle(values: [:]) == nil)
        #expect(BusinessSetupClientCampaign.modeInitials(values: values, fallbackTitle: "x") == "BC")
        #expect(BusinessSetupClientCampaign.momentLine(values: values) == "Client Campaign · INR · 01 Nov 2026 · Still open")
        #expect(BusinessSetupClientCampaign.momentLine(values: [:]) == "Client Campaign")
        #expect(BusinessSetupClientCampaign.channelsLine(values: values) == "Channels · Paid social, Print")
        #expect(BusinessSetupClientCampaign.channelsLine(values: [:]) == nil)
        #expect(BusinessSetupClientCampaign.readinessLines(values: values).count == 2)
        #expect(BusinessSetupClientCampaign.isReadyToStart(values: values))
        var missing = values
        missing["monthlyBudget"] = ""
        #expect(BusinessSetupClientCampaign.readinessLines(values: missing) == ["Name, currency and channels are set."])
        #expect(!BusinessSetupClientCampaign.isReadyToStart(values: missing))
    }

    @Test func clientCampaignTeamCardsUseRealMembersOnly() {
        let members = [
            BusinessSetupTeamMember(id: "1", name: "Kiran Rao", membershipType: "OWNER", status: "ACTIVE", isSelf: true),
            BusinessSetupTeamMember(id: "2", name: "Arjun Shah", membershipType: "ADMIN", status: "ACTIVE", isSelf: false),
            BusinessSetupTeamMember(id: "3", name: "Meera Patel", membershipType: "MEMBER", status: "INVITED", isSelf: false),
        ]
        #expect(BusinessSetupClientCampaign.me(members)?.name == "Kiran Rao")
        #expect(BusinessSetupClientCampaign.others(members).count == 2)
        #expect(BusinessSetupClientCampaign.pendingCount(members) == 1)
        #expect(BusinessSetupClientCampaign.memberSubtitle(members[2]) == "Invite sent · Team Member")
        #expect(BusinessSetupClientCampaign.memberSubtitle(members[1]) == "Added · Admin")
        #expect(BusinessSetupClientCampaign.teamTitle(companyName: "Brightline") == "Team on Brightline")
        #expect(BusinessSetupClientCampaign.teamTitle(companyName: "") == "Team")
        #expect(
            BusinessSetupClientCampaign.noApprovalText(me: members[0], companyName: "Brightline")
                == "Kiran can open Brightline without a manager. Invite is not approval and not payment."
        )
        #expect(BusinessSetupClientCampaign.noApprovalText(me: members[1], companyName: "Brightline") == nil)
        #expect(BusinessSetupClientCampaign.noApprovalText(me: members[0], companyName: " ") == nil)
        #expect(BusinessSetupClientCampaign.noApprovalText(me: nil, companyName: "Brightline") == nil)
        #expect(members[0].initials == "KR")
    }
}
