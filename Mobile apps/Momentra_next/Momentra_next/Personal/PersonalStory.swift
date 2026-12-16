import SwiftUI

struct PersonalStoryChapter: Identifiable {
    let id = UUID()
    let title: String
    let body: String
    var metric: String = ""
}

enum StoryOverlay { case none, details, save, saved, share, manage }

struct PersonalStoryPlayer: View {
    let chapters: [PersonalStoryChapter]
    @Binding var index: Int
    var saved: Bool
    @Binding var overlay: StoryOverlay
    @Binding var includeMetric: Bool
    var onClose: () -> Void
    var onSave: () -> Void
    var onManage: () -> Void
    @Environment(\.accessibilityReduceMotion) private var reduce
    @State private var playing = true
    @State private var fill: CGFloat = 0

    var body: some View {
        let chapter = chapters.indices.contains(index) ? chapters[index] : PersonalStoryChapter(title: "No chapters yet", body: "Capture records for this period and theme to relive a Story.")
        PersonalSheet(title: "Your story", scene: "book", onClose: onClose) {
            PersonalCard {
                VStack(alignment: .leading, spacing: 8) {
                    PersonalFloatIllustration(id: "book").frame(height: 120)
                    Text(chapter.title.isEmpty ? "Your captured journey" : chapter.title)
                        .font(.jakarta(28, weight: .bold))
                        .foregroundStyle(Color(hex: 0x15171C))
                    Text(chapter.metric.isEmpty ? chapter.body : chapter.metric)
                        .font(.jakarta(14))
                        .foregroundStyle(Color(hex: 0x15171C))
                }
                .padding(8)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(Color(hex: 0xD5C5F5))
                .clipShape(RoundedRectangle(cornerRadius: 22))
            }
            HStack {
                Button(playing && !reduce ? "Pause" : "Play") { playing.toggle() }
                Spacer()
                Button("Details") { overlay = .details }
                Button("Save") { overlay = .save }
                Button("Share") { overlay = .share }
            }
            .foregroundStyle(MomentraTokens.text)
            HStack {
                Button("Previous") { index = max(0, index - 1) }
                Spacer()
                Text("\(index + 1)/\(max(chapters.count, 1))").foregroundStyle(MomentraTokens.muted)
                Spacer()
                Button("Next") { index = min(max(chapters.count, 1) - 1, index + 1) }
            }
            .foregroundStyle(MomentraTokens.text)
        }
        .gesture(DragGesture().onEnded { value in
            if value.translation.height > 80 { onClose() }
            if value.translation.width < -40 { index = min(max(chapters.count, 1) - 1, index + 1) }
            if value.translation.width > 40 { index = max(0, index - 1) }
        })
        .onAppear {
            playing = !reduce
            animateChapter()
        }
        .onChange(of: index) { _, _ in animateChapter() }
        .overlay {
            switch overlay {
            case .details:
                PersonalSheet(title: "Supporting records", scene: "book", onClose: { overlay = .none }) {
                    PersonalMuted(text: chapter.body)
                    PersonalMuted(text: chapter.metric.isEmpty ? "No metric on this chapter." : chapter.metric)
                }
            case .save:
                PersonalSheet(title: "Keep this Story", scene: "book", onClose: { overlay = .none }) {
                    PersonalGhostButton(label: "Save entire Story") { onSave(); overlay = .saved }
                    PersonalGhostButton(label: "Save this chapter") { onSave(); overlay = .saved }
                }
            case .saved:
                PersonalSheet(title: "Saved to Memory", scene: "book", onClose: { overlay = .none }) {
                    PersonalMuted(text: "This Story is kept on this device. Activities remain unchanged.")
                    PersonalGhostButton(label: "Done") { overlay = .none }
                }
            case .share:
                PersonalSheet(title: "Share highlight", scene: "sun", onClose: { overlay = .none }) {
                    PersonalChipRow(labels: ["Include metric", "Copy text"], selected: includeMetric ? "Include metric" : "Copy text") {
                        includeMetric = $0 == "Include metric"
                    }
                    PersonalMuted(text: includeMetric ? "\(chapter.title) · \(chapter.body) · \(chapter.metric)" : "\(chapter.title) · \(chapter.body)")
                }
            case .manage:
                PersonalSheet(title: "Saved Story", scene: "book", onClose: { overlay = .none }) {
                    PersonalGhostButton(label: "Rename", action: onManage)
                    PersonalGhostButton(label: saved ? "Unpin" : "Pin", action: onManage)
                    PersonalGhostButton(label: "Delete", action: onManage)
                }
            case .none:
                EmptyView()
            }
        }
    }

    private func animateChapter() {
        fill = reduce || !playing ? 1 : 0
        guard !reduce, playing else { return }
        withAnimation(.linear(duration: 8)) { fill = 1 }
    }
}

func buildStoryChapters(rows: [PersonalActivityRow], theme: String, period: String) -> [PersonalStoryChapter] {
    let filtered = rows.filter { row in
        theme == "All" || (PersonalActivityFilters.htmlDomains35[theme] ?? []).contains {
            $0.caseInsensitiveCompare(PersonalActivityFilters.typeOf(row)) == .orderedSame
        }
    }
    if filtered.isEmpty {
        return [PersonalStoryChapter(title: "Your \(period) is still waiting.", body: "Capture a record and this Story will retell it. Empty recap uses HTML empty copy.")]
    }
    return filtered.prefix(6).map {
        PersonalStoryChapter(title: $0.title.isEmpty ? PersonalActivityFilters.typeOf($0) : $0.title, body: "\(PersonalActivityFilters.typeOf($0)) · \($0.occurredAt.prefix(10))", metric: $0.amountLabel ?? "")
    }
}
