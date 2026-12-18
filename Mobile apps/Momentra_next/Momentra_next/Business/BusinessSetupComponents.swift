import SwiftUI

/// Shared guided-setup chrome. Matches APK_NXT BusinessSetupComponents on Unified Obsidian.
struct BizSetupProgress: View {
    let current: Int
    let total: Int
    var accent: Color = MomentraTokens.business

    var body: some View {
        HStack(spacing: 6) {
            ForEach(0..<max(total, 1), id: \.self) { index in
                Capsule()
                    .fill(index <= current ? accent : UnifiedObsidian.control)
                    .frame(height: 4)
            }
        }
    }
}

struct BizSelectionCard: View {
    let title: String
    let bodyText: String
    let tags: String
    let accent: Color
    let tint: Color
    let selected: Bool
    let onClick: () -> Void

    var body: some View {
        Button(action: onClick) {
            HStack(spacing: 12) {
                RoundedRectangle(cornerRadius: 14, style: .continuous)
                    .fill(tint)
                    .frame(width: 52, height: 52)
                    .overlay(Text("◆").font(.jakarta(20)).foregroundStyle(accent))
                VStack(alignment: .leading, spacing: 2) {
                    Text(title)
                        .font(.jakarta(16, weight: .semibold))
                        .foregroundStyle(UnifiedObsidian.textPrimary)
                    Text(bodyText)
                        .font(.jakarta(13))
                        .foregroundStyle(UnifiedObsidian.textSecondary)
                    Text(tags)
                        .font(.jakarta(11, weight: .medium))
                        .foregroundStyle(accent)
                        .padding(.top, 4)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                Circle()
                    .fill(selected ? accent : Color.clear)
                    .overlay(Circle().stroke(selected ? accent : UnifiedObsidian.border, lineWidth: 2))
                    .frame(width: 20, height: 20)
            }
            .padding(14)
            .background(selected ? accent.opacity(0.14) : UnifiedObsidian.raised)
            .overlay(
                RoundedRectangle(cornerRadius: 18, style: .continuous)
                    .stroke(selected ? accent : UnifiedObsidian.border, lineWidth: 1)
            )
            .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
        }
        .buttonStyle(.plain)
    }
}

struct BizSetupField: View {
    let label: String
    @Binding var value: String
    let placeholder: String
    var singleLine: Bool = true

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label)
                .font(.jakarta(12, weight: .medium))
                .foregroundStyle(UnifiedObsidian.textSecondary)
            TextField(placeholder, text: $value, axis: singleLine ? .horizontal : .vertical)
                .lineLimit(singleLine ? 1 : 4, reservesSpace: !singleLine)
                .font(.jakarta(15))
                .foregroundStyle(UnifiedObsidian.textPrimary)
                .tint(MomentraTokens.business)
                .padding(.horizontal, 14)
                .padding(.vertical, 14)
                .background(UnifiedObsidian.control)
                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        }
    }
}

struct BizChipRow: View {
    let options: [(String, String)]
    let selected: Set<String>
    let onToggle: (String) -> Void
    var accent: Color = MomentraTokens.business

    var body: some View {
        BizFlowLayout(spacing: 8) {
            ForEach(Array(options.enumerated()), id: \.offset) { _, option in
                let on = selected.contains(option.0)
                Button { onToggle(option.0) } label: {
                    Text(option.1)
                        .font(.jakarta(13, weight: .medium))
                        .foregroundStyle(on ? MomentraTokens.inkOnAccent : UnifiedObsidian.textPrimary)
                        .padding(.horizontal, 14)
                        .padding(.vertical, 10)
                        .background(on ? accent : UnifiedObsidian.control)
                        .clipShape(Capsule())
                }
                .buttonStyle(.plain)
            }
        }
    }
}

struct BizReviewSummary: View {
    let rows: [(String, String)]

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            ForEach(Array(rows.enumerated()), id: \.offset) { _, row in
                VStack(alignment: .leading, spacing: 2) {
                    Text(row.0)
                        .font(.jakarta(11))
                        .foregroundStyle(UnifiedObsidian.textSecondary)
                    Text(row.1.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? "—" : row.1)
                        .font(.jakarta(14, weight: .medium))
                        .foregroundStyle(UnifiedObsidian.textPrimary)
                }
            }
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(UnifiedObsidian.raised)
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
    }
}

struct BizSetupTopBar: View {
    let title: String
    let onBack: () -> Void
    let onClose: () -> Void

    var body: some View {
        HStack(spacing: 4) {
            Button(action: onBack) {
                Text("←")
                    .font(.jakarta(20))
                    .foregroundStyle(UnifiedObsidian.textPrimary)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
            }
            .buttonStyle(.plain)
            Text(title)
                .font(.jakarta(16, weight: .semibold))
                .foregroundStyle(UnifiedObsidian.textPrimary)
                .frame(maxWidth: .infinity, alignment: .leading)
            Button(action: onClose) {
                Text("×")
                    .font(.jakarta(22))
                    .foregroundStyle(UnifiedObsidian.textSecondary)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 4)
            }
            .buttonStyle(.plain)
        }
        .padding(.horizontal, 8)
        .padding(.vertical, 10)
        .background(UnifiedObsidian.topBar)
    }
}

func bizSetupFieldLabel(_ key: String) -> String {
    var spaced = ""
    for character in key {
        if character.isUppercase, !spaced.isEmpty { spaced.append(" ") }
        spaced.append(character)
    }
    if let first = spaced.first {
        spaced.replaceSubrange(spaced.startIndex...spaced.startIndex, with: String(first).uppercased())
    }
    return spaced.replacingOccurrences(of: "Note", with: " (optional)")
}

struct BizFlowLayout: Layout {
    var spacing: CGFloat = 8

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        arrange(proposal: proposal, subviews: subviews).size
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let result = arrange(proposal: proposal, subviews: subviews)
        for (index, origin) in result.origins.enumerated() {
            subviews[index].place(
                at: CGPoint(x: bounds.minX + origin.x, y: bounds.minY + origin.y),
                proposal: .unspecified
            )
        }
    }

    private func arrange(proposal: ProposedViewSize, subviews: Subviews) -> (size: CGSize, origins: [CGPoint]) {
        let maxWidth = proposal.width ?? .infinity
        var origins: [CGPoint] = []
        var x: CGFloat = 0
        var y: CGFloat = 0
        var rowHeight: CGFloat = 0
        for subview in subviews {
            let size = subview.sizeThatFits(.unspecified)
            if x + size.width > maxWidth, x > 0 {
                x = 0
                y += rowHeight + spacing
                rowHeight = 0
            }
            origins.append(CGPoint(x: x, y: y))
            rowHeight = max(rowHeight, size.height)
            x += size.width + spacing
        }
        let width = maxWidth.isFinite ? maxWidth : x
        return (CGSize(width: width, height: y + rowHeight), origins)
    }
}
