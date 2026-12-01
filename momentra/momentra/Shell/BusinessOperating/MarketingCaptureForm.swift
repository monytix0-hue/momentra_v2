import SwiftUI

// MARK: - Shared MKT Client sheet kit (CLIENT_CAMPAIGN only)

/// Small building blocks shared by the MKT Client capture, utility and masters sheets.
enum MkUi {
    /// Active Marketing variant for the shared Mk* kit. Hosts call [activate] before presenting a
    /// Marketing sheet so Own (magenta) and Client (orange) chrome never mix. Default `.client`.
    static var variant: MarketingVariant = .client
    static var theme: OperatingSheetTheme { MarketingVariantRules.sheetTheme(variant) }
    static let danger = Color(hex: "#F87171")
    static let warning = Color(hex: "#F59E0B")
    static var fieldBg: Color { variant.isOwn ? BusinessTokens.Colors.marketingOwnInset : BusinessTokens.Colors.marketingInset }

    static func activate(_ variant: MarketingVariant) { self.variant = variant }

    static let dayFormatter: DateFormatter = {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "yyyy-MM-dd"
        return f
    }()

    static func today() -> String { dayFormatter.string(from: Date()) }
}

struct MkSheetHeader: View {
    let title: String
    let subtitle: String?
    var figmaNode: String? = nil

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title)
                .font(.system(size: 20, weight: .bold))
                .foregroundStyle(MkUi.theme.ink)
            if let subtitle, !subtitle.isEmpty {
                Text(subtitle)
                    .font(.system(size: 12))
                    .foregroundStyle(MkUi.theme.body)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityIdentifier(figmaNode.map { "figma-\($0)" } ?? "mkt-sheet-header")
    }
}

struct MkSectionLabel: View {
    let text: String
    var body: some View {
        Text(text.uppercased())
            .font(.system(size: 11, weight: .semibold))
            .tracking(0.6)
            .foregroundStyle(MkUi.theme.accentSoft)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.top, 4)
    }
}

struct MkErrorText: View {
    let text: String?
    var body: some View {
        if let text, !text.isEmpty {
            Text(text)
                .font(.system(size: 11, weight: .medium))
                .foregroundStyle(MkUi.danger)
                .fixedSize(horizontal: false, vertical: true)
        }
    }
}

struct MkTextField: View {
    let label: String
    @Binding var text: String
    var placeholder: String = ""
    var error: String? = nil
    var keyboard: UIKeyboardType = .default
    var multiline: Bool = false

    var body: some View {
        VStack(alignment: .leading, spacing: 5) {
            Text(label).font(.system(size: 12, weight: .medium)).foregroundStyle(MkUi.theme.body)
            Group {
                if multiline {
                    TextField(placeholder, text: $text, axis: .vertical).lineLimit(2...5)
                } else {
                    TextField(placeholder, text: $text)
                }
            }
            .keyboardType(keyboard)
            .font(.system(size: 15))
            .foregroundStyle(MkUi.theme.ink)
            .padding(.horizontal, 12)
            .padding(.vertical, 11)
            .background(MkUi.fieldBg)
            .overlay(
                RoundedRectangle(cornerRadius: 12)
                    .stroke(error == nil ? MkUi.theme.border : MkUi.danger, lineWidth: 1)
            )
            .clipShape(RoundedRectangle(cornerRadius: 12))
            MkErrorText(text: error)
        }
    }
}

struct MkSelectRow: View {
    let label: String
    let value: String
    var placeholder: String = "Choose"
    var error: String? = nil
    let action: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 5) {
            Text(label).font(.system(size: 12, weight: .medium)).foregroundStyle(MkUi.theme.body)
            Button(action: action) {
                HStack {
                    Text(value.isEmpty ? placeholder : value)
                        .font(.system(size: 15))
                        .foregroundStyle(value.isEmpty ? MkUi.theme.body : MkUi.theme.ink)
                        .lineLimit(1)
                    Spacer()
                    Image(systemName: "chevron.down").font(.system(size: 12)).foregroundStyle(MkUi.theme.body)
                }
                .padding(.horizontal, 12)
                .padding(.vertical, 12)
                .background(MkUi.fieldBg)
                .overlay(
                    RoundedRectangle(cornerRadius: 12)
                        .stroke(error == nil ? MkUi.theme.border : MkUi.danger, lineWidth: 1)
                )
                .clipShape(RoundedRectangle(cornerRadius: 12))
            }
            .buttonStyle(.plain)
            MkErrorText(text: error)
        }
    }
}

struct MkChips: View {
    let options: [String]
    let selected: String
    var error: String? = nil
    let onSelect: (String) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 5) {
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(options, id: \.self) { option in
                        let on = option.caseInsensitiveCompare(selected) == .orderedSame
                        Button { onSelect(option) } label: {
                            Text(option)
                                .font(.system(size: 12, weight: .semibold))
                                .foregroundStyle(on ? Color.white : MkUi.theme.body)
                                .padding(.horizontal, 13)
                                .padding(.vertical, 8)
                                .background(on ? MkUi.theme.accent : MkUi.fieldBg)
                                .overlay(Capsule().stroke(on ? MkUi.theme.accent : MkUi.theme.border, lineWidth: 1))
                                .clipShape(Capsule())
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
            MkErrorText(text: error)
        }
    }
}

/// `yyyy-MM-dd` string bound to a native date picker; blank until the user picks.
struct MkDateField: View {
    let label: String
    @Binding var day: String
    var error: String? = nil
    var optional: Bool = false

    private var date: Binding<Date> {
        Binding(
            get: { MkUi.dayFormatter.date(from: day) ?? Date() },
            set: { day = MkUi.dayFormatter.string(from: $0) }
        )
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 5) {
            HStack {
                Text(label).font(.system(size: 12, weight: .medium)).foregroundStyle(MkUi.theme.body)
                Spacer()
                if day.isEmpty {
                    Button(optional ? "Add date" : "Pick date") { day = MkUi.today() }
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundStyle(MkUi.theme.accentSoft)
                } else {
                    DatePicker("", selection: date, displayedComponents: .date)
                        .labelsHidden()
                        .tint(MkUi.theme.accent)
                    if optional {
                        Button { day = "" } label: {
                            Image(systemName: "xmark.circle.fill").foregroundStyle(MkUi.theme.body)
                        }
                        .accessibilityLabel("Clear \(label)")
                    }
                }
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 8)
            .background(MkUi.fieldBg)
            .overlay(
                RoundedRectangle(cornerRadius: 12)
                    .stroke(error == nil ? MkUi.theme.border : MkUi.danger, lineWidth: 1)
            )
            .clipShape(RoundedRectangle(cornerRadius: 12))
            MkErrorText(text: error)
        }
    }
}

struct MkInfoCard: View {
    let title: String
    let message: String
    var tone: Color = MkUi.theme.accentSoft

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title).font(.system(size: 13, weight: .semibold)).foregroundStyle(tone)
            Text(message)
                .font(.system(size: 12))
                .foregroundStyle(MkUi.theme.body)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(tone.opacity(0.10))
        .overlay(RoundedRectangle(cornerRadius: 12).stroke(tone.opacity(0.45), lineWidth: 1))
        .clipShape(RoundedRectangle(cornerRadius: 12))
    }
}

struct MkPrimaryButton: View {
    let title: String
    var busy: Bool = false
    var enabled: Bool = true
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 8) {
                if busy { ProgressView().tint(.white) }
                Text(title).font(.system(size: 15, weight: .semibold))
            }
            .foregroundStyle(.white)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 14)
            .background(enabled ? MkUi.theme.accent : MkUi.theme.accent.opacity(0.4))
            .clipShape(RoundedRectangle(cornerRadius: 14))
        }
        .disabled(busy || !enabled)
    }
}

/// Which form row a LOV pick fills.
enum MarketingLovTarget: String, Identifiable {
    case parent, vendor, client, channel, owner, approver, requestedBy, delegateTo, assignee
    case decisionItem, service, metric, attributionModel, spendCategory, dependsOn
    var id: String { rawValue }
}

extension ClientMarketingSaveFlow {
    /// Process-wide draft keys: a retry after "Back to hub" or a failed save reuses its key.
    static let shared = ClientMarketingSaveFlow()
}

// MARK: - QA-01…QA-10 form

/// MKT Client Quick Add capture (Figma `5:30680`…`5:31387`). CLIENT_CAMPAIGN only.
struct MarketingCaptureForm: View {
    let momentId: String
    let projection: OperatingProjectionPayload?
    let initialCode: String
    var onSaved: () -> Void = {}
    var onDirtyChange: (Bool) -> Void = { _ in }
    var onSaveStarted: () -> Void = {}
    var onSaveFailed: (String) -> Void = { _ in }
    var onValidationFailed: () -> Void = {}
    var onClose: () -> Void = {}
    /// Pulse Edit → PATCH `revisesEventId` with optimistic `expectedVersion`.
    var revisesEventId: String? = nil
    var seedActivity: OperatingActivityPayload? = nil
    /// `.own` = OWN_BUSINESS_CAMPAIGN (MKT-OWN-QA-*); `.client` keeps CLIENT_CAMPAIGN unchanged.
    let variant: MarketingVariant

    @State private var values: MarketingClientFormValues
    @State private var pristine: MarketingClientFormValues
    @State private var errors: [String: String] = [:]
    @State private var saving = false
    @State private var lovTarget: MarketingLovTarget? = nil
    @State private var serverMessage: String? = nil
    @State private var addedMasters: [OperatingLovOption] = []

    init(
        momentId: String,
        projection: OperatingProjectionPayload?,
        initialCode: String,
        onSaved: @escaping () -> Void = {},
        onDirtyChange: @escaping (Bool) -> Void = { _ in },
        onSaveStarted: @escaping () -> Void = {},
        onSaveFailed: @escaping (String) -> Void = { _ in },
        onValidationFailed: @escaping () -> Void = {},
        onClose: @escaping () -> Void = {},
        revisesEventId: String? = nil,
        seedActivity: OperatingActivityPayload? = nil,
        variant: MarketingVariant = .client
    ) {
        self.variant = variant
        MkUi.activate(variant)
        self.momentId = momentId
        self.projection = projection
        self.initialCode = initialCode
        self.onSaved = onSaved
        self.onDirtyChange = onDirtyChange
        self.onSaveStarted = onSaveStarted
        self.onSaveFailed = onSaveFailed
        self.onValidationFailed = onValidationFailed
        self.onClose = onClose
        self.revisesEventId = revisesEventId
        self.seedActivity = seedActivity
        let seed: MarketingClientFormValues = {
            if let row = seedActivity { return Self.fromActivity(row, projection: projection, code: initialCode) }
            return MarketingCaptureForm.seed(code: initialCode, projection: projection)
        }()
        _values = State(initialValue: seed)
        _pristine = State(initialValue: seed)
    }

    private var mode: String { values.mode }
    private var own: Bool { variant.isOwn }
    /// Own guard: a client-only code (INVOICE / COLLECTION / SALE / REPRINT) never renders on Own.
    private var blockedOnOwn: Bool { own && MarketingVariantRules.isClientOnly(mode) }
    private var scope: String { ClientMarketingSaveFlow.scope(mode: mode, momentId: momentId) }

    /// Mode defaults + the campaign's current version / value for QA-07.
    static func seed(code: String, projection: OperatingProjectionPayload?) -> MarketingClientFormValues {
        let mode = MarketingClientModes.forCode(code) ?? MarketingClientModes.activity
        var v = MarketingClientFormValues(mode: mode)
        let today = MkUi.today()
        switch mode {
        case MarketingClientModes.progress, MarketingClientModes.spend,
             MarketingClientModes.payment, MarketingClientModes.collection:
            v.occurredOn = today
        case MarketingClientModes.invoice:
            v.invoiceDate = today
            v.client = projection?.partyName ?? ""
        case MarketingClientModes.revision:
            v.effectiveFrom = today
            let code = code.uppercased()
            if code == "TARGET" { v.revisionKind = "TARGET" }
            let revisions = projection?.activity?.filter { $0.eventType.uppercased() == "REVISION" } ?? []
            v.currentVersion = max(1, revisions.count)
            v.currentValue = revisions.first?.amount
        case MarketingClientModes.result:
            v.asOf = today
            v.periodEnd = today
        case MarketingClientModes.update:
            if code.uppercased() == "ISSUE" { v.updateLabel = "Issue" }
        default:
            break
        }
        return v
    }

  /// Pulse Edit prefill — keeps stable row id for PATCH.
    static func fromActivity(_ row: OperatingActivityPayload, projection: OperatingProjectionPayload?, code: String) -> MarketingClientFormValues {
        let mode = MarketingClientModes.forCode(code) ?? MarketingClientModes.forCode(row.eventType) ?? MarketingClientModes.activity
        var v = seed(code: mode, projection: projection)
        let day = String(row.occurredAt.prefix(10))
        let openActs = (projection?.openActivities?.isEmpty == false ? projection?.openActivities : nil) ?? projection?.activity ?? []
        let parent = openActs.first { $0.id == row.parentEventId }
        v.title = row.title
        v.note = row.note ?? ""
        v.channel = row.channelName ?? v.channel
        v.revisesEventId = row.id
        v.expectedVersion = row.version
        switch mode {
        case MarketingClientModes.activity:
            // Depend-on uses parentEventId of the ACTIVITY itself.
            v.parentEventId = row.parentEventId
            v.parentLabel = parent?.title ?? ""
            v.dependsOn = parent?.title ?? ""
            v.plannedStart = day
            v.ownerName = row.ownerName ?? ""
            if let stage = row.lifecycleStage, !stage.isEmpty {
                v.lifecycleStage = MarketingTaxonomy.stageLabel(stage)
            }
            if let scope = row.activityScope, !scope.isEmpty {
                v.activityScope = MarketingTaxonomy.scopeCode(scope) == "CHANNEL" ? "Channel" : "Campaign"
            } else if !(row.channelName ?? "").isEmpty {
                v.activityScope = "Channel"
            }
            if let family = row.channelFamily, !family.isEmpty {
                v.channelFamily = MarketingTaxonomy.familyLabel(family)
            }
            if let t = row.activityType, !t.isEmpty {
                v.activityType = t.prefix(1).uppercased() + t.dropFirst().lowercased()
            }
            v.suggestionName = row.title
        case MarketingClientModes.progress:
            // Progress parent is the ACTIVITY being progressed — never the dependency chain.
            if row.eventType.uppercased() == "ACTIVITY" {
                v.parentEventId = row.id
                v.parentLabel = row.title
                v.priorPercent = row.quantity
            } else {
                v.parentEventId = row.parentEventId
                v.parentLabel = parent?.title ?? ""
                v.priorPercent = parent?.quantity
            }
            v.occurredOn = day
            v.percentComplete = row.quantity ?? ""
        case MarketingClientModes.spend, MarketingClientModes.payment, MarketingClientModes.collection:
            v.parentEventId = row.parentEventId
            v.parentLabel = parent?.title ?? ""
            v.amount = row.amount ?? ""
            v.occurredOn = day
            v.vendor = row.counterpartyName ?? ""
        case MarketingClientModes.result:
            v.parentEventId = row.parentEventId
            v.parentLabel = parent?.title ?? ""
            v.asOf = day
            v.periodEnd = day
            let metric = MarketingClientQuickAddCopy.resultHeadlineMetrics.first { code in
                row.title.localizedCaseInsensitiveContains(MarketingClientQuickAddCopy.metricLabel(code))
            } ?? "LEADS"
            v.metricRows = [MarketingMetricRow(metricCode: metric, value: row.quantity ?? "")]
        default:
            v.parentEventId = row.parentEventId
            v.parentLabel = parent?.title ?? ""
        }
        return v
    }

    private func options(_ kind: String) -> [OperatingLovOption] {
        let rows = buildMarketingClientLovOptions(kind: kind, projection: projection)
        let extra = addedMasters.filter { $0.kind == kind }
        return extra + rows.filter { r in !extra.contains { $0.name.caseInsensitiveCompare(r.name) == .orderedSame } }
    }

    private var openRecordKind: String {
        switch mode {
        case MarketingClientModes.payment: return OperatingLovKind.openPayables
        case MarketingClientModes.collection: return OperatingLovKind.openInvoices
        case MarketingClientModes.approval: return OperatingLovKind.approvalItem
        default: return OperatingLovKind.openActivities
        }
    }

    private var openRecordsEmpty: Bool {
        (mode == MarketingClientModes.payment || mode == MarketingClientModes.collection) && options(openRecordKind).isEmpty
    }

    var body: some View {
        VStack(spacing: 0) {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    MkSheetHeader(
                        title: own ? MarketingOwnQuickAddCopy.title(mode) : MarketingClientQuickAddCopy.title(mode),
                        subtitle: own
                            ? MarketingOwnQuickAddCopy.context(mode, brand: projection?.title)
                            : MarketingClientQuickAddCopy.context(mode, brand: projection?.title),
                        figmaNode: own ? MarketingOwnQuickAddCopy.figmaNode(mode) : MarketingClientModes.figmaNode(mode)
                    )
                    if let serverMessage {
                        MkInfoCard(title: "Can't save yet", message: serverMessage, tone: MkUi.danger)
                    } else if let server = errors["server"] {
                        // v5.1 AT-11 (403 CLIENT_ONLY) and other server-wide errors — inline banner.
                        MkInfoCard(title: "Can't save yet", message: server, tone: MkUi.danger)
                            .accessibilityIdentifier("mkt-server-banner")
                    }
                    if let conflict = MarketingCaptureValidation.dateConflict(values) {
                        conflictCard(conflict)
                    }
                    if blockedOnOwn {
                        MkInfoCard(title: "Not on Own campaigns", message: MarketingVariantRules.ownClientOnlyMessage, tone: MkUi.warning)
                    } else if openRecordsEmpty {
                        emptyState
                    } else {
                        modeFields
                        MkTextField(label: "Note", text: $values.note, placeholder: "Optional", multiline: true)
                    }
                }
                .padding(.horizontal, 18)
                .padding(.vertical, 14)
            }
            footer
        }
        .background(MkUi.theme.surface.ignoresSafeArea())
        .onChange(of: values) { _, next in
            onDirtyChange(next != pristine)
            if !errors.isEmpty { errors = [:] }
            serverMessage = nil
        }
        .sheet(item: $lovTarget) { target in
            lovSheet(target)
        }
    }

    // MARK: Fields per mode

    @ViewBuilder
    private var modeFields: some View {
        switch mode {
        case MarketingClientModes.activity: activityFields
        case MarketingClientModes.progress: progressFields
        case MarketingClientModes.spend: spendFields
        case MarketingClientModes.payment, MarketingClientModes.collection: settleFields
        case MarketingClientModes.invoice: invoiceFields
        case MarketingClientModes.revision: revisionFields
        case MarketingClientModes.approval: approvalFields
        case MarketingClientModes.update: updateFields
        default: resultFields
        }
    }

    @ViewBuilder
    private var activityFields: some View {
        MkSectionLabel(text: MarketingClientQuickAddCopy.activityStageHeader)
        MkChips(options: MarketingTaxonomy.lifecycleStages, selected: values.lifecycleStage, error: errors["lifecycleStage"]) {
            applyLifecycleStage($0)
        }
        MkSectionLabel(text: MarketingClientQuickAddCopy.activityScopeHeader)
        MkChips(options: MarketingTaxonomy.activityScopes, selected: values.activityScope, error: errors["activityScope"]) {
            applyActivityScope($0)
        }
        if MarketingTaxonomy.scopeCode(values.activityScope) == "CHANNEL" {
            MkSectionLabel(text: MarketingClientQuickAddCopy.activityFamilyHeader)
            MkChips(options: MarketingTaxonomy.channelFamilies, selected: values.channelFamily, error: errors["channelFamily"]) {
                applyChannelFamily($0)
            }
            MkSelectRow(label: "Channel", value: values.channel, placeholder: "Pick a configured channel", error: errors["channel"]) {
                lovTarget = .channel
            }
        }
        MkSectionLabel(text: MarketingClientQuickAddCopy.activityDetailsHeader)
        let suggestions = MarketingTaxonomy.suggestionNames(
            stage: values.lifecycleStage,
            scope: values.activityScope,
            family: values.channelFamily.isEmpty ? nil : values.channelFamily
        )
        MkChips(options: suggestions, selected: values.suggestionName.isEmpty ? suggestions[0] : values.suggestionName) {
            applySuggestion($0)
        }
        MkTextField(label: "Title", text: $values.title, placeholder: "e.g. Diwali reel · cut 2", error: errors["title"])
        MkChips(options: MarketingTaxonomy.operationalActions, selected: values.activityType, error: errors["activityType"]) {
            values.activityType = $0
        }
        MkTextField(label: "Milestone", text: $values.milestone, placeholder: "Optional")
        MkTextField(label: "Creative version", text: $values.creativeVersion, placeholder: "e.g. v2")
        MkSectionLabel(text: MarketingClientQuickAddCopy.activityOwnershipHeader)
        MkSelectRow(label: "Owner", value: values.ownerName, placeholder: "Pick a team member") { lovTarget = .owner }
        MkDateField(label: "Planned start", day: $values.plannedStart, optional: true)
        MkDateField(label: "Due date", day: $values.dueDate, error: errors["dueDate"])
        MkSelectRow(label: "Depends on", value: values.dependsOn, placeholder: "Optional") { lovTarget = .dependsOn }
        Toggle("Proof required to mark done", isOn: $values.proofRequired)
            .font(.system(size: 13)).foregroundStyle(MkUi.theme.ink).tint(MkUi.theme.accent)
    }

    private func applyLifecycleStage(_ stage: String) {
        values.lifecycleStage = stage
        clearIncompatibleChannelIfNeeded()
        refreshSuggestionPrefill()
    }

    private func applyActivityScope(_ scope: String) {
        values.activityScope = scope
        if MarketingTaxonomy.scopeCode(scope) == "CAMPAIGN" {
            values.channel = ""
            values.channelFamily = ""
        }
        clearIncompatibleChannelIfNeeded()
        refreshSuggestionPrefill()
    }

    private func applyChannelFamily(_ family: String) {
        values.channelFamily = family
        clearIncompatibleChannelIfNeeded()
        refreshSuggestionPrefill()
    }

    private func applySuggestion(_ name: String) {
        values.suggestionName = name
        if name != "Custom" {
            let hit = MarketingTaxonomy.suggestion(
                stage: values.lifecycleStage,
                scope: values.activityScope,
                family: values.channelFamily.isEmpty ? nil : values.channelFamily
            )
            values.title = hit.name
            values.activityType = hit.action
        }
    }

    private func refreshSuggestionPrefill() {
        let hit = MarketingTaxonomy.suggestion(
            stage: values.lifecycleStage,
            scope: values.activityScope,
            family: values.channelFamily.isEmpty ? nil : values.channelFamily
        )
        values.suggestionName = hit.name
        if values.title.isEmpty || MarketingTaxonomy.suggestionNames(
            stage: values.lifecycleStage,
            scope: values.activityScope,
            family: values.channelFamily.isEmpty ? nil : values.channelFamily
        ).contains(values.title) {
            values.title = hit.name
        }
        values.activityType = hit.action
    }

    private func clearIncompatibleChannelIfNeeded() {
        // Channel cleared only when scope moves to campaign or family changes away from current channel hint.
        if MarketingTaxonomy.scopeCode(values.activityScope) == "CAMPAIGN" {
            values.channel = ""
        }
    }

    @ViewBuilder
    private var progressFields: some View {
        MkSelectRow(label: "Activity", value: values.parentLabel, placeholder: "Pick an open activity", error: errors["parentEventId"]) {
            lovTarget = .parent
        }
        MkChips(options: MarketingClientQuickAddCopy.progressModes, selected: values.reportingMode.capitalized) {
            values.reportingMode = $0.uppercased()
        }
        MkTextField(label: "Percent complete", text: $values.percentComplete, placeholder: "e.g. 25", error: errors["percentComplete"], keyboard: .decimalPad)
        if let after = MarketingClientDrafts.progressAfter(mode: values.reportingMode, prior: values.priorPercent, entered: values.percentComplete) {
            Text("After this update · \(MarketingMoney.plain(after))%")
                .font(.system(size: 12)).foregroundStyle(MkUi.theme.accentSoft)
        }
        MkChips(options: MarketingClientQuickAddCopy.progressStatuses, selected: values.activityStatus, error: errors["activityStatus"]) {
            values.activityStatus = $0
        }
        MkTextField(label: "Proof / publishing URL", text: $values.evidenceUrl, placeholder: MarketingClientQuickAddCopy.progressProofHint, error: errors["evidenceUrl"], keyboard: .URL)
        MkDateField(label: "Updated on", day: $values.occurredOn, error: errors["occurredOn"])
    }

    @ViewBuilder
    private var spendFields: some View {
        if own { ownSpendFields } else { clientSpendFields }
    }

    /// MKT-OWN-QA-03 `5:39127`: amount → category → vendor (conditional) → activity (optional) → dates → channel.
    @ViewBuilder
    private var ownSpendFields: some View {
        MkTextField(label: "Amount (₹)", text: $values.amount, placeholder: "0", error: errors["amount"], keyboard: .decimalPad)
        Text(MarketingOwnQuickAddCopy.spendAmountHelper).font(.system(size: 11)).foregroundStyle(MkUi.theme.body)
        MkChips(options: MarketingClientQuickAddCopy.spendStatuses, selected: values.spendStatus) { picked in
            values.spendStatus = picked
            if picked == "Paid" { values.paidAmount = values.amount }
            if picked == "Unpaid" { values.paidAmount = "" }
        }
        if values.spendStatus == "Part paid" {
            MkTextField(label: "Paid amount (₹)", text: $values.paidAmount, placeholder: "Amount paid now", error: errors["receivedAmount"], keyboard: .decimalPad)
        } else if values.spendStatus == "Paid", !values.amount.isEmpty {
            Text("Paid · \(MarketingMoney.formatInr(values.amount)) (full spend total)")
                .font(.system(size: 11))
                .foregroundStyle(MkUi.theme.body)
        }
        MkSelectRow(label: "Spend category", value: values.spendCategory, error: errors["spendCategory"]) { lovTarget = .spendCategory }
        MkSelectRow(
            label: MarketingOwnQuickAddCopy.spendVendorRowLabel(category: values.spendCategory),
            value: values.vendor,
            placeholder: MarketingOwnQuickAddCopy.vendorCreate,
            error: errors["vendor"]
        ) { lovTarget = .vendor }
        MkSelectRow(label: MarketingOwnQuickAddCopy.spendActivityLabel, value: values.parentLabel, placeholder: "Optional", error: errors["parentEventId"]) {
            lovTarget = .parent
        }
        MkDateField(label: "Spend date", day: $values.occurredOn, error: errors["occurredOn"])
        if values.spendStatus != "Paid" {
            MkDateField(label: "Pay by", day: $values.dueDate, optional: true)
        }
        MkSelectRow(label: MarketingOwnQuickAddCopy.spendChannelLabel, value: values.channel, placeholder: "Optional") { lovTarget = .channel }
        if let hold = errors["holdStatus"] {
            MkInfoCard(title: "Campaign on hold", message: hold, tone: MkUi.warning)
        }
    }

    @ViewBuilder
    private var clientSpendFields: some View {
        MkSelectRow(label: "Activity", value: values.parentLabel, placeholder: "Pick the activity", error: errors["parentEventId"]) {
            lovTarget = .parent
        }
        MkTextField(label: "Amount (₹)", text: $values.amount, placeholder: "0", error: errors["amount"], keyboard: .decimalPad)
        MkChips(options: MarketingClientQuickAddCopy.spendStatuses, selected: values.spendStatus) { picked in
            values.spendStatus = picked
            if picked == "Paid" { values.paidAmount = values.amount }
            if picked == "Unpaid" { values.paidAmount = "" }
        }
        if values.spendStatus == "Part paid" {
            MkTextField(label: "Paid amount (₹)", text: $values.paidAmount, placeholder: "Amount paid now", error: errors["receivedAmount"], keyboard: .decimalPad)
        } else if values.spendStatus == "Paid", !values.amount.isEmpty {
            Text("Paid · \(MarketingMoney.formatInr(values.amount)) (full spend total)")
                .font(.system(size: 12))
                .foregroundStyle(MkUi.theme.body)
        }
        if let total = MarketingMoney.decimal(values.amount), values.spendStatus != "Unpaid" {
            let paid = values.spendStatus == "Paid" ? total : (MarketingMoney.decimal(values.paidAmount) ?? 0)
            if paid > 0, paid <= total {
                Text("Total \(MarketingMoney.formatInr(total)) · Paid \(MarketingMoney.formatInr(paid)) · Remaining \(MarketingMoney.formatInr(total - paid))")
                    .font(.system(size: 12))
                    .foregroundStyle(MkUi.theme.accentSoft)
            }
        }
        MkSelectRow(label: "Spend category", value: values.spendCategory, error: errors["spendCategory"]) { lovTarget = .spendCategory }
        MkSelectRow(label: "Vendor", value: values.vendor, placeholder: MarketingClientQuickAddCopy.vendorSavedOnly, error: errors["vendor"]) {
            lovTarget = .vendor
        }
        MkSelectRow(label: "Channel", value: values.channel, placeholder: "Optional") { lovTarget = .channel }
        MkDateField(label: "Spend date", day: $values.occurredOn, error: errors["occurredOn"])
        if values.spendStatus != "Paid" {
            MkDateField(label: "Pay by", day: $values.dueDate, optional: true)
        }
    }

    @ViewBuilder
    private var settleFields: some View {
        let isPayment = mode == MarketingClientModes.payment
        MkSelectRow(
            label: isPayment ? "Open payable" : "Open invoice",
            value: values.parentLabel,
            placeholder: isPayment ? "Pick an open spend" : "Pick an open invoice",
            error: errors["parentEventId"]
        ) { lovTarget = .parent }
        if !isPayment {
            if values.parentEventId != nil {
                let invTotal = values.parentInvoiceTotal ?? values.parentOpenAmount
                let outstanding = values.parentOpenAmount
                let received = MarketingMoney.decimal(invTotal).flatMap { t in
                    MarketingMoney.decimal(outstanding).map { t - $0 }
                }
                VStack(alignment: .leading, spacing: 4) {
                    if let invTotal { Text("Invoice total · \(MarketingMoney.formatInr(invTotal))").font(.system(size: 12)) }
                    if let received, received > 0 { Text("Received to date · \(MarketingMoney.formatInr(received))").font(.system(size: 12)) }
                    if let outstanding { Text("Outstanding · \(MarketingMoney.formatInr(outstanding))").font(.system(size: 12, weight: .semibold)) }
                }
                .foregroundStyle(MkUi.theme.body)
            }
        }
        MkChips(options: MarketingClientQuickAddCopy.settleModes, selected: values.settleMode) { picked in
            values.settleMode = picked
            if picked == "Full", let open = values.parentOpenAmount { values.amount = MarketingMoney.clean(open) ?? values.amount }
        }
        if isPayment {
            Text(values.settleMode == "Full" ? "Full payment prefills the open balance." : "Partial lets you edit the amount.")
                .font(.system(size: 11))
                .foregroundStyle(MkUi.theme.body)
        }
        MkTextField(label: isPayment ? "Amount paid (₹)" : "Amount received (₹)", text: $values.amount, placeholder: "0", error: errors["amount"], keyboard: .decimalPad)
        if let open = values.parentOpenAmount, let amt = MarketingMoney.decimal(values.amount) {
            Text("Remaining after this · \(MarketingMoney.formatInr((MarketingMoney.decimal(open) ?? 0) - amt))")
                .font(.system(size: 12))
                .foregroundStyle(MkUi.theme.accentSoft)
        }
        MkTextField(label: "TDS (₹)", text: $values.tdsAmount, placeholder: "Optional", error: errors["tdsAmount"], keyboard: .decimalPad)
        if let remaining = MarketingClientDrafts.remainingAfter(open: values.parentOpenAmount, amount: values.amount, tds: values.tdsAmount) {
            Text("Remaining after this · \(MarketingMoney.formatInr(remaining))")
                .font(.system(size: 12))
                .foregroundStyle(remaining < 0 ? MkUi.danger : MkUi.theme.accentSoft)
        }
        MkChips(options: MarketingClientQuickAddCopy.paymentMethods, selected: values.method) { values.method = $0 }
        if values.method == "UPI" || values.method == "Cheque" {
            MkTextField(label: values.method == "UPI" ? "UPI reference" : "Cheque number", text: $values.reference, error: errors["reference"])
        }
        MkDateField(label: isPayment ? "Paid on" : "Received on", day: $values.occurredOn, error: errors["occurredOn"])
    }

    @ViewBuilder
    private var invoiceFields: some View {
        MkSelectRow(label: "Client", value: values.client, placeholder: MarketingClientQuickAddCopy.clientSavedOnly, error: errors["client"]) {
            lovTarget = .client
        }
        MkChips(options: MarketingClientQuickAddCopy.invoiceKinds, selected: values.invoiceKind) { values.invoiceKind = $0 }
        // MKT-05: GST rate sits immediately above Exclusive / Inclusive.
        Text("GST rate")
            .font(.system(size: 12, weight: .medium))
            .foregroundStyle(MkUi.theme.body)
        MkChips(options: ["18%", "12%", "5%", "0%"], selected: values.gstRate.isEmpty ? "18%" : "\(values.gstRate)%") { picked in
            values.gstRate = picked.replacingOccurrences(of: "%", with: "")
        }
        MkChips(options: ["Exclusive", "Inclusive"], selected: values.taxMode.capitalized) { values.taxMode = $0.uppercased() }
        MkSectionLabel(text: "Services")
        ForEach($values.invoiceLines) { $line in
            HStack(spacing: 8) {
                Text(line.name).font(.system(size: 13)).foregroundStyle(MkUi.theme.ink).frame(maxWidth: .infinity, alignment: .leading)
                TextField("Qty", text: $line.quantity).keyboardType(.decimalPad).frame(width: 44)
                    .foregroundStyle(MkUi.theme.ink)
                TextField("₹", text: $line.amount).keyboardType(.decimalPad).frame(width: 90)
                    .foregroundStyle(MkUi.theme.ink)
                Button { values.invoiceLines.removeAll { $0.id == line.id } } label: {
                    Image(systemName: "minus.circle").foregroundStyle(MkUi.theme.body)
                }
                .accessibilityLabel("Remove \(line.name)")
            }
            .padding(10)
            .background(MkUi.fieldBg)
            .clipShape(RoundedRectangle(cornerRadius: 10))
        }
        Button(values.invoiceLines.isEmpty ? MarketingClientQuickAddCopy.serviceFind : MarketingClientQuickAddCopy.addAnotherService) {
            lovTarget = .service
        }
        .font(.system(size: 13, weight: .semibold))
        .foregroundStyle(MkUi.theme.accentSoft)
        if values.invoiceLines.isEmpty {
            MkTextField(label: "Amount (₹)", text: $values.amount, placeholder: "0", error: errors["amount"], keyboard: .decimalPad)
        } else {
            if let total = MarketingClientDrafts.invoiceTotal(values.invoiceLines) {
                Text("Subtotal · \(MarketingMoney.formatInr(total))")
                    .font(.system(size: 13, weight: .semibold)).foregroundStyle(MkUi.theme.ink)
            }
            MkErrorText(text: errors["amount"])
        }
        if let taxable = MarketingClientDrafts.invoiceTotal(values.invoiceLines) ?? MarketingMoney.decimal(values.amount),
           let rate = MarketingMoney.decimal(values.gstRate) {
            let summary = MarketingClientDrafts.invoiceGstSummary(
                taxable: taxable,
                rate: rate,
                exclusive: values.taxMode.uppercased() != "INCLUSIVE"
            )
            Text("Taxable \(MarketingMoney.formatInr(summary.taxable)) · GST \(MarketingMoney.formatInr(summary.gst)) · Total \(MarketingMoney.formatInr(summary.total))")
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(MkUi.theme.ink)
        }
        MkTextField(label: "Invoice number", text: $values.invoiceNumber, placeholder: MarketingClientQuickAddCopy.autoInvoiceLabel(nil), error: errors["invoiceNumber"])
        MkDateField(label: "Invoice date", day: $values.invoiceDate, error: errors["invoiceDate"])
        MkDateField(label: "Due date", day: $values.dueDate, error: errors["dueDate"])
    }

    @ViewBuilder
    private var revisionFields: some View {
        MkChips(
            options: MarketingClientQuickAddCopy.revisionKinds.map(\.label),
            selected: MarketingClientQuickAddCopy.revisionKinds.first { $0.code == values.revisionKind }?.label ?? "",
            error: errors["revisionKind"]
        ) { label in
            values.revisionKind = MarketingClientQuickAddCopy.revisionKinds.first { $0.label == label }?.code ?? "BUDGET"
            if values.revisionKind == "CHANNEL_ALLOCATION", values.channelMoves.isEmpty {
                values.channelMoves = [MarketingChannelMove(channelName: "", amount: ""), MarketingChannelMove(channelName: "", amount: "")]
            }
        }
        if values.revisionKind == "CHANNEL_ALLOCATION" {
            channelMovesEditor
        } else {
            MkTextField(label: "New amount (₹)", text: $values.amount, placeholder: "0", error: errors["amount"], keyboard: .decimalPad)
            if let diff = MarketingClientDrafts.revisionDiff(current: values.currentValue, next: values.amount) {
                let pct = diff.percent.map { " (\(MarketingMoney.plain($0))%)" } ?? ""
                Text("v\(values.currentVersion) → v\(values.currentVersion + 1) · \(MarketingMoney.formatInr(diff.delta))\(pct)")
                    .font(.system(size: 12)).foregroundStyle(MkUi.theme.accentSoft)
            }
        }
        MkChips(options: MarketingClientQuickAddCopy.revisionReasons, selected: values.reason, error: errors["reason"]) { values.reason = $0 }
        MkSelectRow(label: "Approver", value: values.approver, placeholder: "Optional") { lovTarget = .approver }
        MkDateField(label: "Effective from", day: $values.effectiveFrom, error: errors["effectiveFrom"])
    }

    @ViewBuilder
    private var channelMovesEditor: some View {
        MkSectionLabel(text: "Channel moves · − from, + to")
        ForEach($values.channelMoves) { $move in
            HStack(spacing: 8) {
                TextField("Channel", text: $move.channelName).foregroundStyle(MkUi.theme.ink)
                TextField("±₹", text: $move.amount).keyboardType(.numbersAndPunctuation).frame(width: 100)
                    .foregroundStyle(MkUi.theme.ink)
            }
            .padding(10)
            .background(MkUi.fieldBg)
            .clipShape(RoundedRectangle(cornerRadius: 10))
        }
        Button("+ Add channel") { values.channelMoves.append(MarketingChannelMove(channelName: "", amount: "")) }
            .font(.system(size: 13, weight: .semibold)).foregroundStyle(MkUi.theme.accentSoft)
        Text("Net · \(MarketingMoney.formatInr(MarketingClientDrafts.channelMovesNet(values.channelMoves)))")
            .font(.system(size: 12)).foregroundStyle(MkUi.theme.body)
        MkErrorText(text: errors["channelMoves"] ?? errors["channel"])
    }

    @ViewBuilder
    private var approvalFields: some View {
        MkChips(
            options: MarketingClientQuickAddCopy.decisionActions.map(\.label),
            selected: MarketingClientQuickAddCopy.decisionActions.first { $0.code == values.decisionAction }?.label ?? ""
        ) { label in
            values.decisionAction = MarketingClientQuickAddCopy.decisionActions.first { $0.label == label }?.code ?? "APPROVE"
        }
        if values.decisionAction != "REQUEST" {
            MkSelectRow(label: "Item to decide", value: values.parentLabel, placeholder: "Pick a pending item", error: errors["parentEventId"]) {
                lovTarget = .decisionItem
            }
        } else {
            MkTextField(label: "What needs a decision", text: $values.title, placeholder: "e.g. Approve influencer shortlist")
            MkSelectRow(label: "Requested by", value: values.requestedBy, placeholder: "Optional") { lovTarget = .requestedBy }
            MkTextField(label: "Amount (₹)", text: $values.amount, placeholder: "Optional", keyboard: .decimalPad)
        }
        if values.decisionAction == "DELEGATE" {
            MkSelectRow(label: "Delegate to", value: values.delegateTo, placeholder: "Pick a team member", error: errors["delegateTo"]) {
                lovTarget = .delegateTo
            }
        }
        MkTextField(label: "Reason", text: $values.reason, placeholder: "Required to reject or request changes", error: errors["reason"], multiline: true)
        MkDateField(label: "Decide by", day: $values.decideBy, optional: true)
    }

    @ViewBuilder
    private var updateFields: some View {
        MkChips(options: MarketingClientQuickAddCopy.updateTypes.map(\.label), selected: values.updateLabel) { values.updateLabel = $0 }
        MkTextField(label: "Update", text: $values.title, placeholder: "What happened?", error: errors["title"], multiline: true)
        let type = MarketingClientDrafts.updateTypeCode(values.updateLabel)
        if type == "ISSUE" || type == "RISK" {
            MkChips(
                options: MarketingClientQuickAddCopy.severities.map(\.label),
                selected: MarketingClientQuickAddCopy.severities.first { $0.code == values.severity }?.label ?? "",
                error: errors["severity"]
            ) { label in
                values.severity = MarketingClientQuickAddCopy.severities.first { $0.label == label }?.code ?? ""
            }
        }
        MkSelectRow(label: "Assignee", value: values.assignee, placeholder: "Optional") { lovTarget = .assignee }
        MkSelectRow(label: "Linked activity", value: values.parentLabel, placeholder: "Optional") { lovTarget = .parent }
    }

    @ViewBuilder
    private var resultFields: some View {
        if own {
            // MKT-OWN-QA-10: orders snapshot + attributed sales are observational, never booked.
            MkInfoCard(title: MarketingOwnQuickAddCopy.resultOrdersSnapshot, message: MarketingOwnQuickAddCopy.resultAttributedNote)
                .accessibilityIdentifier("mkt-own-result-snapshot")
        }
        MkSelectRow(
            label: "Linked activity",
            value: values.parentLabel,
            placeholder: "Optional",
            error: errors["parentEventId"]
        ) { lovTarget = .parent }
        MkSectionLabel(text: "Metrics · \(MarketingClientQuickAddCopy.coverageBlank)")
        ForEach($values.metricRows) { $row in
            HStack(spacing: 8) {
                Menu {
                    ForEach(MarketingClientQuickAddCopy.resultMetrics, id: \.code) { m in
                        Button(m.label) { row.metricCode = m.code }
                    }
                } label: {
                    Text(MarketingClientQuickAddCopy.metricLabel(row.metricCode))
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundStyle(MkUi.theme.ink)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                TextField("Not measured", text: $row.value).keyboardType(.decimalPad).frame(width: 110)
                    .foregroundStyle(MkUi.theme.ink)
                Text(row.unit).font(.system(size: 11)).foregroundStyle(MkUi.theme.body).frame(width: 40)
                if values.metricRows.count > 1 {
                    Button { values.metricRows.removeAll { $0.id == row.id } } label: {
                        Image(systemName: "minus.circle").foregroundStyle(MkUi.theme.body)
                    }
                    .accessibilityLabel("Remove metric")
                }
            }
            .padding(10)
            .background(MkUi.fieldBg)
            .clipShape(RoundedRectangle(cornerRadius: 10))
        }
        Button(MarketingClientQuickAddCopy.addMetric) {
            let used = Set(values.metricRows.map(\.metricCode))
            let next = MarketingClientQuickAddCopy.resultHeadlineMetrics.first { !used.contains($0) } ?? "CLICKS"
            values.metricRows.append(MarketingMetricRow(metricCode: next))
        }
        .font(.system(size: 13, weight: .semibold)).foregroundStyle(MkUi.theme.accentSoft)
        MkErrorText(text: errors["metricRows"])
        MkSelectRow(label: "Channel", value: values.channel, placeholder: "Pick a channel", error: errors["channel"]) { lovTarget = .channel }
        Text("Measurement basis")
            .font(.system(size: 12, weight: .medium))
            .foregroundStyle(MkUi.theme.body)
        MkChips(
            options: MarketingClientQuickAddCopy.progressModes,
            selected: values.reportingMode.capitalized
        ) { values.reportingMode = $0.uppercased() }
        MkChips(options: MarketingClientQuickAddCopy.resultSources, selected: values.resultSource) { values.resultSource = $0 }
        MkDateField(label: "Period start", day: $values.periodStart, error: errors["period"])
        MkDateField(label: "Period end", day: $values.periodEnd)
        MkDateField(label: "As of", day: $values.asOf, error: errors["asOf"])
        if values.metricRows.contains(where: { MarketingClientQuickAddCopy.needsAttribution($0.metricCode) }) {
            MkSelectRow(label: "Attribution model", value: values.attributionModel, error: errors["attributionModel"]) {
                lovTarget = .attributionModel
            }
            MkTextField(label: "Attribution window", text: $values.attributionWindow, placeholder: "e.g. 7-day click")
        }
    }

    // MARK: Cards / footer

    private func conflictCard(_ c: MarketingCaptureValidation.DateConflict) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            MkInfoCard(title: c.title, message: c.body, tone: MkUi.warning)
            HStack(spacing: 10) {
                Button("Use \(MarketingCaptureValidation.chosenDate(values) ?? "this date")") { values.conflictConfirmed = true }
                if let other = values.conflictingDate {
                    Button("Use \(other)") {
                        switch mode {
                        case MarketingClientModes.revision: values.effectiveFrom = other
                        default: values.occurredOn = other
                        }
                        values.conflictConfirmed = true
                    }
                }
            }
            .font(.system(size: 13, weight: .semibold))
            .foregroundStyle(MkUi.warning)
        }
    }

    private var emptyState: some View {
        let isPayment = mode == MarketingClientModes.payment
        return VStack(alignment: .leading, spacing: 10) {
            if own && isPayment {
                MkInfoCard(title: MarketingOwnQuickAddCopy.paymentEmptyTitle, message: MarketingOwnQuickAddCopy.paymentEmptyBody)
                    .accessibilityIdentifier("figma-\(MarketingOwnQuickAddCopy.paymentEmptyFigma)")
                Text(MarketingOwnQuickAddCopy.paymentEmpty).font(.system(size: 12)).foregroundStyle(MkUi.theme.body)
            } else {
            MkInfoCard(
                title: isPayment ? MarketingClientQuickAddCopy.paymentEmpty : MarketingClientQuickAddCopy.collectionEmpty,
                message: isPayment
                    ? "Record a vendor spend first — payments settle an open payable on this campaign."
                    : "Raise a client invoice first — collections settle an open invoice on this campaign."
            )
            .accessibilityIdentifier("figma-\(isPayment ? MarketingClientQuickAddCopy.paymentEmptyFigma : MarketingClientQuickAddCopy.collectionEmptyFigma)")
            }
        }
    }

    private var footer: some View {
        VStack(spacing: 6) {
            if let why = Optional(own ? MarketingOwnQuickAddCopy.why(mode) : MarketingClientQuickAddCopy.why(mode)), !why.isEmpty {
                Text(why).font(.system(size: 11)).foregroundStyle(MkUi.theme.body)
            }
            MkPrimaryButton(title: ctaTitle, busy: saving, enabled: !openRecordsEmpty && !blockedOnOwn) { save() }
        }
        .padding(.horizontal, 18)
        .padding(.vertical, 12)
        .background(MkUi.theme.surface)
    }

    private var ctaTitle: String {
        switch mode {
        case MarketingClientModes.update: return MarketingClientQuickAddCopy.updateCta(values.updateLabel)
        case MarketingClientModes.approval:
            let label = MarketingClientQuickAddCopy.decisionActions.first { $0.code == values.decisionAction }?.label ?? ""
            return MarketingClientQuickAddCopy.decisionCta(label)
        case MarketingClientModes.revision: return MarketingClientQuickAddCopy.revisionCta(nextVersion: values.currentVersion + 1)
        default: return own ? MarketingOwnQuickAddCopy.cta(mode) : MarketingClientQuickAddCopy.cta(mode)
        }
    }

    // MARK: LOV

    private func lovKind(_ t: MarketingLovTarget) -> String {
        switch t {
        case .parent: return openRecordKind
        case .decisionItem: return OperatingLovKind.approvalItem
        case .dependsOn: return OperatingLovKind.openActivities
        case .vendor: return OperatingLovKind.vendor
        case .client: return OperatingLovKind.client
        case .channel: return OperatingLovKind.channel
        case .owner, .approver, .requestedBy, .delegateTo, .assignee: return OperatingLovKind.teamMember
        case .service: return OperatingLovKind.service
        case .metric: return OperatingLovKind.metric
        case .attributionModel: return OperatingLovKind.attributionModel
        case .spendCategory: return OperatingLovKind.marketingSpendCategory
        }
    }

    private func lovSheet(_ target: MarketingLovTarget) -> some View {
        let kind = lovKind(target)
        let canAdd = target == .vendor || target == .client
        return SearchableOperatingLovSheet(
            kind: kind,
            title: OperatingLovKind.title(for: kind),
            options: options(kind),
            canAdd: canAdd,
            accent: MkUi.theme.accent,
            companyId: nil,
            momentId: momentId,
            onSelect: { option in
                apply(target, option)
                lovTarget = nil
            },
            onAdd: canAdd ? { name, _, _ in
                Task { await createParty(target: target, name: name) }
            } : nil,
            onDismiss: { lovTarget = nil }
        )
    }

    private func apply(_ target: MarketingLovTarget, _ o: OperatingLovOption) {
        switch target {
        case .parent, .decisionItem:
            values.parentEventId = o.id
            values.parentLabel = o.name
            values.parentOpenAmount = o.detailAmount
            if let row = projection?.paymentReadiness?.first(where: { $0.id == o.id }) {
                values.parentInvoiceTotal = row.total
                if values.parentCounterparty == nil { values.parentCounterparty = row.counterpartyName }
            }
            if let act = projection?.activity?.first(where: { $0.id == o.id }) {
                values.parentCounterparty = act.counterpartyName
                if mode == MarketingClientModes.progress { values.priorPercent = act.quantity }
                if mode == MarketingClientModes.spend, values.channel.isEmpty { values.channel = act.channelName ?? "" }
            }
            if let open = o.detailAmount.flatMap({ MarketingMoney.clean($0) }) {
                let openDec = MarketingMoney.decimal(open) ?? 0
                let current = MarketingMoney.decimal(values.amount) ?? 0
                if values.settleMode == "Full" || current <= 0 || current > openDec {
                    values.amount = open
                }
            }
        case .vendor: values.vendor = o.name
        case .client: values.client = o.name
        case .channel: values.channel = o.name
        case .owner: values.ownerName = o.name
        case .approver: values.approver = o.name
        case .requestedBy: values.requestedBy = o.name
        case .delegateTo: values.delegateTo = o.name
        case .assignee: values.assignee = o.name
        case .dependsOn:
            values.dependsOn = o.name
            values.parentEventId = o.id
            values.parentLabel = o.name
        case .service:
            values.invoiceLines.append(
                MarketingInvoiceLine(name: o.name, amount: MarketingMoney.clean(o.sellPrice) ?? "", masterId: o.id, sac: o.hsn, gstRate: o.gstRate)
            )
        case .metric: break
        case .attributionModel: values.attributionModel = o.name
        case .spendCategory: values.spendCategory = o.name
        }
    }

    /// "Vendor / Client not listed? Create" — saved master, then select it.
    @MainActor
    private func createParty(target: MarketingLovTarget, name: String) async {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }
        let kind = target == .vendor ? "VENDOR" : "CUSTOMER"
        if let companyId = projection?.companyId {
            _ = try? await APIClient.shared.createOperatingMaster(
                companyId: companyId,
                body: OperatingMasterCreateBody(kind: kind, name: trimmed, momentId: momentId),
                idempotencyKey: UUID().uuidString
            )
        }
        let lovKind = target == .vendor ? OperatingLovKind.vendor : OperatingLovKind.client
        let option = OperatingLovOption(id: "new:\(trimmed)", name: trimmed, kind: lovKind, subtitle: "Just added")
        addedMasters.append(option)
        apply(target, option)
        lovTarget = nil
    }

    // MARK: Save

    private func save() {
        guard !saving else { return }
        let client = MarketingCaptureValidation.validate(values, variant: variant)
        if !client.isEmpty {
            errors = MarketingCaptureValidation.inlineErrors(mode: mode, client: client, server: [:])
            if let server = client["server"] { errors["server"] = server }
            onValidationFailed()
            return
        }
        let flow = ClientMarketingSaveFlow.shared
        let scope = self.scope
        let key = flow.keyFor(scope)
        let submission = MarketingClientDrafts.build(values, idempotencyKey: key)
        let keys = submission.drafts.map(\.idempotencyKey) + [key]
        let momentId = self.momentId
        let mode = self.mode
        saving = true
        onSaveStarted()
        let saved = onSaved
        let failed = onSaveFailed
        Task { @MainActor in
            do {
                try await flow.submit(
                    submission,
                    record: { try await recordMarketingClientDraft(momentId: momentId, draft: $0) },
                    decide: { eventId, decision, reason, k in
                        _ = try await APIClient.shared.decideOperatingEvent(
                            momentId: momentId, eventId: eventId, decision: decision, reason: reason, idempotencyKey: k
                        )
                    }
                )
                flow.onSaved(scope)
                saving = false
                saved()
            } catch {
                var server: [String: String] = [:]
                for k in Set(keys) { server.merge(OperatingFieldErrorsRegistry.take(key: k)) { a, _ in a } }
                let f = MarketingCaptureValidation.failure(error, serverFieldErrors: server)
                saving = false
                errors = MarketingCaptureValidation.inlineErrors(mode: mode, client: [:], server: f.fieldErrors)
                if let server = f.fieldErrors["server"] { errors["server"] = server }
                if let hold = f.fieldErrors["holdStatus"] { errors["holdStatus"] = hold }
                if f.fieldErrors.isEmpty { serverMessage = f.message }
                // 403 CLIENT_ONLY resolves to Validation — keep the overlay off the Permission wording.
                let overlayMessage = (f.state == .validation && OperatingQaStates.isForbidden(f.message))
                    ? MarketingVariantRules.ownClientOnlyMessage
                    : (f.message ?? "Couldn't save. Try again.")
                failed(overlayMessage)
            }
        }
    }
}
