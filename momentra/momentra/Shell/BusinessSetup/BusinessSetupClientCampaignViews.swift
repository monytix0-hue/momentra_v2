import SwiftUI

/// Figma 5:33148 Client Campaign setup extras. Small views (stack-depth friendly);
/// every value comes from setup values or company members.
enum BusinessSetupClientCampaignViews {

    /// Small capsule badge (Locked, Client only, Invoiced, Primary, You are owner).
    struct Badge: View {
        let theme: BusinessSetupTheme
        let text: String

        var body: some View {
            Text(text)
                .font(.system(size: 10, weight: .bold))
                .foregroundStyle(theme.accent)
                .lineLimit(1)
                .padding(.horizontal, 10)
                .padding(.vertical, 4)
                .background(theme.accent.opacity(0.12), in: Capsule())
                .overlay(Capsule().stroke(theme.accent.opacity(0.5), lineWidth: 1))
        }
    }

    struct Avatar: View {
        let theme: BusinessSetupTheme
        let initials: String

        var body: some View {
            Circle()
                .fill(theme.inset)
                .frame(width: 36, height: 36)
                .overlay(
                    Text(initials)
                        .font(.system(size: 12, weight: .bold))
                        .foregroundStyle(theme.accent)
                )
        }
    }

    /// "BL · Client Campaign · Agency for Client · Locked".
    struct ModeCard: View {
        let theme: BusinessSetupTheme
        let initials: String
        let subtitle: String?
        let locked: Bool

        var body: some View {
            HStack(spacing: 12) {
                if !initials.isEmpty { Avatar(theme: theme, initials: initials) }
                VStack(alignment: .leading, spacing: 2) {
                    Text(BusinessSetupClientCampaign.typeLabel)
                        .font(.system(size: 15, weight: .bold))
                        .foregroundStyle(BusinessTokens.Colors.textPrimary)
                    if let subtitle {
                        Text(subtitle)
                            .font(.system(size: 12, weight: .medium))
                            .foregroundStyle(theme.hint)
                            .lineLimit(2)
                    }
                }
                Spacer(minLength: 8)
                if locked { Badge(theme: theme, text: "Locked") }
            }
            .padding(12)
            .background(theme.accent.opacity(0.08), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 14, style: .continuous)
                    .stroke(theme.accent.opacity(0.3), lineWidth: 1)
            )
        }
    }

    /// "Kiran Rao · You · Owner · Brightline · You are owner".
    struct OwnerCard: View {
        let theme: BusinessSetupTheme
        let me: BusinessSetupTeamMember
        let companyName: String

        private var title: String { me.name.isEmpty ? "You" : "\(me.name) · You" }
        private var subtitle: String {
            let company = companyName.trimmingCharacters(in: .whitespacesAndNewlines)
            return company.isEmpty ? me.roleLabel : "\(me.roleLabel) · \(company)"
        }

        var body: some View {
            HStack(spacing: 12) {
                Avatar(theme: theme, initials: me.initials.isEmpty ? "Y" : me.initials)
                VStack(alignment: .leading, spacing: 2) {
                    Text(title)
                        .font(.system(size: 14, weight: .bold))
                        .foregroundStyle(BusinessTokens.Colors.textPrimary)
                    Text(subtitle)
                        .font(.system(size: 12, weight: .medium))
                        .foregroundStyle(theme.hint)
                }
                Spacer(minLength: 8)
                if me.isOwner { Badge(theme: theme, text: "You are owner") }
            }
            .padding(12)
            .background(theme.accent.opacity(0.08), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 14, style: .continuous)
                    .stroke(theme.accent.opacity(0.3), lineWidth: 1)
            )
        }
    }

    /// "Team on Brightline · 1 pending" with Active / Pending rows.
    struct TeamList: View {
        let theme: BusinessSetupTheme
        let title: String
        let members: [BusinessSetupTeamMember]
        let pending: Int

        var body: some View {
            VStack(alignment: .leading, spacing: 10) {
                HStack {
                    Text(title)
                        .font(.system(size: 13, weight: .bold))
                        .foregroundStyle(BusinessTokens.Colors.textPrimary)
                    Spacer()
                    if pending > 0 {
                        Text("\(pending) pending")
                            .font(.system(size: 11, weight: .semibold))
                            .foregroundStyle(theme.accent)
                    }
                }
                ForEach(members) { member in
                    TeamRow(theme: theme, member: member)
                }
            }
            .padding(12)
            .background(theme.inset.opacity(0.85), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 14, style: .continuous)
                    .stroke(theme.accent.opacity(0.2), lineWidth: 1)
            )
        }
    }

    struct TeamRow: View {
        let theme: BusinessSetupTheme
        let member: BusinessSetupTeamMember

        var body: some View {
            HStack(spacing: 10) {
                Avatar(theme: theme, initials: member.initials.isEmpty ? "?" : member.initials)
                VStack(alignment: .leading, spacing: 2) {
                    Text(member.name.isEmpty ? member.roleLabel : member.name)
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundStyle(BusinessTokens.Colors.textPrimary)
                    Text(BusinessSetupClientCampaign.memberSubtitle(member))
                        .font(.system(size: 11, weight: .medium))
                        .foregroundStyle(theme.hint)
                }
                Spacer()
                Text(member.isPending ? "Pending" : "Active")
                    .font(.system(size: 11, weight: .bold))
                    .foregroundStyle(member.isPending ? theme.accent : BusinessTokens.Colors.signalPositive)
            }
        }
    }

    /// Titled info panel (No approval to start / Moment / Before you start).
    struct Panel<Content: View>: View {
        let theme: BusinessSetupTheme
        let title: String
        @ViewBuilder var content: () -> Content

        var body: some View {
            VStack(alignment: .leading, spacing: 6) {
                Text(title)
                    .font(.system(size: 11, weight: .bold))
                    .foregroundStyle(theme.accent)
                content()
            }
            .padding(12)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(theme.inset.opacity(0.85), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 14, style: .continuous)
                    .stroke(theme.accent.opacity(0.2), lineWidth: 1)
            )
        }
    }

    struct BodyLine: View {
        let theme: BusinessSetupTheme
        let text: String

        var body: some View {
            Text(text)
                .font(.system(size: 12, weight: .regular))
                .foregroundStyle(theme.hint)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    struct MomentCard: View {
        let theme: BusinessSetupTheme
        let title: String
        let line: String

        var body: some View {
            Panel(theme: theme, title: "Moment") {
                Text(title)
                    .font(.system(size: 16, weight: .bold))
                    .foregroundStyle(BusinessTokens.Colors.textPrimary)
                BodyLine(theme: theme, text: line)
            }
        }
    }

    struct BeforeYouStartCard: View {
        let theme: BusinessSetupTheme
        let channelsLine: String?
        let readiness: [String]
        let ready: Bool

        var body: some View {
            VStack(alignment: .leading, spacing: 12) {
                Panel(theme: theme, title: "Before you start") {
                    if let channelsLine { BodyLine(theme: theme, text: channelsLine) }
                    ForEach(readiness, id: \.self) { BodyLine(theme: theme, text: $0) }
                    BodyLine(theme: theme, text: BusinessSetupClientCampaign.privacyLine)
                }
                if ready { ReadyPill() }
            }
        }
    }

    struct ReadyPill: View {
        var body: some View {
            Text("●  Ready to start")
                .font(.system(size: 11, weight: .bold))
                .foregroundStyle(BusinessTokens.Colors.signalPositive)
                .padding(.horizontal, 12)
                .padding(.vertical, 6)
                .background(BusinessTokens.Colors.signalPositive.opacity(0.14), in: Capsule())
        }
    }

    /// "Hide GST setup" / "Show GST setup" link under the GST section subtitle.
    struct GstToggleLink: View {
        let theme: BusinessSetupTheme
        @Binding var collapsed: Bool

        var body: some View {
            Button(collapsed ? "Show GST setup" : "Hide GST setup") { collapsed.toggle() }
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(theme.accent)
                .buttonStyle(.plain)
        }
    }
}
