import SwiftUI

/// NXT-B08.3 — Change-a-plan / Share update / Marketing execution forms bound to V141–V144 commands.

struct ChangePlanPanel: View {
    let companyId: String
    let momentId: String
    let companyName: String?
    let momentType: String?
    var onBack: () -> Void

    @State private var mode = "overview"
    @State private var plans: [[String: Any]] = []
    @State private var targets: [[String: Any]] = []
    @State private var planTitle = ""
    @State private var periodKind = "MONTH"
    @State private var periodStart = ISO8601DateFormatter().string(from: Date()).prefix(10).description
    @State private var periodEnd = ""
    @State private var changeSummary = ""
    @State private var selectedPlanId: String?
    @State private var selectedPlanVersion: Int?
    @State private var metricCode = "SALES_REVENUE"
    @State private var unitCode = "INR"
    @State private var targetValue = ""
    @State private var reviseTargetValue = ""
    @State private var selectedTargetId: String?
    @State private var selectedTargetVersion: Int?
    @State private var banner: String?
    @State private var saving = false
    @State private var loading = true
    @State private var idem = UUID().uuidString

    private let metrics = [
        ("SALES_REVENUE", "Sales revenue"),
        ("GROSS_MARGIN", "Gross margin"),
        ("EXPENSE_CAP", "Expense cap"),
        ("PRODUCTION_OUTPUT_QTY", "Production output qty"),
        ("CAMPAIGN_SPEND_CAP", "Campaign spend cap"),
        ("CAMPAIGN_OBSERVED_RESULT", "Campaign observed result"),
    ]

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                Text(companyName ?? "Company").font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                TradingStatusPill("LIVE · PLANS & TARGETS", accent: MomentraTokens.business)
                Text("Change a plan").font(.jakarta(22, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
                Text("Versioned plans and targets. Historical rows stay SUPERSEDED.")
                    .font(.jakarta(13)).foregroundStyle(UnifiedObsidian.textSecondary)
                if let banner {
                    Text(banner)
                        .font(.jakarta(13))
                        .foregroundStyle(banner.localizedCaseInsensitiveContains("confirmed") ? MomentraTokens.business : MomentraTokens.error)
                }
                HStack(spacing: 8) {
                    modeChip("overview", "Current")
                    modeChip("createPlan", "New plan")
                    modeChip("defineTarget", "New target")
                }
                if loading {
                    ProgressView().tint(MomentraTokens.business)
                } else if mode == "createPlan" {
                    BizSetupField(label: "Title", value: $planTitle, placeholder: "Q1 sales plan")
                    BizSetupField(label: "Period kind", value: $periodKind, placeholder: "MONTH")
                    BizSetupField(label: "Period start", value: $periodStart, placeholder: "YYYY-MM-DD")
                    BizSetupField(label: "Period end", value: $periodEnd, placeholder: "optional")
                    MomentraPrimaryButton(title: saving ? "Saving…" : "Save plan", enabled: !saving && !planTitle.isEmpty) {
                        Task { await createPlan() }
                    }
                } else if mode == "defineTarget" {
                    ForEach(metrics, id: \.0) { code, label in
                        Text(label)
                            .font(.jakarta(13))
                            .foregroundStyle(metricCode == code ? MomentraTokens.business : UnifiedObsidian.textPrimary)
                            .padding(10)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(metricCode == code ? MomentraTokens.business.opacity(0.14) : UnifiedObsidian.raised)
                            .clipShape(RoundedRectangle(cornerRadius: 10))
                            .onTapGesture { metricCode = code }
                    }
                    BizSetupField(label: "Unit", value: $unitCode, placeholder: "INR")
                    BizSetupField(label: "Target value", value: $targetValue, placeholder: "0")
                    BizSetupField(label: "Period kind", value: $periodKind, placeholder: "MONTH")
                    BizSetupField(label: "Period start", value: $periodStart, placeholder: "YYYY-MM-DD")
                    MomentraPrimaryButton(title: saving ? "Saving…" : "Save target", enabled: !saving && !targetValue.isEmpty) {
                        Task { await defineTarget() }
                    }
                } else if mode == "revisePlan", let planId = selectedPlanId, let ver = selectedPlanVersion {
                    BizSetupField(label: "New title", value: $planTitle, placeholder: "")
                    BizSetupField(label: "Change summary", value: $changeSummary, placeholder: "Required")
                    Text("Expected v\(ver) — conflicts return 409.").font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                    MomentraPrimaryButton(title: saving ? "Saving…" : "Confirm revision", enabled: !saving && !changeSummary.isEmpty) {
                        Task { await revisePlan(planId: planId, version: ver) }
                    }
                } else if mode == "reviseTarget", let tid = selectedTargetId, let ver = selectedTargetVersion {
                    BizSetupField(label: "New value", value: $reviseTargetValue, placeholder: "")
                    MomentraPrimaryButton(title: saving ? "Saving…" : "Confirm target revision", enabled: !saving && !reviseTargetValue.isEmpty) {
                        Task { await reviseTarget(targetId: tid, version: ver) }
                    }
                } else {
                    section("Current plans") {
                        if plans.isEmpty {
                            Text("No plans yet.").font(.jakarta(13)).foregroundStyle(UnifiedObsidian.textSecondary)
                        }
                        ForEach(Array(plans.enumerated()), id: \.offset) { _, p in
                            let id = str(p, "plan_id") ?? str(p, "planId") ?? ""
                            let ver = int(p, "version")
                            let status = str(p, "status") ?? ""
                            VStack(alignment: .leading, spacing: 4) {
                                Text(str(p, "title") ?? id).font(.jakarta(14, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
                                Text("\(status) · v\(ver.map(String.init) ?? "?")").font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                                if status.uppercased() == "ACTIVE" {
                                    Button("Revise") {
                                        selectedPlanId = id
                                        selectedPlanVersion = ver
                                        planTitle = str(p, "title") ?? ""
                                        changeSummary = ""
                                        mode = "revisePlan"
                                    }
                                    .foregroundStyle(MomentraTokens.business)
                                }
                            }
                            .padding(12)
                            .background(UnifiedObsidian.raised)
                            .clipShape(RoundedRectangle(cornerRadius: 12))
                        }
                    }
                    section("Targets (incl. history)") {
                        if targets.isEmpty {
                            Text("No targets yet.").font(.jakarta(13)).foregroundStyle(UnifiedObsidian.textSecondary)
                        }
                        ForEach(Array(targets.enumerated()), id: \.offset) { _, t in
                            let id = str(t, "target_id") ?? str(t, "targetId") ?? ""
                            let ver = int(t, "version")
                            let status = str(t, "status") ?? ""
                            VStack(alignment: .leading, spacing: 4) {
                                Text("\(str(t, "metric_code") ?? str(t, "metricCode") ?? "") · \(str(t, "target_value") ?? str(t, "targetValue") ?? "")")
                                    .font(.jakarta(14, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
                                Text("\(status) · v\(ver.map(String.init) ?? "?")").font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                                if status.uppercased() == "ACTIVE" {
                                    Button("Revise value") {
                                        selectedTargetId = id
                                        selectedTargetVersion = ver
                                        reviseTargetValue = str(t, "target_value") ?? str(t, "targetValue") ?? ""
                                        mode = "reviseTarget"
                                    }
                                    .foregroundStyle(MomentraTokens.business)
                                }
                            }
                            .padding(12)
                            .background(UnifiedObsidian.raised)
                            .clipShape(RoundedRectangle(cornerRadius: 12))
                        }
                    }
                }
                MomentraSecondaryButton(title: "Back to Quick Add hub", action: onBack)
            }
            .padding(20)
        }
        .task { await reload() }
    }

    private func modeChip(_ id: String, _ label: String) -> some View {
        Text(label)
            .font(.jakarta(12, weight: .semibold))
            .foregroundStyle(mode == id ? UnifiedObsidian.canvas : UnifiedObsidian.textPrimary)
            .padding(.horizontal, 10).padding(.vertical, 8)
            .background(mode == id ? MomentraTokens.business : UnifiedObsidian.control)
            .clipShape(RoundedRectangle(cornerRadius: 10))
            .onTapGesture { mode = id }
    }

    private func section<Content: View>(_ title: String, @ViewBuilder _ content: () -> Content) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(title).font(.jakarta(14, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
            content()
        }
        .padding(14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(UnifiedObsidian.raised)
        .overlay(RoundedRectangle(cornerRadius: 16).stroke(UnifiedObsidian.border, lineWidth: 1))
        .clipShape(RoundedRectangle(cornerRadius: 16))
    }

    private func str(_ d: [String: Any], _ k: String) -> String? { d[k] as? String }
    private func int(_ d: [String: Any], _ k: String) -> Int? {
        if let i = d[k] as? Int { return i }
        if let n = d[k] as? NSNumber { return n.intValue }
        return nil
    }

    private func reload() async {
        loading = true
        defer { loading = false }
        do {
            let p = try await BusinessAPI.listBusinessPlans(companyId: companyId, momentId: momentId)
            let t = try await BusinessAPI.listBusinessTargets(companyId: companyId, momentId: momentId, includeSuperseded: true)
            plans = (p["items"] as? [[String: Any]]) ?? []
            targets = (t["items"] as? [[String: Any]]) ?? []
        } catch {
            banner = error.localizedDescription
        }
    }

    private func createPlan() async {
        saving = true
        defer { saving = false }
        var payload: [String: Any] = [
            "title": planTitle.trimmingCharacters(in: .whitespacesAndNewlines),
            "periodKind": periodKind,
            "periodStart": periodStart,
        ]
        if !periodEnd.isEmpty { payload["periodEnd"] = periodEnd }
        do {
            _ = try await BusinessAPI.postCommand(
                commandType: "CreateBusinessPlan",
                companyId: companyId,
                momentId: momentId,
                payload: payload,
                idempotencyKey: idem
            )
            banner = "Plan saved (server confirmed)."
            idem = UUID().uuidString
            planTitle = ""
            mode = "overview"
            await reload()
        } catch {
            banner = error.localizedDescription
        }
    }

    private func defineTarget() async {
        saving = true
        defer { saving = false }
        let payload: [String: Any] = [
            "metricCode": metricCode,
            "unitCode": unitCode,
            "targetValue": Double(targetValue) ?? 0,
            "periodKind": periodKind,
            "periodStart": periodStart,
        ]
        do {
            _ = try await BusinessAPI.postCommand(
                commandType: "DefineBusinessTarget",
                companyId: companyId,
                momentId: momentId,
                payload: payload,
                idempotencyKey: idem
            )
            banner = "Target saved (server confirmed)."
            idem = UUID().uuidString
            targetValue = ""
            mode = "overview"
            await reload()
        } catch {
            banner = error.localizedDescription
        }
    }

    private func revisePlan(planId: String, version: Int) async {
        saving = true
        defer { saving = false }
        var payload: [String: Any] = [
            "planId": planId,
            "expectedVersion": version,
            "changeSummary": changeSummary,
        ]
        if !planTitle.isEmpty { payload["title"] = planTitle }
        do {
            _ = try await BusinessAPI.postCommand(
                commandType: "ReviseBusinessPlan",
                companyId: companyId,
                momentId: momentId,
                payload: payload,
                idempotencyKey: idem
            )
            banner = "Plan revised (server confirmed)."
            idem = UUID().uuidString
            mode = "overview"
            await reload()
        } catch {
            banner = error.localizedDescription
        }
    }

    private func reviseTarget(targetId: String, version: Int) async {
        saving = true
        defer { saving = false }
        let payload: [String: Any] = [
            "targetId": targetId,
            "expectedVersion": version,
            "targetValue": Double(reviseTargetValue) ?? 0,
        ]
        do {
            _ = try await BusinessAPI.postCommand(
                commandType: "ReviseBusinessTarget",
                companyId: companyId,
                momentId: momentId,
                payload: payload,
                idempotencyKey: idem
            )
            banner = "Target revised (server confirmed)."
            idem = UUID().uuidString
            mode = "overview"
            await reload()
        } catch {
            banner = error.localizedDescription
        }
    }
}

struct ShareUpdatePanel: View {
    let companyId: String
    let momentId: String
    let companyName: String?
    var onBack: () -> Void

    @State private var bodyText = ""
    @State private var visibility = "MOMENT_MEMBERS"
    @State private var history: [[String: Any]] = []
    @State private var banner: String?
    @State private var saving = false
    @State private var idem = UUID().uuidString

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                Text(companyName ?? "Company").font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                TradingStatusPill("LIVE · TEAM UPDATE", accent: MomentraTokens.business)
                Text("Share an update").font(.jakarta(22, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
                Text("Authorized Moment members only.")
                    .font(.jakarta(13)).foregroundStyle(UnifiedObsidian.textSecondary)
                if let banner {
                    Text(banner)
                        .font(.jakarta(13))
                        .foregroundStyle(banner.localizedCaseInsensitiveContains("confirmed") ? MomentraTokens.business : MomentraTokens.error)
                }
                BizSetupField(label: "Update message", value: $bodyText, placeholder: "What should the team know?", singleLine: false)
                HStack {
                    ForEach(["MOMENT_MEMBERS", "COMPANY_MEMBERS"], id: \.self) { code in
                        Text(code == "MOMENT_MEMBERS" ? "Moment" : "Company")
                            .font(.jakarta(12, weight: .semibold))
                            .foregroundStyle(visibility == code ? UnifiedObsidian.canvas : UnifiedObsidian.textPrimary)
                            .padding(.horizontal, 12).padding(.vertical, 8)
                            .background(visibility == code ? MomentraTokens.business : UnifiedObsidian.control)
                            .clipShape(RoundedRectangle(cornerRadius: 10))
                            .onTapGesture { visibility = code }
                    }
                }
                MomentraPrimaryButton(title: saving ? "Posting…" : "Post update", enabled: !saving && !bodyText.isEmpty) {
                    Task { await post() }
                }
                VStack(alignment: .leading, spacing: 8) {
                    Text("Recent updates").font(.jakarta(14, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
                    if history.isEmpty {
                        Text("No updates yet.").font(.jakarta(13)).foregroundStyle(UnifiedObsidian.textSecondary)
                    }
                    ForEach(Array(history.prefix(20).enumerated()), id: \.offset) { _, u in
                        Text((u["body"] as? String) ?? "").font(.jakarta(13)).foregroundStyle(UnifiedObsidian.textPrimary)
                    }
                }
                .padding(14)
                .background(UnifiedObsidian.raised)
                .clipShape(RoundedRectangle(cornerRadius: 16))
                MomentraSecondaryButton(title: "Back to Quick Add hub", action: onBack)
            }
            .padding(20)
        }
        .task {
            do {
                let data = try await BusinessAPI.listBusinessUpdates(companyId: companyId, momentId: momentId)
                history = (data["items"] as? [[String: Any]]) ?? []
            } catch {
                banner = error.localizedDescription
            }
        }
    }

    private func post() async {
        saving = true
        defer { saving = false }
        do {
            _ = try await BusinessAPI.postCommand(
                commandType: "PostBusinessUpdate",
                companyId: companyId,
                momentId: momentId,
                payload: ["body": bodyText, "visibility": visibility],
                idempotencyKey: idem
            )
            banner = "Update posted (server confirmed)."
            idem = UUID().uuidString
            bodyText = ""
            let data = try await BusinessAPI.listBusinessUpdates(companyId: companyId, momentId: momentId)
            history = (data["items"] as? [[String: Any]]) ?? []
        } catch {
            banner = error.localizedDescription
        }
    }
}

struct MarketingExecutionSheets: View {
    let companyId: String
    let momentId: String
    let isClient: Bool
    let accent: Color

    @State private var sheet: String?
    @State private var banner: String?
    @State private var saving = false
    @State private var idem = UUID().uuidString
    @State private var creativeTitle = ""
    @State private var calendarTitle = ""
    @State private var entryDate = ISO8601DateFormatter().string(from: Date()).prefix(10).description
    @State private var activityTitle = ""
    @State private var activityType = "CONTENT"
    @State private var occurredOn = ISO8601DateFormatter().string(from: Date()).prefix(10).description
    @State private var metricCode = "IMPRESSIONS"
    @State private var metricUnit = "COUNT"
    @State private var observedValue = ""
    @State private var periodStart = ISO8601DateFormatter().string(from: Date()).prefix(10).description
    @State private var periodEnd = ISO8601DateFormatter().string(from: Date()).prefix(10).description
    @State private var counts = "Creatives 0 · Calendar 0 · Activities 0 · Results 0"

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(isClient ? "CLIENT CAMPAIGN EXECUTION" : "OWN BUSINESS CAMPAIGN EXECUTION")
                .font(.jakarta(11, weight: .bold)).foregroundStyle(accent)
            if let banner {
                Text(banner).font(.jakarta(12))
                    .foregroundStyle(banner.localizedCaseInsensitiveContains("confirmed") ? MomentraTokens.business : MomentraTokens.error)
            }
            HStack(spacing: 8) {
                ForEach(["creative", "calendar", "activity", "result"], id: \.self) { id in
                    Text(id.capitalized)
                        .font(.jakarta(12, weight: .semibold))
                        .foregroundStyle(UnifiedObsidian.textPrimary)
                        .frame(maxWidth: .infinity)
                        .padding(10)
                        .background(UnifiedObsidian.raised)
                        .overlay(RoundedRectangle(cornerRadius: 12).stroke(accent.opacity(0.35)))
                        .clipShape(RoundedRectangle(cornerRadius: 12))
                        .onTapGesture { sheet = id; banner = nil }
                }
            }
            if sheet == "creative" {
                BizSetupField(label: "Creative title", value: $creativeTitle, placeholder: "Hero film")
                MomentraPrimaryButton(title: saving ? "Saving…" : "Save creative", enabled: !saving && !creativeTitle.isEmpty) {
                    Task { await run("RecordCampaignCreative", ["title": creativeTitle]) { creativeTitle = "" } }
                }
            } else if sheet == "calendar" {
                BizSetupField(label: "Entry title", value: $calendarTitle, placeholder: "Launch week")
                BizSetupField(label: "Entry date", value: $entryDate, placeholder: "YYYY-MM-DD")
                MomentraPrimaryButton(title: saving ? "Saving…" : "Save calendar", enabled: !saving && !calendarTitle.isEmpty) {
                    Task {
                        await run("UpsertCampaignCalendarEntry", ["title": calendarTitle, "entryDate": entryDate]) {
                            calendarTitle = ""
                        }
                    }
                }
            } else if sheet == "activity" {
                BizSetupField(label: "Type", value: $activityType, placeholder: "CONTENT")
                BizSetupField(label: "Title", value: $activityTitle, placeholder: "")
                BizSetupField(label: "Occurred on", value: $occurredOn, placeholder: "YYYY-MM-DD")
                MomentraPrimaryButton(title: saving ? "Saving…" : "Save activity", enabled: !saving && !activityTitle.isEmpty) {
                    Task {
                        await run("RecordCampaignActivity", [
                            "activityType": activityType,
                            "title": activityTitle,
                            "occurredOn": occurredOn,
                        ]) { activityTitle = "" }
                    }
                }
            } else if sheet == "result" {
                Text("Zero-posting invariant — no journals, AR/AP, cash, or inventory.")
                    .font(.jakarta(11)).foregroundStyle(UnifiedObsidian.textSecondary)
                if !isClient {
                    Text("Own Business Campaign: client invoice/collection remain prohibited.")
                        .font(.jakarta(11)).foregroundStyle(MomentraTokens.warning)
                }
                BizSetupField(label: "Metric", value: $metricCode, placeholder: "IMPRESSIONS")
                BizSetupField(label: "Unit", value: $metricUnit, placeholder: "COUNT")
                BizSetupField(label: "Observed", value: $observedValue, placeholder: "0")
                BizSetupField(label: "Period start", value: $periodStart, placeholder: "YYYY-MM-DD")
                BizSetupField(label: "Period end", value: $periodEnd, placeholder: "YYYY-MM-DD")
                MomentraPrimaryButton(title: saving ? "Saving…" : "Record result", enabled: !saving && !observedValue.isEmpty) {
                    Task {
                        await run("RecordCampaignResult", [
                            "metricCode": metricCode,
                            "metricUnit": metricUnit,
                            "observedValue": Double(observedValue) ?? 0,
                            "periodStart": periodStart,
                            "periodEnd": periodEnd,
                        ]) { observedValue = "" }
                    }
                }
            }
            Text(counts).font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
        }
        .task { await refreshCounts() }
    }

    private func run(_ type: String, _ payload: [String: Any], clear: @escaping () -> Void) async {
        saving = true
        defer { saving = false }
        do {
            let res = try await BusinessAPI.postCommand(
                commandType: type,
                companyId: companyId,
                momentId: momentId,
                payload: payload,
                idempotencyKey: idem
            )
            let inv = res["postingInvariant"] as? String
            banner = inv != nil
                ? "Result recorded (server confirmed). postingInvariant=\(inv!)"
                : "Saved (server confirmed)."
            idem = UUID().uuidString
            clear()
            sheet = nil
            await refreshCounts()
        } catch {
            banner = error.localizedDescription
        }
    }

    private func refreshCounts() async {
        do {
            let data = try await BusinessAPI.getCampaignExecution(companyId: companyId, momentId: momentId)
            let c = (data["creatives"] as? [Any])?.count ?? 0
            let cal = (data["calendar"] as? [Any])?.count ?? 0
            let a = (data["activities"] as? [Any])?.count ?? 0
            let r = (data["results"] as? [Any])?.count ?? 0
            counts = "Creatives \(c) · Calendar \(cal) · Activities \(a) · Results \(r)"
        } catch {
            // keep prior
        }
    }
}
