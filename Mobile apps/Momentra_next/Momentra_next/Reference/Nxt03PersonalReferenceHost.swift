import SwiftUI

/// DEBUG-only Personal gallery. Production RootShell must not show this host.
struct Nxt03PersonalReferenceHost: View {
    var onClose: () -> Void
    @State private var selected: PersonalCatalogEntry?
    @StateObject private var repo = PersonalRepository()

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Button(selected == nil ? "Close gallery" : "Back to Personal gallery") {
                if selected != nil { selected = nil } else { onClose() }
            }
            .foregroundStyle(MomentraTokens.muted)
            Text("PREVIEW_FIXTURE · NXT-03 Personal gallery · DEBUG only")
                .font(.system(size: 12))
                .foregroundStyle(MomentraTokens.personal)
            if let selected {
                PersonalHost(destination: dest(selected), previewFixture: true, repo: repo)
            } else {
                List(PersonalScreenCatalog.entries) { item in
                    Button {
                        selected = item
                    } label: {
                        VStack(alignment: .leading) {
                            Text(item.title).foregroundStyle(MomentraTokens.text)
                            Text("\(item.id) · \(item.kind)").font(.system(size: 12)).foregroundStyle(MomentraTokens.muted)
                        }
                    }
                }
                .listStyle(.plain)
            }
        }
        .padding(16)
        .background(MomentraTokens.canvas.ignoresSafeArea())
    }

    private func dest(_ entry: PersonalCatalogEntry) -> ShellDestination {
        if entry.id.contains("Moments") || entry.id == "PG-02" { return .moments }
        if entry.id.contains("Add") || entry.id.hasPrefix("QA") || entry.id == "PG-03" { return .add }
        if entry.id.contains("Life") || entry.id == "PG-04" { return .life }
        if entry.id.contains("Memory") || entry.id == "PG-05" { return .memory }
        return .pulse
    }
}
