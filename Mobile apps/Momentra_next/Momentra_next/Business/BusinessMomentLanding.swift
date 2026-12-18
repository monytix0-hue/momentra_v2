import SwiftUI

struct BusinessMomentLanding: View {
    let companyName: String?
    let moment: BizMoment
    let moments: [BizMoment]
    let destination: ShellDestination
    let onSwitchMoment: (String) -> Void
    let onCreateAnother: () -> Void
    var onQuickAdd: () -> Void = {}
    var onMasterData: () -> Void = {}
    let onBackToCompany: () -> Void

    private var spec: BizMomentTypeSpec? { BusinessMomentCatalog.byApiCode(moment.momentType ?? "") }
    private var surfaceLabel: String {
        switch destination {
        case .pulse: return "Pulse"
        case .moments: return "Moments"
        case .life: return "Life"
        case .memory: return "Memory"
        default: return "Pulse"
        }
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                Text((companyName?.isEmpty == false ? companyName : nil) ?? "Company")
                    .font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                Text(moment.displayName ?? "Business Moment")
                    .font(.jakarta(24, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
                Text([spec?.category, moment.lifecycleStatus, surfaceLabel].compactMap { $0 }.joined(separator: " · "))
                    .font(.jakarta(13)).foregroundStyle(UnifiedObsidian.textSecondary)

                VStack(alignment: .leading, spacing: 8) {
                    Text("Your journey starts here")
                        .font(.jakarta(15, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
                    Text("Shared master data and eligible Quick Adds are available for this Moment. Architecture-only sale/expense commands stay hidden until backend-executable.")
                        .font(.jakarta(13)).foregroundStyle(UnifiedObsidian.textSecondary)
                    Text(spec?.headline ?? "You're ready to go.")
                        .font(.jakarta(13, weight: .medium))
                        .foregroundStyle(spec?.accent ?? MomentraTokens.business)
                }
                .padding(16)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(UnifiedObsidian.raised)
                .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))

                MomentraPrimaryButton(title: "Quick Add", action: onQuickAdd)
                MomentraSecondaryButton(title: "Business essentials", action: onMasterData)

                if moments.count > 1 {
                    Text("Switch Moment").font(.jakarta(15, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
                    ForEach(moments.filter {
                        ($0.lifecycleStatus?.caseInsensitiveCompare("ACTIVE") == .orderedSame) || $0.momentId == moment.momentId
                    }) { m in
                        let selected = m.momentId == moment.momentId
                        Button { onSwitchMoment(m.momentId) } label: {
                            VStack(alignment: .leading, spacing: 4) {
                                Text(m.displayName ?? "Moment")
                                    .font(.jakarta(14, weight: .medium)).foregroundStyle(UnifiedObsidian.textPrimary)
                                Text([m.momentType, m.lifecycleStatus].compactMap { $0 }.joined(separator: " · "))
                                    .font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                            }
                            .padding(14)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(selected ? MomentraTokens.business.opacity(0.14) : UnifiedObsidian.raised)
                            .overlay(
                                RoundedRectangle(cornerRadius: 14, style: .continuous)
                                    .stroke(selected ? MomentraTokens.business : UnifiedObsidian.border, lineWidth: 1)
                            )
                            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                        }
                        .buttonStyle(.plain)
                    }
                }

                MomentraPrimaryButton(title: "Create another Moment", action: onCreateAnother)
                MomentraSecondaryButton(title: "Company overview", action: onBackToCompany)
            }
            .padding(20)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .background(UnifiedObsidian.canvas.ignoresSafeArea())
    }
}
