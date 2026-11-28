import Combine
import SwiftUI

/// DST-QA-STATE · Quick Add overlays + Saved toast (APK `OperatingQaStates.kt`).
///
/// Figma `rknfN9EikSCdqmqXogR29o`: Saved toast `34:16855`; overlay cards `81:16461` (Validation),
/// `71:17930` (Saving), `71:17922` (Permission), `71:17913` (Discard), Loading `57:16075`.
/// Wired for Trading, Distribution, Marketing, Manufacturing, Retail, and Restaurant.
enum OperatingQaState: String, Equatable {
    case validation
    case saving
    case permission
    case discard
    case loading
}

struct OperatingQaCopy: Equatable {
    let title: String
    let body: String
    /// Left, neutral button.
    let secondary: String
    /// Right, red button — always the "leave" action (Back to hub / Discard).
    let primary: String
}

enum OperatingQaStates {
    static let distributionAccent = Color(red: 0xEA / 255, green: 0x58 / 255, blue: 0x0C / 255)

    static func copy(_ state: OperatingQaState) -> OperatingQaCopy {
        switch state {
        case .validation:
            return OperatingQaCopy(
                title: "Can't save yet",
                body: "Add the required fields, then try again.",
                secondary: "Close",
                primary: "Back to hub"
            )
        case .saving:
            return OperatingQaCopy(
                title: "Saving…",
                body: "Posting this Quick Add with an idempotency key. Keep this sheet open. "
                    + "If the network drops, retry will not duplicate the fact.",
                secondary: "Wait",
                primary: "Back to hub"
            )
        case .permission:
            return OperatingQaCopy(
                title: "Permission denied",
                body: "Your role cannot post this Quick Add on this Moment. Ask an owner or admin for a grant. "
                    + "Nothing was saved.",
                secondary: "Close",
                primary: "Back to hub"
            )
        case .discard:
            return OperatingQaCopy(
                title: "Discard this entry?",
                body: "You have unsaved changes on this Quick Add. Discard closes the sheet without saving anything; "
                    + "Keep editing returns to your draft.",
                secondary: "Keep editing",
                primary: "Discard"
            )
        case .loading:
            return OperatingQaCopy(
                title: "Still working…",
                body: "This Quick Add is still reaching the server. Keep this sheet open.",
                secondary: "Wait",
                primary: "Back to hub"
            )
        }
    }

    /// MKT Client (CLIENT_CAMPAIGN) variant — same cards, "in this campaign" wording
    /// (APK `OperatingQaCopy.marketing`). Own Business / Trading / Distribution keep [copy].
    static func marketing(_ state: OperatingQaState) -> OperatingQaCopy {
        switch state {
        case .validation:
            return OperatingQaCopy(
                title: "Can't save yet",
                body: "Fix the fields marked in red, then try again. Nothing was posted in this campaign.",
                secondary: "Close",
                primary: "Back to hub"
            )
        case .saving:
            return OperatingQaCopy(
                title: "Saving…",
                body: "Posting this Quick Add in this campaign with an idempotency key. Keep this sheet open. "
                    + "If the network drops, retry will not duplicate the fact.",
                secondary: "Wait",
                primary: "Back to hub"
            )
        case .permission:
            return OperatingQaCopy(
                title: "Permission denied",
                body: "Your role cannot post this Quick Add in this campaign. Ask the account lead or an admin "
                    + "for a grant. Nothing was saved.",
                secondary: "Close",
                primary: "Back to hub"
            )
        case .discard:
            return OperatingQaCopy(
                title: "Discard this entry?",
                body: "You have unsaved changes on this Quick Add in this campaign. Discard closes the sheet "
                    + "without saving anything; Keep editing returns to your draft.",
                secondary: "Keep editing",
                primary: "Discard"
            )
        case .loading:
            return OperatingQaCopy(
                title: "Still working…",
                body: "This campaign Quick Add is still reaching the server. Keep this sheet open.",
                secondary: "Wait",
                primary: "Back to hub"
            )
        }
    }

    /// MKT Client indigo accent for the Saved toast.
    static let marketingAccent = Color(red: 0x63 / 255, green: 0x66 / 255, blue: 0xF1 / 255)

    static let savedTitle = "Saved · posted once"
    static let savedBody = "Pulse · Moments · Life · Memory updated"
    static let savedAction = "View"
    /// `34:16855`: the hub Saved toast drops in from the top and auto-hides after 4.2 s.
    static let savedToastSeconds: Double = 4.2

    /// 401/403 and role errors land on the Permission card; everything else on Validation.
    static func isForbidden(_ message: String?) -> Bool {
        let m = (message ?? "").lowercased()
        return m.contains("403") || m.contains("forbidden") || m.contains("permission")
            || m.contains("not allowed") || m.contains("unauthorized") || m.contains("your role")
    }

    static func stateForFailure(_ message: String?) -> OperatingQaState {
        isForbidden(message) ? .permission : .validation
    }
}

/// Sheet-level state machine shared by the Distribution and Trading Quick Add hosts.
/// Mutated from SwiftUI callbacks on the main thread.
final class OperatingQaController: ObservableObject {
    @Published var overlay: OperatingQaState? = nil
    @Published var dirty = false
    /// Inline Validation messages (`serviceCharge`, `kotId`, …) shown on the overlay card.
    @Published var fieldErrors: [String: String] = [:]
    /// True after "Back to hub" while Saving: the save keeps running and the toast lands on the hub.
    @Published private(set) var backgrounded = false
    private var pendingDiscard: (() -> Void)? = nil

    func requestDismiss(_ dismiss: @escaping () -> Void) {
        if overlay == .saving || overlay == .loading { return }
        if dirty {
            pendingDiscard = dismiss
            overlay = .discard
        } else {
            dismiss()
        }
    }

    func reset() {
        overlay = nil
        dirty = false
        fieldErrors = [:]
        backgrounded = false
        pendingDiscard = nil
    }

    func beginSaving() {
        overlay = .saving
    }

    func beginLoading() {
        overlay = .loading
    }

    func finishLoading() {
        if overlay == .loading { overlay = nil }
    }

    /// Save finished OK. Returns true when the sheet was already closed (backgrounded).
    @discardableResult
    func finishSaved() -> Bool {
        let wasBackgrounded = backgrounded
        reset()
        return wasBackgrounded
    }

    /// Save failed. Shows Validation / Permission unless the user already went back to the hub.
    /// Returns true when backgrounded (caller should surface the error on the hub instead).
    @discardableResult
    func finishFailed(_ message: String?) -> Bool {
        if backgrounded {
            reset()
            return true
        }
        overlay = OperatingQaStates.stateForFailure(message)
        return false
    }

    /// Client-side validation blocked the POST.
    func showValidation(_ errors: [String: String] = [:]) {
        if !errors.isEmpty { fieldErrors = errors }
        overlay = .validation
    }

    /// Secondary (left) button — Close / Wait / Keep editing.
    func onSecondary() {
        if overlay == .saving || overlay == .loading { return } // Wait
        if overlay == .discard { pendingDiscard = nil }
        overlay = nil
    }

    /// Primary (right, red) button — Back to hub / Discard.
    func onPrimary(closeSheet: () -> Void) {
        switch overlay {
        case .discard:
            let discard = pendingDiscard
            reset()
            if let discard { discard() } else { closeSheet() }
        case .saving, .loading:
            backgrounded = true
            overlay = nil
            dirty = false
            closeSheet()
        case .validation, .permission:
            reset()
            closeSheet()
        case .none:
            break
        }
    }
}

private enum QaPalette {
    static let card = Color(hex: 0x151D2E)
    static let body = Color(hex: 0x8B97AD)
    static let secondary = Color(hex: 0x1E293B)
    static let secondaryInk = Color(hex: 0xF1F5F9)
    static let primary = Color(hex: 0xEF4444)
}

/// Center card over a dimmed sheet (`81:16461`, `71:17930`, `71:17922`, `71:17913`).
struct OperatingQaOverlay: View {
    let state: OperatingQaState
    var onSecondary: () -> Void
    var onPrimary: () -> Void
    /// Copy variant (default shared copy; MKT Client passes `OperatingQaStates.marketing`).
    var copyFor: (OperatingQaState) -> OperatingQaCopy = OperatingQaStates.copy
    var fieldErrors: [String: String] = [:]
    /// Optional retry callback for network failures. When provided, the primary button becomes
    /// "Try again" (re-submits same idempotency key) and the secondary becomes "Back to hub".
    var onRetry: (() -> Void)? = nil

    var body: some View {
        let copy = copyFor(state)
        ZStack {
            Color.black.opacity(0.6)
                .ignoresSafeArea()
                .contentShape(Rectangle())
                .onTapGesture {}
            VStack(alignment: .leading, spacing: 12) {
                Text(copy.title)
                    .font(.system(size: 19, weight: .bold))
                    .foregroundStyle(Color.white)
                Text(copy.body)
                    .font(.system(size: 13))
                    .lineSpacing(6)
                    .foregroundStyle(QaPalette.body)
                    .fixedSize(horizontal: false, vertical: true)
                if state == .validation && !fieldErrors.isEmpty {
                    ForEach(Array(fieldErrors.keys.sorted()), id: \.self) { key in
                        if let message = fieldErrors[key] {
                            Text("\(key): \(message)")
                                .font(.system(size: 12))
                                .foregroundStyle(Color(hex: "#FECACA"))
                        }
                    }
                }
                HStack(spacing: 10) {
                    if let onRetry {
                        button(copy.primary, primary: false, action: onPrimary)
                        button("Try again", primary: true, action: { onRetry(); onSecondary() })
                    } else {
                        button(copy.secondary, primary: false, action: onSecondary)
                        button(copy.primary, primary: true, action: onPrimary)
                    }
                }
                .padding(.top, 4)
            }
            .padding(.horizontal, 20)
            .padding(.top, 22)
            .padding(.bottom, 20)
            .frame(maxWidth: 362, alignment: .leading)
            .background(QaPalette.card)
            .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 24, style: .continuous)
                    .stroke(Color.white.opacity(0.10), lineWidth: 1)
            )
            .padding(.horizontal, 20)
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("operating-qa-overlay-\(state.rawValue)")
    }

    private func button(_ label: String, primary: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(label)
                .font(.system(size: 15, weight: .bold))
                .foregroundStyle(primary ? Color.white : QaPalette.secondaryInk)
                .frame(maxWidth: .infinity)
                .frame(height: 48)
                .background(primary ? QaPalette.primary : QaPalette.secondary)
                .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 16, style: .continuous)
                        .stroke(primary ? Color.clear : Color.white.opacity(0.12), lineWidth: 1)
                )
        }
        .buttonStyle(.plain)
    }
}

/// `34:16855` — hub Saved toast. "View" opens Pulse.
struct OperatingHubSavedToast: View {
    var accent: Color = OperatingQaStates.distributionAccent
    var title: String = OperatingQaStates.savedTitle
    var message: String = OperatingQaStates.savedBody
    var actionLabel: String = OperatingQaStates.savedAction
    var onAction: () -> Void

    var body: some View {
        HStack(spacing: 12) {
            ZStack {
                Circle().fill(accent.opacity(0.2))
                Text("✓")
                    .font(.system(size: 18, weight: .bold))
                    .foregroundStyle(accent)
            }
            .frame(width: 40, height: 40)
            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .font(.system(size: 15, weight: .bold))
                    .foregroundStyle(Color.white)
                Text(message)
                    .font(.system(size: 12, weight: .medium))
                    .foregroundStyle(Color(hex: 0xC7D1E0))
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            Button(actionLabel, action: onAction)
                .font(.system(size: 13, weight: .bold))
                .foregroundStyle(accent)
                .padding(.vertical, 6)
                .padding(.horizontal, 2)
        }
        .padding(.leading, 14)
        .padding(.trailing, 16)
        .padding(.vertical, 14)
        .background(Color(hex: 0x0A0D14, alpha: 0xF7 / 255.0))
        .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 18, style: .continuous)
                .stroke(accent.opacity(0.45), lineWidth: 1)
        )
        .shadow(color: Color.black.opacity(0.5), radius: 14, y: 6)
        .accessibilityIdentifier("operating-hub-saved-toast")
    }
}
