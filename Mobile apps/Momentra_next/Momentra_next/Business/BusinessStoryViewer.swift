import SwiftUI

/// Full-screen story preview. Swipe uses a paged TabView. Shell chrome stays outside this view.
struct BusinessStoryViewer: View {
    let document: BusinessStoryDocument
    let shareText: String
    var onClose: () -> Void
    var onSave: () -> Void
    var onShare: (String) -> Void

    @State private var page = 0
    @State private var showSources = false

    var body: some View {
        VStack(spacing: 0) {
            header
            progress
                .padding(.top, 12)
            TabView(selection: $page) {
                ForEach(document.pages) { item in
                    pageBody(item)
                        .tag(item.index)
                }
            }
            .tabViewStyle(.page(indexDisplayMode: .never))
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            controls
                .padding(.bottom, 8)
        }
        .padding(.horizontal, 20)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(BusinessStoryTokens.canvas.ignoresSafeArea())
        .sheet(isPresented: $showSources) {
            sourcesSheet
        }
    }

    private var header: some View {
        HStack(alignment: .center) {
            VStack(alignment: .leading, spacing: 2) {
                Text(document.kind.chapterTitle.uppercased())
                    .font(.jakarta(11, weight: .bold))
                    .foregroundStyle(BusinessStoryTokens.accent)
                Text(document.momentName)
                    .font(.jakarta(14, weight: .semibold))
                    .foregroundStyle(BusinessStoryTokens.text)
                    .lineLimit(1)
            }
            Spacer()
            Button(action: onClose) {
                Text("Close")
                    .font(.jakarta(14, weight: .semibold))
                    .foregroundStyle(BusinessStoryTokens.ink)
                    .padding(.horizontal, 14)
                    .padding(.vertical, 8)
                    .background(BusinessStoryTokens.accent)
                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
            }
            .buttonStyle(.plain)
        }
        .padding(.top, 12)
    }

    private var progress: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 4) {
                ForEach(document.pages) { item in
                    Capsule()
                        .fill(item.index <= page ? BusinessStoryTokens.accent : BusinessStoryTokens.surface)
                        .frame(height: 4)
                }
            }
            Text("\(page + 1) / \(max(document.pages.count, 1)) · \(document.period.label)")
                .font(.jakarta(12, weight: .medium))
                .foregroundStyle(BusinessStoryTokens.muted)
        }
        .accessibilityLabel("Page \(page + 1) of \(max(document.pages.count, 1))")
    }

    private func pageBody(_ item: StoryPageModel) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text(item.title)
                    .font(.jakarta(28, weight: .bold))
                    .foregroundStyle(BusinessStoryTokens.text)
                    .fixedSize(horizontal: false, vertical: true)
                Text(item.narrative)
                    .font(.jakarta(15))
                    .foregroundStyle(BusinessStoryTokens.muted)
                    .fixedSize(horizontal: false, vertical: true)
                ForEach(item.metrics) { metric in
                    HStack(alignment: .firstTextBaseline) {
                        Text(metric.label)
                            .font(.jakarta(13))
                            .foregroundStyle(BusinessStoryTokens.muted)
                        Spacer(minLength: 12)
                        Text(metric.displayValue)
                            .font(.jakarta(14, weight: .semibold))
                            .foregroundStyle(metric.coverage == .recorded ? BusinessStoryTokens.text : BusinessStoryTokens.muted)
                            .multilineTextAlignment(.trailing)
                    }
                    .padding(12)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(BusinessStoryTokens.surface)
                    .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                }
            }
            .padding(.vertical, 22)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private var controls: some View {
        VStack(spacing: 12) {
            HStack {
                Button { page = max(0, page - 1) } label: {
                    Text("Previous")
                        .font(.jakarta(14, weight: .semibold))
                        .foregroundStyle(page == 0 ? BusinessStoryTokens.muted : BusinessStoryTokens.accent)
                }
                .buttonStyle(.plain)
                .disabled(page == 0)
                Spacer()
                Button { page = min(max(document.pages.count - 1, 0), page + 1) } label: {
                    Text("Next")
                        .font(.jakarta(14, weight: .semibold))
                        .foregroundStyle(page >= document.pages.count - 1 ? BusinessStoryTokens.muted : BusinessStoryTokens.accent)
                }
                .buttonStyle(.plain)
                .disabled(page >= document.pages.count - 1)
            }
            HStack(spacing: 8) {
                storyAction("Save", action: onSave)
                storyAction("Share") { onShare(shareText) }
                storyAction("Sources") { showSources = true }
            }
            ShareLink(item: shareText) {
                Text("Share link")
                    .font(.jakarta(13, weight: .semibold))
                    .foregroundStyle(BusinessStoryTokens.ink)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 12)
                    .background(BusinessStoryTokens.accent)
                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
            }
            Text("Live preview · not saved")
                .font(.jakarta(11))
                .foregroundStyle(BusinessStoryTokens.muted)
        }
    }

    private func storyAction(_ title: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title)
                .font(.jakarta(13, weight: .semibold))
                .foregroundStyle(BusinessStoryTokens.text)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 12)
                .background(BusinessStoryTokens.surface)
                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
        }
        .buttonStyle(.plain)
    }

    private var sourcesSheet: some View {
        NavigationStack {
            List {
                ForEach(document.pages) { item in
                    Section(item.title) {
                        if item.metrics.isEmpty {
                            Text("No metrics on this page.")
                                .font(.jakarta(13))
                        }
                        ForEach(item.metrics) { metric in
                            VStack(alignment: .leading, spacing: 4) {
                                Text(metric.label)
                                    .font(.jakarta(14, weight: .semibold))
                                Text(metric.displayValue)
                                    .font(.jakarta(13))
                                Text("\(metric.coverage.storyLabel) · \(metric.source)")
                                    .font(.jakarta(12))
                                    .foregroundStyle(BusinessStoryTokens.muted)
                            }
                            .listRowBackground(BusinessStoryTokens.surface)
                        }
                    }
                }
            }
            .scrollContentBackground(.hidden)
            .background(BusinessStoryTokens.canvas)
            .navigationTitle("Sources")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                Button("Done") { showSources = false }
            }
        }
        .presentationBackground(BusinessStoryTokens.canvas)
    }
}
