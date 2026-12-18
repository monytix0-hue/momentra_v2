import SwiftUI

private struct BusinessMuted: View {
    let text: String
    var body: some View {
        Text(text).font(.jakarta(12, weight: .medium)).foregroundStyle(MomentraTokens.muted)
    }
}

private struct BusinessH2: View {
    let text: String
    var body: some View {
        Text(text).font(.jakarta(18, weight: .bold)).foregroundStyle(MomentraTokens.text)
    }
}

struct BusinessCreateCompanySheet: View {
    var onClose: () -> Void
    var onFailClosed: (String) -> Void
    @State private var name = ""
    @State private var message: String?
    @State private var submitting = false

    var body: some View {
        BusinessSheet(title: "Create company", onClose: onClose) {
            BusinessMuted(text: "BUSINESS · COMPANY")
            BusinessH2(text: "Give your business a home.")
            BusinessMuted(text: "A company holds Moments, records, and team access. Nothing is invented locally.")
            GlobalV11Art(kind: "goal", size: 88).frame(maxWidth: .infinity).frame(height: 88)
            MomentraContextField(label: "Company name", value: $name, placeholder: "e.g. Northwind Trading")
            if let message {
                Text(message)
                    .font(.jakarta(12))
                    .foregroundStyle(MomentraTokens.business)
                    .padding(10)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(MomentraTokens.business.opacity(0.12))
                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
            }
            MomentraPrimaryButton(title: submitting ? "Working…" : "Create company", enabled: !name.trimmingCharacters(in: .whitespaces).isEmpty && !submitting) {
                submitting = true
                let note = "Company create is unavailable. No fictitious company was created."
                message = note
                submitting = false
                onFailClosed(note)
            }
            MomentraSecondaryButton(title: "Cancel", action: onClose)
        }
    }
}

struct BusinessCreateMomentSheet: View {
    var onClose: () -> Void
    var onFailClosed: (String) -> Void
    @State private var step = 0
    @State private var kind: BusinessMomentKind?
    @State private var name = ""
    @State private var message: String?
    @State private var submitting = false

    var body: some View {
        BusinessSheet(title: step == 0 ? "Create Moment" : "Name your Moment", onClose: onClose) {
            if step == 0 {
                BusinessMuted(text: "BUSINESS · CREATE")
                BusinessH2(text: "What are you building?")
                BusinessMuted(text: "Pick a Moment kind. Industry setup ships later — this only captures your choice.")
                LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 9) {
                    ForEach(BusinessEmptyCatalog.kinds) { card in
                        Button {
                            kind = card
                            step = 1
                            message = nil
                        } label: {
                            VStack(alignment: .leading, spacing: 6) {
                                GlobalV11Art(kind: BusinessEmptyCatalog.artKind(card.icon), size: 56)
                                    .frame(maxWidth: .infinity, alignment: .trailing)
                                Text(card.shortName)
                                    .font(.jakarta(14, weight: .bold))
                                    .foregroundStyle(Color(hex: 0xF1F4FC))
                                BusinessMuted(text: card.title)
                            }
                            .padding(12)
                            .background(Color(hex: 0x17283B))
                            .overlay(
                                RoundedRectangle(cornerRadius: 15, style: .continuous)
                                    .stroke(card.accent.opacity(0.35), lineWidth: 1)
                            )
                            .clipShape(RoundedRectangle(cornerRadius: 15, style: .continuous))
                        }
                        .buttonStyle(.plain)
                    }
                }
            } else {
                BusinessMuted(text: "BUSINESS · \(kind?.shortName.uppercased() ?? "")")
                BusinessH2(text: kind?.headline ?? "Name your Moment")
                BusinessMuted(text: kind?.name ?? "")
                MomentraContextField(label: "Moment name", value: $name, placeholder: "e.g. Main warehouse")
                if let message {
                    Text(message)
                        .font(.jakarta(12))
                        .foregroundStyle(MomentraTokens.business)
                        .padding(10)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(MomentraTokens.business.opacity(0.12))
                        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                }
                MomentraPrimaryButton(
                    title: submitting ? "Working…" : "Activate Moment",
                    enabled: !name.trimmingCharacters(in: .whitespaces).isEmpty && kind != nil && !submitting
                ) {
                    submitting = true
                    let typeId = kind?.id ?? ""
                    let note = "Moment activation is unavailable. Type “\(typeId)” was not activated. No sample records."
                    message = note
                    submitting = false
                    onFailClosed(note)
                }
                MomentraSecondaryButton(title: "Back to kinds") {
                    step = 0
                    message = nil
                }
            }
        }
    }
}

struct BusinessSelectMomentSheet: View {
    let moments: [BusinessEmptyMoment]
    var onSelect: (String) -> Void
    var onCreate: () -> Void
    var onClose: () -> Void

    var body: some View {
        BusinessSheet(title: "Choose a Moment", onClose: onClose) {
            BusinessMuted(text: "BUSINESS · SELECT")
            BusinessH2(text: "Continue where you left off.")
            BusinessMuted(text: "Only Moments returned by bootstrap are listed. Nothing is invented.")
            ForEach(moments) { moment in
                Button { onSelect(moment.id) } label: {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(moment.title).font(.jakarta(15, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                        if !moment.detail.isEmpty { BusinessMuted(text: moment.detail) }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(14)
                    .background(UnifiedObsidian.control)
                    .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                }
                .buttonStyle(.plain)
            }
            MomentraPrimaryButton(title: "Create another Moment", action: onCreate)
            MomentraSecondaryButton(title: "Close", action: onClose)
        }
    }
}

private struct BusinessSheet<Content: View>: View {
    let title: String
    var onClose: () -> Void
    @ViewBuilder var content: () -> Content

    var body: some View {
        MomentraContextSheet(
            chrome: .business,
            title: title,
            onClose: onClose,
            rise: true,
            keyboardInset: true,
            bottomPad: 48,
            roundAllCorners: false,
            illustration: { EmptyView() },
            headerExtra: { EmptyView() },
            footer: { EmptyView() },
            content: {
                VStack(alignment: .leading, spacing: 12) { content() }
            }
        )
    }
}
