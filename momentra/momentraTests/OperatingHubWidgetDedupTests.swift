import Foundation
import Testing
@testable import momentra

struct OperatingHubWidgetDedupTests {

    private let client = "CLIENT_CAMPAIGN"

    private func widget(_ id: String, display: String? = nil) -> OperatingWidgetPayload {
        var body = "{\"widgetId\":\"\(id)\",\"screen\":\"PULSE\""
        if let display {
            body += ",\"displayCode\":\"\(display)\""
        }
        body += "}"
        return try! JSONDecoder().decode(OperatingWidgetPayload.self, from: Data(body.utf8))
    }

    private func group(_ code: String, display: String? = nil) -> OperatingPulseMetricGroupPayload {
        var body = "{\"code\":\"\(code)\""
        if let display {
            body += ",\"displayCode\":\"\(display)\""
        }
        body += "}"
        return try! JSONDecoder().decode(OperatingPulseMetricGroupPayload.self, from: Data(body.utf8))
    }

    private func section(_ code: String, display: String? = nil) -> OperatingBoardSectionPayload {
        var body = "{\"code\":\"\(code)\",\"title\":\"Title\",\"detail\":\"\""
        if let display {
            body += ",\"displayCode\":\"\(display)\""
        }
        body += "}"
        return try! JSONDecoder().decode(OperatingBoardSectionPayload.self, from: Data(body.utf8))
    }

    @Test func pulseKeepsSummariesWithoutARichTileAndDropsFinanceDuplicate() {
        let widgets = ["P03", "P02", "P05"].map { widget($0) }
        let groups = [
            group("TARGET_BUDGET"),
            group("FINANCE"),
        ]
        let visible = OperatingHubWidgetDedup.withoutRichTileDuplicates(
            widgets,
            typeCode: client,
            pulseGroups: groups
        )
        #expect(visible.map(\.widgetId) == ["P03", "P05"])
    }

    @Test func pulseDoesNotTreatAnP04AsWidgetP04() {
        // P02 Finance is AN-P04; P04 Needs Attention is AN-P01. A FINANCE rich
        // tile must drop P02 only — never Needs Attention.
        let widgets = [widget("P02"), widget("P04")]
        let visible = OperatingHubWidgetDedup.withoutRichTileDuplicates(
            widgets,
            typeCode: client,
            pulseGroups: [group("FINANCE")]
        )
        #expect(visible.map(\.widgetId) == ["P04"])
    }

    @Test func momentsDropsPeopleWhenBoardAlreadyHasIt() {
        let widgets = ["M02", "M03", "M04", "M01"].map { widget($0) }
        let sections = [
            section("M1", display: "AN-M01"),
            section("M2", display: "AN-M02"),
        ]
        let visible = OperatingHubWidgetDedup.withoutRichTileDuplicates(
            widgets,
            typeCode: client,
            boardSections: sections
        )
        #expect(visible.map(\.widgetId) == ["M03", "M04"])
    }

    @Test func emptyRichTilesLeaveTheWidgetListUnchanged() {
        let widgets = ["P03", "P02", "P05"].map { widget($0) }
        let visible = OperatingHubWidgetDedup.withoutRichTileDuplicates(
            widgets,
            typeCode: client
        )
        #expect(visible.map(\.widgetId) == ["P03", "P02", "P05"])
    }

    @Test func displayCodeMatchDoesNotRequireAKnownGroupName() {
        let widgets = [widget("P02", display: "AN-P04"), widget("P05", display: "AN-P05")]
        let visible = OperatingHubWidgetDedup.withoutRichTileDuplicates(
            widgets,
            typeCode: "UNKNOWN",
            pulseGroups: [group("CUSTOM_FINANCE", display: "AN-P04")]
        )
        #expect(visible.map(\.widgetId) == ["P05"])
    }

    private let own = "OWN_BUSINESS_CAMPAIGN"

    @Test func ownPulseUsesTheSamePulseGroupMap() {
        let widgets = ["P03", "P02", "P05"].map { widget($0) }
        let visible = OperatingHubWidgetDedup.withoutRichTileDuplicates(
            widgets,
            typeCode: own,
            pulseGroups: [group("TARGET_BUDGET"), group("FINANCE")]
        )
        #expect(visible.map(\.widgetId) == ["P03", "P05"])
    }

    @Test func ownMomentsDropsResultsWhenBoardHasResultsSection() {
        let widgets = ["M01", "M02", "M03", "M04", "MKT-RESULTS", "MKT-ATTRIBUTION"].map { widget($0) }
        let sections = [
            section("M1", display: "AN-M01"),
            section("M2", display: "AN-M02"),
            section("M3", display: "AN-M03"),
            section("M4", display: "AN-M04"),
            section("results"),
            section("spend"),
            section("activity"),
        ]
        let visible = OperatingHubWidgetDedup.withoutRichTileDuplicates(
            widgets,
            typeCode: own,
            boardSections: sections
        )
        #expect(visible.map(\.widgetId) == ["MKT-ATTRIBUTION"])
        #expect(OperatingHubWidgetDedup.widgetId(forBoardSectionCode: "results") == "MKT-RESULTS")
        #expect(ClientMarketingViewAll.widgetForSection("MKT-RESULTS") == nil)
    }

    @Test func ownLifeL5BoardCoversPeopleTodayWidget() {
        let widgets = ["L01", "L02", "L03", "L04"].map { widget($0) }
        let sections = [
            section("L1", display: "AN-L01"),
            section("L2", display: "AN-L02"),
            section("L3", display: "AN-L03"),
            section("L5"),
        ]
        let visible = OperatingHubWidgetDedup.withoutRichTileDuplicates(
            widgets,
            typeCode: own,
            boardSections: sections
        )
        #expect(visible.map(\.widgetId) == [])
    }

    @Test func duplicateWidgetIdsInTheSameListAreUniqued() {
        let widgets = [widget("P03"), widget("P03"), widget("P05")]
        let visible = OperatingHubWidgetDedup.withoutRichTileDuplicates(
            widgets,
            typeCode: own
        )
        #expect(visible.map(\.widgetId) == ["P03", "P05"])
    }
}

