import Foundation
import Testing
@testable import momentra

struct ClientMarketingHubTests {

    private func widget(_ id: String, screen: String, title: String = "Server") -> OperatingWidgetPayload {
        let json = """
        {"widgetId":"\(id)","screen":"\(screen)","title":"\(title)"}
        """
        return try! JSONDecoder().decode(OperatingWidgetPayload.self, from: json.data(using: .utf8)!)
    }

    @Test func detectsClientSubtype() {
        #expect(ClientMarketingHub.isClient("CLIENT_CAMPAIGN"))
        #expect(ClientMarketingHub.isClient(" client_campaign "))
        #expect(!ClientMarketingHub.isClient("OWN_BUSINESS_CAMPAIGN"))
        #expect(!ClientMarketingHub.isClient(nil))
    }

    @Test func pulseOrderAndAnCodesMatchFigma() {
        let incoming = ["P01", "P05", "P04"].map { widget($0, screen: "PULSE") }
        let sorted = ClientMarketingHub.sortWidgets(screen: "PULSE", widgets: incoming)
        #expect(sorted.map(\.widgetId) == ["P04", "P01", "P05"])
        #expect(ClientMarketingHub.displayTitle(widgetId: "P04", serverTitle: "Attention") == "Needs Attention")
        #expect(ClientMarketingHub.displayCode(widgetId: "P04", serverDisplayCode: nil) == "AN-P01")
        #expect(ClientMarketingHub.displayCode(widgetId: "P01", serverDisplayCode: nil) == "AN-P02")
    }

    @Test func tabHeadingsMatchContract() {
        #expect(ClientMarketingHub.tabHeading(.moments) == "Plan, people, and channels")
        #expect(ClientMarketingHub.tabHeading(.life) == "How this campaign connects")
        #expect(ClientMarketingHub.tabHeading(.memory) == "What stays on record")
    }

    // MARK: Phase 5 — routing, View all, LOV

    private func projection(_ json: String) -> OperatingProjectionPayload {
        try! JSONDecoder().decode(OperatingProjectionPayload.self, from: Data(json.utf8))
    }

    @Test func utilityTilesRouteToUtilitySheetsBeforeMapsTo() {
        #expect(ClientMarketingHub.routeTile(code: "HOLD", kind: "UTILITY", mapsTo: "UPDATE", chromeOnly: true) == .utility("HOLD"))
        #expect(ClientMarketingHub.routeTile(code: "reprint", kind: nil, mapsTo: nil, chromeOnly: nil) == .utility("REPRINT"))
        #expect(ClientMarketingHub.routeTile(code: "SPEND", kind: "WRITE", mapsTo: nil, chromeOnly: nil) == .capture("SPEND"))
        #expect(ClientMarketingHub.routeTile(code: "SCAN", kind: "SUPPORT", mapsTo: nil, chromeOnly: true) == .chromeOnly("SCAN"))
        #expect(!ClientMarketingHub.isRouted(code: "SCAN", kind: "SUPPORT", mapsTo: nil, chromeOnly: true))
        #expect(ClientMarketingHub.isRouted(code: "TRANSFER", kind: "UTILITY", mapsTo: nil, chromeOnly: true))
    }

    @Test func mastersTilesOpenMarketingTabs() {
        #expect(ClientMarketingHub.routeTile(code: "CLIENTS_VENDORS", kind: "SUPPORT", mapsTo: nil, chromeOnly: nil) == .masters("Clients & vendors"))
        #expect(ClientMarketingHub.routeTile(code: "SERVICES_RATE_CARD", kind: "SUPPORT", mapsTo: nil, chromeOnly: nil) == .masters("Services & rate card"))
        #expect(ClientMarketingHub.routeTile(code: "CHANNELS_TEAMS", kind: "SUPPORT", mapsTo: nil, chromeOnly: nil) == .masters("Channels & teams"))
        #expect(ClientMarketingHub.routeTile(code: "INVITE_QR", kind: "SUPPORT", mapsTo: nil, chromeOnly: nil) == .masters("Invite & QR"))
        #expect(MarketingMasterCopy.tabForLabel(ClientMarketingHub.mastersServicesTab) == .services)
    }

    @Test func viewAllCoversSeventeenWidgetsWithFigmaFrames() {
        let specs = ClientMarketingViewAll.specs
        #expect(specs.count == 17)
        #expect(Set(specs.map(\.figmaNodeId)).count == 17)
        #expect(specs.map(\.widgetId) == ["P01", "P02", "P03", "P04", "P05", "M01", "M02", "M03", "M04",
                                           "L01", "L02", "L03", "L04", "ME01", "ME02", "ME03", "ME04"])
        #expect(ClientMarketingViewAll.spec("p04")?.footerCta == "Resolve all")
        #expect(ClientMarketingViewAll.spec("L03")?.footerAction == "PAYMENT")
        #expect(ClientMarketingViewAll.spec("ME02")?.footerAction == "MEMORY")
        #expect(ClientMarketingHub.hasViewAll("M02"))
        #expect(!ClientMarketingHub.hasViewAll("X99"))
        #expect(ClientMarketingViewAll.widgetForPulseGroup("payment_readiness") == "P03")
        #expect(ClientMarketingViewAll.statusChips("P03") == ["Open", "Overdue", "Settled"])
        #expect(ClientMarketingViewAll.statusQuery("Settled") == "settled")
        #expect(ClientMarketingViewAll.periodQuery("Last month") == "last_month")
        #expect(ClientMarketingViewAll.periodQuery("Custom range ›") == "custom")
        #expect(ClientMarketingViewAll.periodQuery(nil) == nil)
    }

    @Test func storyUsesCampaignNounAndPages() {
        #expect(ClientMarketingStory.noun == "campaign")
        #expect(ClientMarketingStory.pages == ["Campaign", "Spend", "Results", "People"])
        #expect(ClientMarketingStory.chapterFigma.count == 8)
    }

    @Test func marketingLovBuildsClientPickers() {
        let p = projection("""
        {"subtype":"CLIENT_CAMPAIGN","partyName":"Brightline","participants":["Asha"],
         "life":{"channels":["Meta","Google"],"openCommitments":0,"resultProgress":"0"},
         "masters":[{"id":"v1","kind":"VENDOR","name":"PixelCraft"},{"id":"s1","kind":"SERVICE","name":"Retainer","hsn":"998361","gstRate":"18","sellPrice":"45000"},
                    {"id":"c1","kind":"CUSTOMER","name":"Brightline"},{"id":"t1","kind":"STAFF","name":"Asha"}],
         "activity":[{"id":"a1","title":"Diwali reel","eventType":"ACTIVITY","occurredAt":"2026-11-01","status":"OPEN"},
                     {"id":"a2","title":"Done item","eventType":"ACTIVITY","occurredAt":"2026-11-01","status":"COMPLETED"},
                     {"id":"i1","title":"INV-0001","eventType":"INVOICE","occurredAt":"2026-11-02","amount":"50000"},
                     {"id":"p1","title":"Approve shortlist","eventType":"APPROVAL","occurredAt":"2026-11-03"}]}
        """)
        #expect(buildMarketingClientLovOptions(kind: OperatingLovKind.client, projection: p).map(\.name) == ["Brightline"])
        #expect(buildMarketingClientLovOptions(kind: OperatingLovKind.vendor, projection: p).map(\.name) == ["PixelCraft"])
        let service = buildMarketingClientLovOptions(kind: OperatingLovKind.service, projection: p).first
        #expect(service?.subtitle == "SAC 998361 · GST 18%")
        #expect(service?.sellPrice == "45000")
        #expect(buildMarketingClientLovOptions(kind: OperatingLovKind.openActivities, projection: p).map(\.id) == ["a1"])
        #expect(buildMarketingClientLovOptions(kind: OperatingLovKind.postedInvoice, projection: p).map(\.id) == ["i1"])
        #expect(buildMarketingClientLovOptions(kind: OperatingLovKind.approvalItem, projection: p).map(\.id) == ["p1"])
        #expect(buildMarketingClientLovOptions(kind: OperatingLovKind.teamMember, projection: p).map(\.name) == ["Asha"])
        #expect(buildMarketingClientLovOptions(kind: OperatingLovKind.channel, projection: p).map(\.name) == ["Meta", "Google"])
        #expect(buildMarketingClientLovOptions(kind: OperatingLovKind.metric, projection: p).count == 13)
        #expect(OperatingLovKind.title(for: OperatingLovKind.teamMember) == "Team member")
    }
}
