import SwiftUI

/// Industry Moment landing.
/// - TRADING_DISTRIBUTION renders the V5 Trading Pulse / Moments / Life / Memory compositions (NXT-B04).
/// - RETAIL_STORE renders counter-first Retail Pulse / Fast Sell entry (NXT-B05).
/// - Other industry types retain the approved empty landing until their respective NXT packages ship.
struct BusinessMomentLanding: View {
    var companyId: String = ""
    let companyName: String?
    var currencyCode: String = "INR"
    let moment: BizMoment
    let moments: [BizMoment]
    let destination: ShellDestination
    let onSwitchMoment: (String) -> Void
    let onCreateAnother: () -> Void
    var onQuickAdd: () -> Void = {}
    var onQuickAddAction: ((BizQuickAddAction?) -> Void)? = nil
    var onRetailQuickAdd: ((BizQuickAddAction?, BizSalePurchaseMode?) -> Void)? = nil
    var onFastSell: () -> Void = {}
    var onStock: () -> Void = {}
    var onMasterData: () -> Void = {}
    let onBackToCompany: () -> Void

    private var resolvedCompanyId: String {
        companyId.isEmpty ? (moment.companyId ?? "") : companyId
    }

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
        if moment.momentType?.caseInsensitiveCompare("TRADING_DISTRIBUTION") == .orderedSame,
           !resolvedCompanyId.isEmpty {
            TradingSurfaceHost(
                companyId: resolvedCompanyId,
                companyName: companyName,
                currencyCode: currencyCode,
                moment: moment,
                moments: moments,
                destination: destination,
                onSwitchMoment: onSwitchMoment,
                onCreateAnother: onCreateAnother,
                onQuickAdd: { action in
                    if let onQuickAddAction { onQuickAddAction(action) } else { onQuickAdd() }
                },
                onMasterData: onMasterData,
                onBackToCompany: onBackToCompany
            )
        } else if moment.momentType?.caseInsensitiveCompare("RETAIL_STORE") == .orderedSame,
                  !resolvedCompanyId.isEmpty {
            RetailSurfaceHost(
                companyId: resolvedCompanyId,
                companyName: companyName,
                currencyCode: currencyCode,
                moment: moment,
                moments: moments,
                destination: destination,
                onSwitchMoment: onSwitchMoment,
                onCreateAnother: onCreateAnother,
                onQuickAdd: { action, mode in
                    if let onRetailQuickAdd {
                        onRetailQuickAdd(action, mode)
                    } else if let onQuickAddAction {
                        onQuickAddAction(action)
                    } else {
                        onQuickAdd()
                    }
                },
                onFastSell: onFastSell,
                onStock: onStock,
                onMasterData: onMasterData,
                onBackToCompany: onBackToCompany
            )
        } else if moment.momentType?.caseInsensitiveCompare("MANUFACTURING") == .orderedSame,
                  !resolvedCompanyId.isEmpty {
            ManufacturingSurfaceHost(
                companyId: resolvedCompanyId,
                companyName: companyName,
                currencyCode: currencyCode,
                moment: moment,
                moments: moments,
                destination: destination,
                onSwitchMoment: onSwitchMoment,
                onCreateAnother: onCreateAnother,
                onQuickAdd: { action in
                    if let onQuickAddAction { onQuickAddAction(action) } else { onQuickAdd() }
                },
                onMasterData: onMasterData,
                onBackToCompany: onBackToCompany
            )
        } else if let type = moment.momentType,
                  (type.caseInsensitiveCompare("CLIENT_CAMPAIGN") == .orderedSame ||
                    type.caseInsensitiveCompare("OWN_BUSINESS_CAMPAIGN") == .orderedSame),
                  !resolvedCompanyId.isEmpty {
            MarketingSurfaceHost(
                companyId: resolvedCompanyId,
                companyName: companyName,
                currencyCode: currencyCode,
                moment: moment,
                moments: moments,
                destination: destination,
                onSwitchMoment: onSwitchMoment,
                onCreateAnother: onCreateAnother,
                onQuickAdd: { action in
                    if let onQuickAddAction { onQuickAddAction(action) } else { onQuickAdd() }
                },
                onMasterData: onMasterData,
                onBackToCompany: onBackToCompany
            )
        } else {
            genericLanding
        }
    }

    private var genericLanding: some View {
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
                    Text("Shared master data and Quick Adds post through authoritative /v1/biz commands. Pulse widgets use server projections only.")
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
