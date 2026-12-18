import SwiftUI

private struct IndustryCategory: Identifiable {
    let id: String
    let title: String
    let body: String
    let tags: String
    let accent: Color
    let tint: Color
    let singleType: BizMomentTypeId?
}

private let categories: [IndustryCategory] = [
    IndustryCategory(id: "trading", title: "Trading & Distribution", body: "Buy, sell, distribute and manage goods.", tags: "Sales · Orders · Stock", accent: Color(hex: 0x79E9BC), tint: Color(hex: 0x153C3C), singleType: .tradingDistribution),
    IndustryCategory(id: "retail", title: "Retail Store", body: "Run your shop and serve customers faster.", tags: "Checkout · Products · Stock", accent: Color(hex: 0x76D9FA), tint: Color(hex: 0x15354B), singleType: .retailStore),
    IndustryCategory(id: "manufacturing", title: "Manufacturing & Job Work", body: "Turn materials into finished products.", tags: "Production · Materials · Jobs", accent: Color(hex: 0xFFCF71), tint: Color(hex: 0x3A3023), singleType: .manufacturing),
    IndustryCategory(id: "marketing", title: "Marketing & Campaigns", body: "Plan campaigns, manage creatives and grow.", tags: "Campaigns · Creatives · Results", accent: Color(hex: 0xBCA8FA), tint: Color(hex: 0x30264B), singleType: nil),
]

struct BusinessCreateMomentHost: View {
    let companyName: String?
    let canCreate: Bool
    var resumeDraftType: BizMomentTypeId? = nil
    var resumeDraftName: String? = nil
    let onBack: () -> Void
    let onClose: () -> Void
    let onSelectType: (BizMomentTypeId) -> Void
    var onResumeDraft: (() -> Void)? = nil

    @State private var selectedCategory: String? = nil
    @State private var marketingPick: BizMomentTypeId? = nil
    @State private var phase: String

    init(
        companyName: String?,
        canCreate: Bool,
        resumeDraftType: BizMomentTypeId? = nil,
        resumeDraftName: String? = nil,
        onBack: @escaping () -> Void,
        onClose: @escaping () -> Void,
        onSelectType: @escaping (BizMomentTypeId) -> Void,
        onResumeDraft: (() -> Void)? = nil
    ) {
        self.companyName = companyName
        self.canCreate = canCreate
        self.resumeDraftType = resumeDraftType
        self.resumeDraftName = resumeDraftName
        self.onBack = onBack
        self.onClose = onClose
        self.onSelectType = onSelectType
        self.onResumeDraft = onResumeDraft
        _phase = State(initialValue: resumeDraftType != nil ? "resume" : "select")
    }

    var body: some View {
        VStack(spacing: 0) {
            BizSetupTopBar(
                title: phase == "marketing" ? "Marketing" : phase == "resume" ? "Saved setup" : "New Moment",
                onBack: {
                    if phase == "marketing" {
                        phase = "select"
                        marketingPick = nil
                    } else {
                        onBack()
                    }
                },
                onClose: onClose
            )
            if !canCreate {
                restricted
            } else if phase == "resume" {
                resume
            } else if phase == "marketing" {
                marketing
            } else {
                select
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .background(UnifiedObsidian.canvas.ignoresSafeArea())
    }

    private var restricted: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Creation restricted").font(.jakarta(22, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
            Text("Ask your company administrator for permission to create a Moment.")
                .font(.jakarta(14)).foregroundStyle(UnifiedObsidian.textSecondary)
            MomentraPrimaryButton(title: "Back to workspace", action: onBack)
        }
        .padding(20)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    private var resume: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Pick up where you left off").font(.jakarta(22, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
            VStack(alignment: .leading, spacing: 4) {
                Text(resumeDraftName ?? BusinessMomentCatalog.byApiCode(resumeDraftType?.apiCode ?? "")?.category ?? "Draft")
                    .font(.jakarta(15, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
                Text(BusinessMomentCatalog.byApiCode(resumeDraftType?.apiCode ?? "")?.category ?? "")
                    .font(.jakarta(13)).foregroundStyle(UnifiedObsidian.textSecondary)
            }
            .padding(16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(UnifiedObsidian.raised)
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
            Spacer()
            MomentraSecondaryButton(title: "Start fresh instead") { phase = "select" }
            MomentraPrimaryButton(title: "Resume setup") {
                if let onResumeDraft { onResumeDraft() }
                else if let resumeDraftType { onSelectType(resumeDraftType) }
            }
        }
        .padding(20)
    }

    private var marketing: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                companyChip
                Text("Which campaign Moment?").font(.jakarta(22, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
                Text("Client Campaign and Own Business Campaign are distinct Moment types — pick one.")
                    .font(.jakarta(14)).foregroundStyle(UnifiedObsidian.textSecondary)
                BizSelectionCard(
                    title: "Client Campaign",
                    bodyText: "External client relationship, deliverables, and commercial arrangements.",
                    tags: "Client · Deliverables · Billing",
                    accent: Color(hex: 0xBCA8FA),
                    tint: Color(hex: 0x30264B),
                    selected: marketingPick == .clientCampaign,
                    onClick: { marketingPick = .clientCampaign }
                )
                BizSelectionCard(
                    title: "Own Business Campaign",
                    bodyText: "Grow your own brand. No client invoices, collections, or receivables.",
                    tags: "Own brand · Budget · Targets",
                    accent: Color(hex: 0xE8A0F0),
                    tint: Color(hex: 0x3A2440),
                    selected: marketingPick == .ownBusinessCampaign,
                    onClick: { marketingPick = .ownBusinessCampaign }
                )
                MomentraPrimaryButton(title: "Continue →", enabled: marketingPick != nil) {
                    if let marketingPick { onSelectType(marketingPick) }
                }
            }
            .padding(20)
        }
    }

    private var select: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                companyChip
                Text("What are you building?").font(.jakarta(24, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
                Text("Choose how you do business. We'll set up the right tools for your journey.")
                    .font(.jakarta(14)).foregroundStyle(UnifiedObsidian.textSecondary)
                ForEach(categories) { cat in
                    BizSelectionCard(
                        title: cat.title,
                        bodyText: cat.body,
                        tags: cat.tags,
                        accent: cat.accent,
                        tint: cat.tint,
                        selected: selectedCategory == cat.id,
                        onClick: { selectedCategory = cat.id }
                    )
                }
                Text("ⓘ You can create more Moments as your business grows.")
                    .font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                MomentraPrimaryButton(title: "Continue →", enabled: selectedCategory != nil) {
                    guard let selectedCategory,
                          let cat = categories.first(where: { $0.id == selectedCategory }) else { return }
                    if let single = cat.singleType {
                        onSelectType(single)
                    } else {
                        phase = "marketing"
                    }
                }
            }
            .padding(20)
        }
    }

    private var companyChip: some View {
        Text((companyName?.isEmpty == false ? companyName : nil) ?? "Company workspace")
            .font(.jakarta(12))
            .foregroundStyle(UnifiedObsidian.textSecondary)
            .padding(.horizontal, 12)
            .padding(.vertical, 6)
            .background(UnifiedObsidian.control)
            .clipShape(Capsule())
    }
}
