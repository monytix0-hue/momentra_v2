import SwiftUI

/// Identifiable Quick Add code for `.sheet(item:)` presentation.
struct CaptureSheetCode: Identifiable, Hashable {
    let code: String
    var id: String { code }
}

/// Bottom-sheet host for Trading / Distribution Quick Add capture (APK `OperatingCaptureSheet` parity).
/// Uses mode-shaped [TradingCaptureForm] for trading family; falls back to typed form otherwise.
struct TradingCaptureSheetHost: View {
    let momentId: String
    let projection: OperatingProjectionPayload?
    let initialCode: String
    var accent: Color = Color(red: 0.06, green: 0.73, blue: 0.51)
    var revisesEventId: String? = nil
    var seedActivity: OperatingActivityPayload? = nil
    var onDismiss: () -> Void = {}
    var onSaved: () -> Void = {}
    /// DST-QA: a save that finished after "Back to hub" failed — the hub shows the message.
    var onBackgroundFailure: (String) -> Void = { _ in }

    /// DST-QA-STATE overlays (Validation / Saving / Permission / Discard) — Trading + Distribution only.
    @StateObject private var qa = OperatingQaController()

    private var isTradingFamily: Bool {
        let code = (projection?.subtype ?? "").uppercased()
        return code == "TRADING_WHOLESALE" || code == "DISTRIBUTION_DEALERSHIP"
    }

    /// Distribution uses a navy sheet background (#13203A) vs Trading's near-black (#0A0D17).
    private var isDistribution: Bool {
        (projection?.subtype ?? "").uppercased() == "DISTRIBUTION_DEALERSHIP"
    }

    private var sheetBackground: Color {
        if isDistribution { return Color(red: 0.075, green: 0.125, blue: 0.227) } // #13203A
        return Color(red: 0.04, green: 0.05, blue: 0.09) // #0A0D17
    }

    /// MKT Client (CLIENT_CAMPAIGN) — QA-01…10 + Hold / Transfer / Reprint with the QA overlays.
    private var isClientMarketing: Bool {
        (projection?.subtype ?? "").uppercased() == "CLIENT_CAMPAIGN"
    }

    /// MKT Own Business (OWN_BUSINESS_CAMPAIGN) — MKT-OWN-QA-01…10 + Hold / Transfer (no Reprint).
    private var isOwnMarketing: Bool {
        (projection?.subtype ?? "").uppercased() == MarketingVariant.ownSubtype
    }

    private var isMarketing: Bool { isClientMarketing || isOwnMarketing }
    private var marketingVariant: MarketingVariant { isOwnMarketing ? .own : .client }

    private var isManufacturing: Bool {
        let code = (projection?.subtype ?? "").uppercased()
        return code == "STANDARD_PRODUCTION" || code == "MADE_TO_ORDER"
    }

    private var isRetailStore: Bool {
        (projection?.subtype ?? "").uppercased() == "RETAIL_STORE"
    }

    private var isRestaurantFood: Bool {
        (projection?.subtype ?? "").uppercased() == "RESTAURANT_FOOD"
    }

    private var isConsumerService: Bool {
        (projection?.subtype ?? "").uppercased() == "CONSUMER_SERVICE"
    }

    /// Trading / Distribution / MKT Client / MKT Own / Manufacturing / Retail / Restaurant / Consumer Services run the shared QA-STATE overlays.
    private var usesQaStates: Bool { isTradingFamily || isMarketing || isManufacturing || isRetailStore || isRestaurantFood || isConsumerService }

    private var marketingScope: String {
        let mode = MarketingClientModes.forCode(initialCode) ?? initialCode.uppercased()
        return ClientMarketingSaveFlow.scope(mode: mode, momentId: momentId)
    }

    /// Discard rotates the MKT draft key; other verticals just close.
    private func discardAndClose() {
        if isMarketing { ClientMarketingSaveFlow.shared.discard(marketingScope) }
        onDismiss()
    }

    var body: some View {
        // Strong reference for the save callbacks: the form's Task outlives the sheet after "Back to hub".
        let qaRef = qa
        NavigationStack {
            Group {
                if isMarketing {
                    marketingBody(qaRef)
                } else if isConsumerService {
                    ConsumerCaptureForm(
                        momentId: momentId,
                        projection: projection,
                        initialCode: initialCode,
                        accent: accent,
                        revisesEventId: revisesEventId,
                        seedActivity: seedActivity,
                        onSaved: {
                            let backgrounded = qaRef.finishSaved()
                            onSaved()
                            if !backgrounded { onDismiss() }
                        },
                        onDirtyChange: { qaRef.dirty = $0 },
                        onSaveStarted: { qaRef.beginSaving() },
                        onSaveFailed: { message in
                            if qaRef.finishFailed(message) { onBackgroundFailure(message) }
                        },
                        onValidationFailed: { qaRef.showValidation() },
                        onFieldErrors: { qaRef.fieldErrors = $0 },
                        onLoadingStarted: { qaRef.beginLoading() },
                        onLoadingFinished: { qaRef.finishLoading() },
                        onClose: { onDismiss() }
                    )
                } else if isRestaurantFood {
                    RestaurantCaptureForm(
                        momentId: momentId,
                        projection: projection,
                        initialCode: initialCode,
                        accent: accent,
                        revisesEventId: revisesEventId,
                        seedActivity: seedActivity,
                        onSaved: {
                            let backgrounded = qaRef.finishSaved()
                            onSaved()
                            if !backgrounded { onDismiss() }
                        },
                        onDirtyChange: { qaRef.dirty = $0 },
                        onSaveStarted: { qaRef.beginSaving() },
                        onSaveFailed: { message in
                            if qaRef.finishFailed(message) { onBackgroundFailure(message) }
                        },
                        onValidationFailed: { qaRef.showValidation() },
                        onFieldErrors: { qaRef.fieldErrors = $0 },
                        onLoadingStarted: { qaRef.beginLoading() },
                        onLoadingFinished: { qaRef.finishLoading() },
                        onClose: { onDismiss() }
                    )
                } else if isRetailStore {
                    RetailCaptureForm(
                        momentId: momentId,
                        projection: projection,
                        initialCode: initialCode,
                        accent: accent,
                        revisesEventId: revisesEventId,
                        seedActivity: seedActivity,
                        onSaved: {
                            let backgrounded = qaRef.finishSaved()
                            onSaved()
                            if !backgrounded { onDismiss() }
                        },
                        onDirtyChange: { qaRef.dirty = $0 },
                        onSaveStarted: { qaRef.beginSaving() },
                        onSaveFailed: { message in
                            if qaRef.finishFailed(message) { onBackgroundFailure(message) }
                        },
                        onValidationFailed: { qaRef.showValidation() },
                        onClose: { onDismiss() }
                    )
                } else if isManufacturing {
                    ManufacturingCaptureForm(
                        momentId: momentId,
                        projection: projection,
                        initialCode: initialCode,
                        accent: accent,
                        revisesEventId: revisesEventId,
                        seedActivity: seedActivity,
                        onSaved: {
                            let backgrounded = qaRef.finishSaved()
                            onSaved()
                            if !backgrounded { onDismiss() }
                        },
                        onDirtyChange: { qaRef.dirty = $0 },
                        onSaveStarted: { qaRef.beginSaving() },
                        onSaveFailed: { message in
                            if qaRef.finishFailed(message) { onBackgroundFailure(message) }
                        },
                        onValidationFailed: { qaRef.showValidation() },
                        onClose: { onDismiss() }
                    )
                } else if isTradingFamily {
                    TradingCaptureForm(
                        momentId: momentId,
                        projection: projection,
                        initialCode: initialCode,
                        accent: accent,
                        revisesEventId: revisesEventId,
                        seedActivity: seedActivity,
                        onSaved: {
                            // The Task keeps running after "Back to hub", so this also lands when backgrounded.
                            let backgrounded = qaRef.finishSaved()
                            onSaved()
                            if !backgrounded { onDismiss() }
                        },
                        onDirtyChange: { qaRef.dirty = $0 },
                        onSaveStarted: { qaRef.beginSaving() },
                        onSaveFailed: { message in
                            if qaRef.finishFailed(message) { onBackgroundFailure(message) }
                        },
                        onValidationFailed: { qaRef.showValidation() },
                        onClose: { onDismiss() }
                    )
                } else {
                    TypedOperatingQuickAddForm(
                        momentId: momentId,
                        projection: projection,
                        initialCode: initialCode,
                        accentOverride: accent,
                        pinStickyFooter: true,
                        onSaved: {
                            onSaved()
                            onDismiss()
                        }
                    )
                }
            }
            .background(sheetBackground.ignoresSafeArea())
            .navigationTitle(titleFor(initialCode))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Close") {
                        if usesQaStates { qa.requestDismiss(discardAndClose) } else { onDismiss() }
                    }
                    .foregroundStyle(accent)
                }
            }
        }
        .overlay {
            if usesQaStates, let state = qa.overlay {
                OperatingQaOverlay(
                    state: state,
                    onSecondary: { qa.onSecondary() },
                    onPrimary: { qa.onPrimary(closeSheet: onDismiss) },
                    copyFor: isMarketing ? OperatingQaStates.marketing : OperatingQaStates.copy,
                    fieldErrors: qa.fieldErrors
                )
                .transition(.opacity)
            }
        }
        .animation(.easeOut(duration: 0.15), value: qa.overlay)
        // Swipe-down must not drop a dirty draft or an in-flight save; Close routes through Discard.
        .interactiveDismissDisabled(usesQaStates && (qa.dirty || qa.overlay != nil))
        // Android uses expandFully = true (94% height, no partial). Match by opening at large.
        .presentationDetents([.large])
        .presentationDragIndicator(.visible)
    }

    @ViewBuilder
    private func marketingBody(_ qaRef: OperatingQaController) -> some View {
        let saved: () -> Void = {
            let backgrounded = qaRef.finishSaved()
            onSaved()
            if !backgrounded { onDismiss() }
        }
        let failed: (String) -> Void = { message in
            if qaRef.finishFailed(message) { onBackgroundFailure(message) }
        }
        let variant = marketingVariant
        if MarketingVariantRules.isUtility(variant, initialCode) {
            MarketingUtilitySheet(
                code: initialCode.uppercased(),
                variant: variant,
                momentId: momentId,
                projection: projection,
                onSaved: saved,
                onDirtyChange: { qaRef.dirty = $0 },
                onSaveStarted: { qaRef.beginSaving() },
                onSaveFailed: failed,
                onValidationFailed: { qaRef.showValidation() },
                onClose: { onDismiss() }
            )
        } else {
            MarketingCaptureForm(
                momentId: momentId,
                projection: projection,
                initialCode: initialCode,
                onSaved: saved,
                onDirtyChange: { qaRef.dirty = $0 },
                onSaveStarted: { qaRef.beginSaving() },
                onSaveFailed: failed,
                onValidationFailed: { qaRef.showValidation() },
                onClose: { onDismiss() },
                revisesEventId: revisesEventId,
                seedActivity: seedActivity,
                variant: variant
            )
        }
    }

    private func titleFor(_ code: String) -> String {
        if isConsumerService {
            return ConsumerQuickAddCopy.title(code)
        }
        if isRestaurantFood {
            return RestaurantQuickAddCopy.title(code)
        }
        if isRetailStore {
            return RetailQuickAddCopy.title(code)
        }
        if isManufacturing {
            return ManufacturingQuickAddCopy.title(code, subtype: projection?.subtype)
        }
        if isMarketing {
            let upper = code.uppercased()
            if MarketingVariantRules.isUtility(marketingVariant, upper) {
                return MarketingVariantRules.title(marketingVariant, upper)
            }
            let mode = MarketingClientModes.forCode(code) ?? upper
            return MarketingVariantRules.title(marketingVariant, mode)
        }
        switch code.uppercased() {
        case "SALE": return "Record Sale"
        case "PURCHASE": return "Record Purchase"
        case "COLLECTION": return "Record Collection"
        case "PAYMENT": return "Record Payment"
        case "SPEND": return "Record Expense"
        case "ORDER", "PURCHASE_ORDER", "KOT_SEND": return "Order"
        case "KOT_FIRE", "STATUS": return "Status / Assignment"
        case "SHIPMENT": return "Shipment"
        case "DELIVERY": return "Record Delivery"
        case "STOCK": return "Stock Update"
        case "BUDGET": return "Revise Budget"
        case "TARGET": return "Revise Target"
        case "RETURN": return "Return / Credit Note"
        case "HOLD": return "Hold a record"
        case "TRANSFER": return "Transfer stock"
        case "REPRINT": return "Reprint a document"
        case "APPROVAL", "REIMBURSE": return "Approval / Reimbursement"
        case "UPDATE", "ISSUE": return "Post Update / Issue"
        case "QUOTATION": return "Create Quotation"
        case "CONFIRM": return "Accept / Confirm Order"
        case "OPEN_JOB": return "Open Production Job"
        case "QUOTE_REVISE": return "Quote revise / expire"
        case "JOB_STATUS": return "Job status change"
        case "PRODUCTION": return "Record Production"
        case "SERVICE": return "Finalize Charge"
        case "APPOINTMENT": return "Booking"
        default: return code.replacingOccurrences(of: "_", with: " ").capitalized
        }
    }
}
