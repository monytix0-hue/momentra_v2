import SwiftUI

/// MKT Client Quick Add utilities — Campaign hold (`5:32661`), Budget transfer (`5:32839`),
/// Reprint invoice (`5:32929`, read-only). CLIENT_CAMPAIGN only; Own keeps its chrome-only tiles.
enum MarketingClientUtilities {
    static let hold = "HOLD"
    static let transfer = "TRANSFER"
    static let reprint = "REPRINT"

    static let holdFigma = "5:32661"
    static let transferFigma = "5:32839"
    static let reprintFigma = "5:32929"

    static func isUtility(_ code: String?) -> Bool {
        [hold, transfer, reprint].contains((code ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased())
    }

    private static func isHoldRow(_ a: OperatingActivityPayload) -> Bool { a.title.lowercased().hasPrefix("campaign hold") }
    private static func isResumeRow(_ a: OperatingActivityPayload) -> Bool { a.title.lowercased().hasPrefix("campaign resumed") }

    /// Latest hold/resume row wins — the server is still the authority (`holdStatus` errors).
    static func isHeld(_ activity: [OperatingActivityPayload]) -> Bool {
        activity.filter { isHoldRow($0) || isResumeRow($0) }
            .max { $0.occurredAt < $1.occurredAt }
            .map(isHoldRow) ?? false
    }

    static func holdSlip(_ activity: [OperatingActivityPayload]) -> String {
        "CH-\(activity.filter(isHoldRow).count + 1)"
    }

    static func transferSlip(_ activity: [OperatingActivityPayload]) -> String {
        let n = activity.filter { $0.title.lowercased().hasPrefix("budget transfer") }.count + 1
        return "TRF-" + String(format: "%03d", n)
    }

    static func validateHold(reason: String, resume: Bool) -> [String: String] {
        (!resume && reason.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty) ? ["reason": "Add a reason for the hold."] : [:]
    }

    static func validateTransfer(from: String, to: String, amount: String) -> [String: String] {
        var e: [String: String] = [:]
        let f = from.trimmingCharacters(in: .whitespacesAndNewlines)
        let t = to.trimmingCharacters(in: .whitespacesAndNewlines)
        if f.isEmpty || t.isEmpty {
            e["channel"] = "Choose the channels for this allocation."
        } else if f.caseInsensitiveCompare(t) == .orderedSame {
            e["channelMoves"] = "A channel transfer must net to zero."
        }
        if (MarketingMoney.decimal(amount) ?? 0) <= 0 { e["amount"] = "Transfer amount must be more than 0." }
        return e
    }

    /// Plain-text duplicate the device shares / prints — same number, same GST split.
    static func reprintText(_ doc: OperatingDocumentPayload, reason: String) -> String {
        var out: [String] = []
        out.append("TAX INVOICE · DUPLICATE COPY")
        out.append("No. \(doc.documentNumber) · \(doc.issuedAt.prefix(10))")
        if let s = doc.seller?.name { out.append("From: \(s)\(doc.seller?.gstin.map { " · GSTIN \($0)" } ?? "")") }
        if let b = doc.buyer?.name { out.append("To: \(b)\(doc.buyer?.gstin.map { " · GSTIN \($0)" } ?? "")") }
        for l in doc.lines ?? [] {
            let gst = l.gstRate.map { " · GST \($0)%" } ?? ""
            out.append("• \(l.itemName ?? l.masterName ?? "Service") ×\(l.quantity ?? "1") · \(MarketingMoney.formatInr(l.unitPrice))\(gst)")
        }
        if let t = doc.tax {
            if let igst = t.igst, !igst.isEmpty, igst != "0" { out.append("IGST \(MarketingMoney.formatInr(igst))") }
            if let cgst = t.cgst, !cgst.isEmpty, cgst != "0" {
                out.append("CGST \(MarketingMoney.formatInr(cgst)) · SGST \(MarketingMoney.formatInr(t.sgst))")
            }
        }
        out.append("Total \(MarketingMoney.formatInr(doc.grandTotal))")
        out.append("Reprint reason: \(reason)")
        out.append(MarketingClientQuickAddCopy.reprintSticky)
        return out.joined(separator: "\n")
    }
}

/// Shared save plumbing for Hold / Transfer (same draft-scoped key rules as QA-01…10).
private struct MkUtilitySave {
    let momentId: String
    let code: String
    let onSaved: () -> Void
    let onSaveStarted: () -> Void
    let onSaveFailed: (String) -> Void

    var scope: String { ClientMarketingSaveFlow.scope(mode: code, momentId: momentId) }
    func key() -> String { ClientMarketingSaveFlow.shared.keyFor(scope) }

    @MainActor
    func run(_ draft: MarketingEventDraft, setSaving: @escaping (Bool) -> Void, setErrors: @escaping ([String: String], String?) -> Void) {
        setSaving(true)
        onSaveStarted()
        let flow = ClientMarketingSaveFlow.shared
        let scope = self.scope
        let momentId = self.momentId
        let saved = onSaved
        let failed = onSaveFailed
        Task { @MainActor in
            do {
                try await recordMarketingClientDraft(momentId: momentId, draft: draft)
                flow.onSaved(scope)
                setSaving(false)
                saved()
            } catch {
                let f = MarketingCaptureValidation.failure(
                    error, serverFieldErrors: OperatingFieldErrorsRegistry.take(key: draft.idempotencyKey)
                )
                setSaving(false)
                setErrors(f.fieldErrors, f.fieldErrors.isEmpty ? f.message : nil)
                failed(f.message ?? "Couldn't save. Try again.")
            }
        }
    }
}

/// Routes a utility code to its sheet body.
struct MarketingUtilitySheet: View {
    let code: String
    /// `.own` = MKT-OWN-QA-HOLD `5:41750` / MKT-OWN-QA-TRANSFER `5:41933` (no Reprint on Own).
    var variant: MarketingVariant = .client
    let momentId: String
    let projection: OperatingProjectionPayload?
    var onSaved: () -> Void = {}
    var onDirtyChange: (Bool) -> Void = { _ in }
    var onSaveStarted: () -> Void = {}
    var onSaveFailed: (String) -> Void = { _ in }
    var onValidationFailed: () -> Void = {}
    var onClose: () -> Void = {}

    var body: some View {
        let _ = MkUi.activate(variant)
        switch code.uppercased() {
        case MarketingClientUtilities.hold:
            MarketingHoldSheet(
                variant: variant,
                momentId: momentId, projection: projection,
                save: MkUtilitySave(momentId: momentId, code: code, onSaved: onSaved, onSaveStarted: onSaveStarted, onSaveFailed: onSaveFailed),
                onDirtyChange: onDirtyChange, onValidationFailed: onValidationFailed
            )
        case MarketingClientUtilities.transfer:
            MarketingTransferSheet(
                variant: variant,
                momentId: momentId, projection: projection,
                save: MkUtilitySave(momentId: momentId, code: code, onSaved: onSaved, onSaveStarted: onSaveStarted, onSaveFailed: onSaveFailed),
                onDirtyChange: onDirtyChange, onValidationFailed: onValidationFailed
            )
        default:
            if variant.isOwn {
                // v5.1 AT-11: Reprint is client-only — never on Own.
                MkInfoCard(title: "Not on Own campaigns", message: MarketingVariantRules.ownClientOnlyMessage, tone: MkUi.warning)
                    .padding(18)
            } else {
                MarketingReprintSheet(momentId: momentId, projection: projection, onClose: onClose)
            }
        }
    }
}

private struct MarketingHoldSheet: View {
    var variant: MarketingVariant = .client
    let momentId: String
    let projection: OperatingProjectionPayload?
    let save: MkUtilitySave
    let onDirtyChange: (Bool) -> Void
    let onValidationFailed: () -> Void

    @State private var reason = ""
    @State private var heldBy = ""
    @State private var notify = ""
    @State private var linkedId: String? = nil
    @State private var linkedLabel = ""
    @State private var errors: [String: String] = [:]
    @State private var serverMessage: String? = nil
    @State private var saving = false
    @State private var picker: String? = nil

    private var activity: [OperatingActivityPayload] { projection?.activity ?? [] }
    private var held: Bool { MarketingClientUtilities.isHeld(activity) }
    private var slip: String { MarketingClientUtilities.holdSlip(activity) }
    private var openItems: [OperatingLovOption] { buildMarketingClientLovOptions(kind: OperatingLovKind.openActivities, projection: projection) }
    private var own: Bool { variant.isOwn }
    private var notifyOptions: [String] { own ? MarketingOwnQuickAddCopy.holdNotify : ["Account lead", "Client", "Team"] }
    private var notifyValue: String { notify.isEmpty ? notifyOptions[0] : notify }

    var body: some View {
        VStack(spacing: 0) {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    MkSheetHeader(
                        title: own ? MarketingOwnQuickAddCopy.title("HOLD") : MarketingClientQuickAddCopy.title("HOLD"),
                        subtitle: own ? MarketingOwnQuickAddCopy.holdSubtitle : MarketingClientQuickAddCopy.holdSubtitle,
                        figmaNode: own ? MarketingOwnQuickAddCopy.holdFigma : MarketingClientUtilities.holdFigma
                    )
                    if let msg = errors["holdStatus"] ?? serverMessage {
                        MkInfoCard(title: "Can't save yet", message: msg, tone: MkUi.danger)
                    }
                    MkInfoCard(
                        title: "Hold slip · \(held ? "resume" : slip)",
                        message: "\(projection?.title ?? "Campaign") · \(own ? MarketingOwnQuickAddCopy.ownPrefix : (projection?.partyName ?? "Client")) · \(openItems.count) open item\(openItems.count == 1 ? "" : "s")"
                    )
                    if !openItems.isEmpty {
                        MkSectionLabel(text: "Campaign items · \(openItems.count) line\(openItems.count == 1 ? "" : "s")")
                        ForEach(openItems) { item in
                            HStack {
                                Text(item.name).font(.system(size: 13)).foregroundStyle(MkUi.theme.ink)
                                Spacer()
                                Text(held ? "Held" : "Will hold").font(.system(size: 11)).foregroundStyle(MkUi.warning)
                            }
                        }
                    }
                    Text("Notify").font(.system(size: 12, weight: .medium)).foregroundStyle(MkUi.theme.body)
                    MkChips(options: notifyOptions, selected: notifyValue) { notify = $0 }
                    MkSelectRow(label: "Held by", value: heldBy, placeholder: "Pick a team member") { picker = OperatingLovKind.teamMember }
                    MkSelectRow(label: "Linked activity", value: linkedLabel, placeholder: "Optional") { picker = OperatingLovKind.openActivities }
                    if !held {
                        MkChips(options: MarketingClientQuickAddCopy.holdReasons, selected: reason) { reason = $0 }
                    }
                    MkTextField(
                        label: held ? "Resume note" : "Reason",
                        text: $reason,
                        placeholder: own ? MarketingOwnQuickAddCopy.holdReasonHint : "Client paused approvals",
                        error: errors["reason"],
                        multiline: true
                    )
                    Text(own ? MarketingOwnQuickAddCopy.holdSticky : MarketingClientQuickAddCopy.holdSticky)
                        .font(.system(size: 11)).foregroundStyle(MkUi.theme.body)
                    if own {
                        Text(MarketingOwnQuickAddCopy.why("HOLD")).font(.system(size: 11)).foregroundStyle(MkUi.theme.body)
                    }
                }
                .padding(.horizontal, 18)
                .padding(.vertical, 14)
            }
            MkPrimaryButton(
                title: held ? MarketingClientQuickAddCopy.resumeCta(nil) : MarketingClientQuickAddCopy.holdCta(slip),
                busy: saving
            ) { submit() }
            .padding(.horizontal, 18)
            .padding(.vertical, 12)
        }
        .background(MkUi.theme.surface.ignoresSafeArea())
        .onChange(of: reason) { _, _ in dirtyChanged() }
        .onChange(of: heldBy) { _, _ in dirtyChanged() }
        .onChange(of: linkedId) { _, _ in dirtyChanged() }
        .sheet(item: Binding(get: { picker.map(CaptureSheetCode.init(code:)) }, set: { picker = $0?.code })) { item in
            SearchableOperatingLovSheet(
                kind: item.code,
                title: OperatingLovKind.title(for: item.code),
                options: buildMarketingClientLovOptions(kind: item.code, projection: projection),
                canAdd: false,
                accent: MkUi.theme.accent,
                onSelect: { o in
                    if item.code == OperatingLovKind.teamMember { heldBy = o.name } else { linkedId = o.id; linkedLabel = o.name }
                    picker = nil
                },
                onAdd: nil,
                onDismiss: { picker = nil }
            )
        }
    }

    private func dirtyChanged() {
        errors = [:]
        serverMessage = nil
        onDirtyChange(!reason.isEmpty || !heldBy.isEmpty || linkedId != nil)
    }

    private func submit() {
        let e = MarketingClientUtilities.validateHold(reason: reason, resume: held)
        if !e.isEmpty {
            errors = e
            onValidationFailed()
            return
        }
        let note = [reason.nilIfBlankMkt, "Notify \(notifyValue)"].compactMap { $0 }.joined(separator: " · ")
        let draft = MarketingClientDrafts.hold(
            resume: held, reason: note, heldBy: heldBy, linkedActivityId: linkedId,
            slip: held ? nil : slip, idempotencyKey: save.key()
        )
        save.run(draft, setSaving: { saving = $0 }, setErrors: { fields, msg in errors = fields; serverMessage = msg })
    }
}

private struct MarketingTransferSheet: View {
    var variant: MarketingVariant = .client
    let momentId: String
    let projection: OperatingProjectionPayload?
    let save: MkUtilitySave
    let onDirtyChange: (Bool) -> Void
    let onValidationFailed: () -> Void

    @State private var from = ""
    @State private var to = ""
    @State private var amount = ""
    @State private var note = ""
    @State private var errors: [String: String] = [:]
    @State private var serverMessage: String? = nil
    @State private var saving = false
    @State private var picking: String? = nil

    private var slip: String { MarketingClientUtilities.transferSlip(projection?.activity ?? []) }
    private var channels: [OperatingLovOption] { buildMarketingClientLovOptions(kind: OperatingLovKind.channel, projection: projection) }

    var body: some View {
        VStack(spacing: 0) {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    MkSheetHeader(
                        title: variant.isOwn ? MarketingOwnQuickAddCopy.title("TRANSFER") : MarketingClientQuickAddCopy.title("TRANSFER"),
                        subtitle: variant.isOwn ? MarketingOwnQuickAddCopy.transferSubtitle : MarketingClientQuickAddCopy.transferSubtitle,
                        figmaNode: variant.isOwn ? MarketingOwnQuickAddCopy.transferFigma : MarketingClientUtilities.transferFigma
                    )
                    if let serverMessage { MkInfoCard(title: "Can't save yet", message: serverMessage, tone: MkUi.danger) }
                    if channels.count < 2 {
                        MkInfoCard(title: MarketingClientQuickAddCopy.nothingToAllocate, message: "Add at least two channels to this campaign to move budget between them.")
                    }
                    MkInfoCard(title: "Transfer slip · \(slip)", message: "Spend impact · \(MarketingClientQuickAddCopy.transferSpendImpact)")
                    MkSelectRow(label: "From channel", value: from, placeholder: "Pick a channel", error: errors["channel"]) { picking = "FROM" }
                    MkSelectRow(label: "To channel", value: to, placeholder: "Pick a channel", error: errors["channelMoves"]) { picking = "TO" }
                    MkTextField(label: "Amount (₹)", text: $amount, placeholder: "0", error: errors["amount"], keyboard: .decimalPad)
                    if !from.isEmpty, !to.isEmpty, let a = MarketingMoney.decimal(amount), a > 0 {
                        Text("\(from) −\(MarketingMoney.formatInr(a)) · \(to) +\(MarketingMoney.formatInr(a)) · net ₹0")
                            .font(.system(size: 12)).foregroundStyle(MkUi.theme.accentSoft)
                    }
                    MkTextField(label: "Note", text: $note, placeholder: "Optional", multiline: true)
                    Text(variant.isOwn ? MarketingOwnQuickAddCopy.transferSticky : MarketingClientQuickAddCopy.transferSticky)
                        .font(.system(size: 11)).foregroundStyle(MkUi.theme.body)
                }
                .padding(.horizontal, 18)
                .padding(.vertical, 14)
            }
            MkPrimaryButton(
                title: MarketingClientQuickAddCopy.transferCta(MarketingMoney.decimal(amount).map { MarketingMoney.formatInr($0) }),
                busy: saving
            ) { submit() }
            .padding(.horizontal, 18)
            .padding(.vertical, 12)
        }
        .background(MkUi.theme.surface.ignoresSafeArea())
        .onChange(of: from) { _, _ in dirtyChanged() }
        .onChange(of: to) { _, _ in dirtyChanged() }
        .onChange(of: amount) { _, _ in dirtyChanged() }
        .onChange(of: note) { _, _ in dirtyChanged() }
        .sheet(item: Binding(get: { picking.map(CaptureSheetCode.init(code:)) }, set: { picking = $0?.code })) { item in
            SearchableOperatingLovSheet(
                kind: OperatingLovKind.channel,
                title: item.code == "FROM" ? "From channel" : "To channel",
                options: channels,
                canAdd: false,
                accent: MkUi.theme.accent,
                onSelect: { o in
                    if item.code == "FROM" { from = o.name } else { to = o.name }
                    picking = nil
                },
                onAdd: nil,
                onDismiss: { picking = nil }
            )
        }
    }

    private func dirtyChanged() {
        errors = [:]
        serverMessage = nil
        onDirtyChange(!from.isEmpty || !to.isEmpty || !amount.isEmpty || !note.isEmpty)
    }

    private func submit() {
        let e = MarketingClientUtilities.validateTransfer(from: from, to: to, amount: amount)
        if !e.isEmpty {
            errors = e
            onValidationFailed()
            return
        }
        let draft = MarketingClientDrafts.transfer(from: from, to: to, amount: amount, note: note, slip: slip, idempotencyKey: save.key())
        save.run(draft, setSaving: { saving = $0 }, setErrors: { fields, msg in errors = fields; serverMessage = msg })
    }
}

/// Read-only reprint of a posted client invoice — same number, never a new sale / AR.
private struct MarketingReprintSheet: View {
    let momentId: String
    let projection: OperatingProjectionPayload?
    let onClose: () -> Void

    @State private var invoiceId: String? = nil
    @State private var invoiceLabel = ""
    @State private var reason = MarketingClientQuickAddCopy.reprintReasons[0]
    @State private var doc: OperatingDocumentPayload? = nil
    @State private var loading = false
    @State private var errorText: String? = nil
    @State private var picking = false

    private var invoices: [OperatingLovOption] {
        buildMarketingClientLovOptions(kind: OperatingLovKind.postedInvoice, projection: projection)
    }

    var body: some View {
        VStack(spacing: 0) {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    MkSheetHeader(
                        title: MarketingClientQuickAddCopy.title("REPRINT"),
                        subtitle: MarketingClientQuickAddCopy.reprintSubtitle,
                        figmaNode: MarketingClientUtilities.reprintFigma
                    )
                    if invoices.isEmpty {
                        MkInfoCard(title: "No posted invoices", message: "Record a client invoice first — reprints reuse its number.")
                    }
                    MkSelectRow(label: "Posted invoice", value: invoiceLabel, placeholder: "Pick an invoice") { picking = true }
                    MkChips(options: MarketingClientQuickAddCopy.reprintReasons, selected: reason) { reason = $0 }
                    if loading { ProgressView().tint(MkUi.theme.accent) }
                    if let errorText { MkInfoCard(title: "Couldn't load invoice", message: errorText, tone: MkUi.danger) }
                    if let doc {
                        Text(MarketingClientUtilities.reprintText(doc, reason: reason))
                            .font(.system(size: 12, design: .monospaced))
                            .foregroundStyle(MkUi.theme.ink)
                            .padding(12)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(MkUi.fieldBg)
                            .clipShape(RoundedRectangle(cornerRadius: 12))
                            .textSelection(.enabled)
                    }
                    Text(MarketingClientQuickAddCopy.reprintSticky).font(.system(size: 11)).foregroundStyle(MkUi.theme.body)
                }
                .padding(.horizontal, 18)
                .padding(.vertical, 14)
            }
            Group {
                if let doc {
                    ShareLink(item: MarketingClientUtilities.reprintText(doc, reason: reason)) {
                        Text("Share / print duplicate")
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundStyle(.white)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 14)
                            .background(MkUi.theme.accent)
                            .clipShape(RoundedRectangle(cornerRadius: 14))
                    }
                } else {
                    MkPrimaryButton(title: "Preview duplicate", busy: loading, enabled: invoiceId != nil) {
                        Task { await load() }
                    }
                }
            }
            .padding(.horizontal, 18)
            .padding(.vertical, 12)
        }
        .background(MkUi.theme.surface.ignoresSafeArea())
        .sheet(isPresented: $picking) {
            SearchableOperatingLovSheet(
                kind: OperatingLovKind.postedInvoice,
                title: OperatingLovKind.title(for: OperatingLovKind.postedInvoice),
                options: invoices,
                canAdd: false,
                accent: MkUi.theme.accent,
                onSelect: { o in
                    invoiceId = o.id
                    invoiceLabel = o.name
                    doc = nil
                    picking = false
                    Task { await load() }
                },
                onAdd: nil,
                onDismiss: { picking = false }
            )
        }
    }

    @MainActor
    private func load() async {
        guard let invoiceId else { return }
        loading = true
        errorText = nil
        do {
            doc = try await APIClient.shared.getOperatingDocument(momentId: momentId, eventId: invoiceId, kind: "INVOICE")
        } catch {
            errorText = (error as? LocalizedError)?.errorDescription ?? "Try again."
        }
        loading = false
    }
}
