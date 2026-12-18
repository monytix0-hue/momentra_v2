import SwiftUI

struct BusinessWorkspaceCreateSheet: View {
    @Binding var name: String
    @Binding var currency: String
    @Binding var country: String
    var saving: Bool
    var error: String?
    var onClose: () -> Void
    var onSubmit: () -> Void

    var body: some View {
        BusinessWorkspaceSheet(title: "Create company", onClose: onClose) {
            Text("BUSINESS · COMPANY")
                .font(.jakarta(12, weight: .medium))
                .foregroundStyle(MomentraTokens.muted)
            Text("Give your business a home.")
                .font(.jakarta(18, weight: .bold))
                .foregroundStyle(MomentraTokens.text)
            Text("Persists through /v1/biz/companies. No local fixture success.")
                .font(.jakarta(12, weight: .medium))
                .foregroundStyle(MomentraTokens.muted)
            MomentraContextField(label: "Company name", value: $name, placeholder: "e.g. Northwind Trading")
            MomentraContextField(label: "Base currency (ISO 4217)", value: $currency, placeholder: "INR")
            MomentraContextField(label: "Country (ISO 3166-1 alpha-2)", value: $country, placeholder: "IN")
            if let error {
                Text(error).font(.jakarta(12)).foregroundStyle(MomentraTokens.business)
            }
            MomentraPrimaryButton(
                title: saving ? "Creating…" : "Create company",
                enabled: !name.trimmingCharacters(in: .whitespaces).isEmpty && !saving,
                action: onSubmit
            )
            MomentraSecondaryButton(title: "Cancel", action: onClose)
        }
    }
}

struct BusinessWorkspaceJoinSheet: View {
    @Binding var code: String
    var saving: Bool
    var error: String?
    var onClose: () -> Void
    var onSubmit: () -> Void

    var body: some View {
        BusinessWorkspaceSheet(title: "Join company", onClose: onClose) {
            Text("BUSINESS · INVITE")
                .font(.jakarta(12, weight: .medium))
                .foregroundStyle(MomentraTokens.muted)
            Text("Join with an invitation code.")
                .font(.jakarta(18, weight: .bold))
                .foregroundStyle(MomentraTokens.text)
            Text("Redeems /v1/biz/company-invites/{code}/accept. Roles come from the server.")
                .font(.jakarta(12, weight: .medium))
                .foregroundStyle(MomentraTokens.muted)
            MomentraContextField(label: "Invitation code", value: $code, placeholder: "8-character code")
            if let error {
                Text(error).font(.jakarta(12)).foregroundStyle(MomentraTokens.business)
            }
            MomentraPrimaryButton(
                title: saving ? "Joining…" : "Accept invitation",
                enabled: !code.trimmingCharacters(in: .whitespaces).isEmpty && !saving,
                action: onSubmit
            )
            MomentraSecondaryButton(title: "Cancel", action: onClose)
        }
    }
}

struct BusinessSwitcherSheet: View {
    let companies: [BizCompanySummary]
    let selectedId: String?
    var onSelect: (String) -> Void
    var onCreate: () -> Void
    var onJoin: () -> Void
    var onSettings: () -> Void
    var onClose: () -> Void

    var body: some View {
        BusinessWorkspaceSheet(title: "Company switcher", onClose: onClose) {
            Text("BUSINESS · WORKSPACE")
                .font(.jakarta(12, weight: .medium))
                .foregroundStyle(MomentraTokens.muted)
            Text("One company. Many Moments.")
                .font(.jakarta(18, weight: .bold))
                .foregroundStyle(MomentraTokens.text)
            Text("Switching clears Moment selection, caches, and pending workspace forms.")
                .font(.jakarta(12, weight: .medium))
                .foregroundStyle(MomentraTokens.muted)
            ForEach(companies) { company in
                let on = company.companyId == selectedId
                Button { onSelect(company.companyId) } label: {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(company.displayName ?? "Company")
                            .font(.jakarta(15, weight: .semibold))
                            .foregroundStyle(MomentraTokens.text)
                        Text([company.status, company.viewerRoleCode, company.baseCurrencyCode].compactMap { $0 }.joined(separator: " · "))
                            .font(.jakarta(12))
                            .foregroundStyle(MomentraTokens.muted)
                    }
                    .padding(14)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(on ? MomentraTokens.business.opacity(0.16) : UnifiedObsidian.control)
                    .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                }
                .buttonStyle(.plain)
            }
            MomentraPrimaryButton(title: "Create another company", action: onCreate)
            MomentraSecondaryButton(title: "Join company", action: onJoin)
            MomentraSecondaryButton(title: "Company settings", action: onSettings)
        }
    }
}

struct BusinessSettingsSheet: View {
    let company: BizCompanySummary?
    @Binding var displayName: String
    let memberships: [BizMembership]
    let inviteCodeOnce: String?
    var saving: Bool
    var error: String?
    var canAdmin: Bool
    var onInvite: () -> Void
    var onSave: () -> Void
    var onClose: () -> Void

    var body: some View {
        BusinessWorkspaceSheet(title: "Company settings", onClose: onClose) {
            Text("COMPANY SETTINGS")
                .font(.jakarta(12, weight: .medium))
                .foregroundStyle(MomentraTokens.muted)
            Text(company?.displayName ?? "Company")
                .font(.jakarta(18, weight: .bold))
                .foregroundStyle(MomentraTokens.text)
            Text("Separate from global account settings. Unauthorized writes fail server-side.")
                .font(.jakarta(12, weight: .medium))
                .foregroundStyle(MomentraTokens.muted)
            MomentraContextField(label: "Company profile name", value: $displayName)
            Text("Members")
                .font(.jakarta(15, weight: .semibold))
                .foregroundStyle(MomentraTokens.text)
            if memberships.isEmpty {
                Text("No membership rows loaded.")
                    .font(.jakarta(12))
                    .foregroundStyle(MomentraTokens.muted)
            } else {
                ForEach(memberships) { m in
                    Text("\(m.roleCode ?? "ROLE") · \(m.status ?? "?") · \((m.userId ?? m.membershipId).prefix(8))…")
                        .font(.jakarta(12))
                        .foregroundStyle(MomentraTokens.muted)
                }
            }
            Text("Operating preferences / tax / ownership transfer")
                .font(.jakarta(12))
                .foregroundStyle(MomentraTokens.muted)
            Text("Gated until settings contracts are fully bound — partial profile update only.")
                .font(.jakarta(12))
                .foregroundStyle(MomentraTokens.muted)
            if let inviteCodeOnce {
                Text("Invite code (shown once): \(inviteCodeOnce)")
                    .font(.jakarta(13))
                    .foregroundStyle(MomentraTokens.business)
            }
            if let error {
                Text(error).font(.jakarta(12)).foregroundStyle(MomentraTokens.business)
            }
            if canAdmin {
                MomentraPrimaryButton(title: saving ? "Saving…" : "Save profile", enabled: !saving, action: onSave)
                MomentraSecondaryButton(title: "Invite member (viewer)", action: onInvite)
            } else {
                Text("Viewer/restricted roles cannot change company settings.")
                    .font(.jakarta(12))
                    .foregroundStyle(MomentraTokens.muted)
            }
            MomentraSecondaryButton(title: "Close", action: onClose)
        }
    }
}

private struct BusinessWorkspaceSheet<Content: View>: View {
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
