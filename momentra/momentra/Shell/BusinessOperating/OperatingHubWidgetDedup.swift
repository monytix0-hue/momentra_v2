import Foundation

/// Drops plain `/widgets` summary cards that are already rendered as rich Pulse
/// metric groups or Moments/Life/Memory board sections.
///
/// Client and Own marketing compose both lists on Pulse, Moments, Life and Memory.
/// Prefer the rich tile (metrics + View all) and keep any widget that has no
/// rich counterpart. AN-P* display codes do **not** equal widget ids (P02 is
/// AN-P04 Finance); matching is by widget id (`widgetForPulseGroup` /
/// `widgetId(forBoardSectionCode:)` / `widgetForSection`) or full display-code
/// equality, never by stripping "AN-".
///
/// Own-specific Moments widgets `MKT-RESULTS` and `MKT-ATTRIBUTION` are covered
/// when a board section uses those ids or the server code `results` / `attribution`.
enum OperatingHubWidgetDedup {
    static func withoutRichTileDuplicates(
        _ widgets: [OperatingWidgetPayload],
        typeCode: String?,
        pulseGroups: [OperatingPulseMetricGroupPayload] = [],
        boardSections: [OperatingBoardSectionPayload] = []
    ) -> [OperatingWidgetPayload] {
        let unique = uniqued(widgets)
        if pulseGroups.isEmpty && boardSections.isEmpty { return unique }

        var ids = Set<String>()
        var display = Set<String>()

        func noteDisplay(_ raw: String?) {
            let s = (raw ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
            if !s.isEmpty { display.insert(s) }
        }

        for group in pulseGroups {
            if let id = ClientMarketingViewAll.widgetForPulseGroup(group.code) {
                ids.insert(id.uppercased())
            }
            noteDisplay(pulseDisplayCode(group, typeCode: typeCode))
        }
        for section in boardSections {
            if let id = widgetId(forBoardSectionCode: section.code)
                ?? widgetId(forBoardSectionCode: section.displayCode) {
                ids.insert(id.uppercased())
            }
            noteDisplay(section.displayCode)
        }

        return unique.filter { widget in
            if ids.contains(widget.widgetId.uppercased()) { return false }
            if let code = widgetDisplayCode(widget, typeCode: typeCode) {
                let normalized = code.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
                if !normalized.isEmpty && display.contains(normalized) { return false }
            }
            return true
        }
    }

    /// Board section code → widget id. Keeps `widgetForSection` unchanged
    /// (`MKT-RESULTS` as a section code stays nil there).
    static func widgetId(forBoardSectionCode code: String?) -> String? {
        let raw = (code ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        if raw.isEmpty { return nil }
        if let id = ClientMarketingViewAll.widgetForSection(raw) { return id }
        switch raw.uppercased().replacingOccurrences(of: "_", with: "-") {
        case "RESULTS", "RESULT", "CAMPAIGN-RESULTS", "MKT-RESULTS":
            return "MKT-RESULTS"
        case "ATTRIBUTION", "ATTRIBUTED-SALES", "MKT-ATTRIBUTION":
            return "MKT-ATTRIBUTION"
        default:
            return nil
        }
    }

    private static func uniqued(_ widgets: [OperatingWidgetPayload]) -> [OperatingWidgetPayload] {
        var seen = Set<String>()
        return widgets.filter { seen.insert($0.widgetId.uppercased()).inserted }
    }

    private static func widgetDisplayCode(
        _ widget: OperatingWidgetPayload,
        typeCode: String?
    ) -> String? {
        if ClientMarketingHub.isClient(typeCode) {
            return ClientMarketingHub.displayCode(widgetId: widget.widgetId, serverDisplayCode: widget.displayCode)
        }
        if OwnMarketingHub.isOwn(typeCode) {
            return OwnMarketingHub.displayCode(widgetId: widget.widgetId, serverDisplayCode: widget.displayCode)
        }
        return widget.displayCode
    }

    private static func pulseDisplayCode(
        _ group: OperatingPulseMetricGroupPayload,
        typeCode: String?
    ) -> String? {
        if ClientMarketingHub.isClient(typeCode) {
            return ClientMarketingHub.pulseGroupDisplayCode(code: group.code, server: group.displayCode)
        }
        if OwnMarketingHub.isOwn(typeCode) {
            return OwnMarketingHub.pulseGroupDisplayCode(code: group.code, server: group.displayCode)
        }
        return group.displayCode
    }
}
