import Combine
import SwiftUI
import UIKit
import UniformTypeIdentifiers

struct GroupQaDraft {
    var type: String
    var title = ""
    var amount = ""
    var currency = "INR"
    var notes = ""
    var date = ""
    var time = "09:00"
    var endDate = ""
    var destination = ""
    var personId = ""
    var personLabel = ""
    var toId = ""
    var toLabel = ""
    var split = "Equal"
    var category = "Food"
    var subcategory = "Lunch"
    var bookingType = "Hotel"
    var packingScope = "Shared"
    var quantity = "1"
    var options = ""
    var reference = ""
    var payment = "Cash"
    var status = "Planned"
    var itemType = "Activity"
    var fromLoc = ""
    var toLoc = ""
    var contact = ""
    var link = ""
    var selectedSplitIds: [String] = []
    var shareValues: [String: String] = [:]
    var budgetTargets: [String: String] = [:]
    var attachmentName = ""
    var moreOpen = false
}

struct GroupQaSheet: View {
    @Binding var draft: GroupQaDraft
    let people: [GroupNamedRow]
    var saving: Bool
    var error: String?
    var successId: String?
    @Binding var nested: String?
    @Binding var nestedQuery: String
    var onSubmit: () -> Void
    var onClose: () -> Void
    var returnToSetup: (() -> Void)? = nil
    var destinations: [String] = []
    var tripDays: [String] = []
    @State private var showImporter = false

    var body: some View {
        if nested != nil {
            nestedSheet
        } else {
            let family = GroupScreenCatalog.familyTitle(draft.type)
            GroupSheet(title: family, scene: family == "Money" ? "money" : family == "Shared memories" ? "book" : family == "People" ? "heart" : "travel", returnToSetup: returnToSetup, onClose: onClose, footer: {
                VStack(spacing: 6) {
                    MomentraPrimaryButton(title: saving ? "Saving…" : "Save \(draft.type.lowercased())", enabled: !saving, action: onSubmit)
                    GroupSheetMuted(text: "Saved to this trip · View in Moments")
                }
            }) {
                Text("\(family.uppercased()) · Trip").font(.jakarta(11)).foregroundStyle(UnifiedObsidian.textSecondary)
                Text(draft.type).font(.jakarta(18, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
                GroupSheetMuted(text: GroupScreenCatalog.actionDescriptions[draft.type] ?? "Save this to the trip")
                GroupModeGrid(modes: GroupScreenCatalog.familyModes(draft.type), selected: draft.type, onSelect: { next in
                    draft.type = next
                    draft.status = defaultStatus(next)
                    draft.itemType = defaultType(next)
                    draft.bookingType = next == "Transport" ? "Flight" : "Hotel"
                })
                fields
                preview
                if let error { Text(error).font(.jakarta(13)).foregroundStyle(MomentraTokens.group) }
                if let successId { Text("Saved · \(successId)").font(.jakarta(13)).foregroundStyle(MomentraTokens.group) }
            }
        }
    }

    private var nestedSheet: some View {
        Group {
            if nested == "date" || nested == "endDate" {
                GroupSheet(title: nested == "endDate" ? "Choose end date" : "Choose date", returnToSetup: returnToSetup, onClose: { nested = nil }) {
                    MomentraContextCalendarPicker(chrome: .group, selection: dateBinding(nested == "endDate"))
                    ForEach(Array(tripDays.prefix(12).enumerated()), id: \.offset) { i, day in
                        GroupSelector(label: "Day \(i + 1)", value: day, icon: "booking") {
                            if nested == "endDate" { draft.endDate = day } else { draft.date = day }
                            nested = nil
                        }
                    }
                    MomentraPrimaryButton(title: "Apply") { nested = nil }
                }
            } else if nested == "time" {
                GroupSheet(title: "Choose time", returnToSetup: returnToSetup, onClose: { nested = nil }) {
                    DatePicker("Time", selection: timeBinding, displayedComponents: .hourAndMinute)
                        .datePickerStyle(.wheel)
                        .tint(MomentraTokens.group)
                        .labelsHidden()
                        .momentraTheme(.group)
                    ForEach(["08:00", "09:00", "10:00", "12:00", "15:00", "17:30", "19:00"], id: \.self) { chip in
                        GroupSelector(label: "Time", value: chip, icon: "clock") { draft.time = chip; nested = nil }
                    }
                    MomentraPrimaryButton(title: "Apply") { nested = nil }
                }
            } else {
                GroupSheet(title: nestedTitle, returnToSetup: returnToSetup, onClose: { nested = nil }) {
                    if nested == "selected23" {
                        GroupSheetMuted(text: "Only selected travellers share this expense.")
                        GroupSheetMuted(text: "\(selectedSplits.count) selected")
                    } else {
                        GroupField(label: "Search", value: $nestedQuery, placeholder: "Search")
                    }
                    let items = nestedItems.filter { nestedQuery.isEmpty || $0.0.localizedCaseInsensitiveContains(nestedQuery) }
                    ForEach(Array(stride(from: 0, to: items.count, by: 3)), id: \.self) { i in
                        HStack {
                            ForEach(items[i..<min(i + 3, items.count)], id: \.0) { label, id in
                                let on = nestedSelected(label, id)
                                Button { choose(label, id) } label: {
                                    VStack {
                                        if nested == "split" { GroupSplitArt(kind: label).frame(width: 24, height: 24) }
                                        else { GroupCatalogueIcon(key: label, size: 22) }
                                        Text(label).font(.jakarta(12)).foregroundStyle(on ? Color(hex: 0x251C3D) : UnifiedObsidian.textPrimary)
                                    }
                                    .frame(maxWidth: .infinity)
                                    .padding(10)
                                    .background(on ? MomentraTokens.group : UnifiedObsidian.control)
                                    .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).stroke(UnifiedObsidian.border, lineWidth: 1))
                                    .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                                }.buttonStyle(.plain)
                            }
                        }
                    }
                    if nested == "destination" {
                        GroupField(label: "Or add another destination", value: $nestedQuery, placeholder: "New place")
                        MomentraPrimaryButton(title: "Use this destination") {
                            let next = nestedQuery.trimmingCharacters(in: .whitespacesAndNewlines)
                            if !next.isEmpty { draft.destination = next; nested = nil }
                        }
                    }
                    if nested == "selected23" {
                        MomentraPrimaryButton(title: "Select all") { draft.selectedSplitIds = people.map(\.id).filter { !$0.isEmpty } }
                        MomentraPrimaryButton(title: "Apply selected travellers") { nested = nil }
                    }
                }
            }
        }
    }

    private var nestedTitle: String {
        switch nested {
        case "selected23": return "Split among travellers"
        case "category": return "Choose category"
        case "sub": return "Choose subcategory"
        case "person": return draft.type == "Expense" ? "Who paid?" : "Choose traveller"
        case "to": return "Paid to"
        case "destination": return "Choose destination"
        case "split": return "Choose split method"
        case "status": return "Choose status"
        case "type": return "Choose type"
        default: return "Choose"
        }
    }

    private var nestedItems: [(String, String)] {
        switch nested {
        case "person", "to", "selected23": return people.map { ($0.title, $0.id) }
        case "split": return GroupScreenCatalog.splitLabels.map { ($0, $0) }
        case "category": return GroupScreenCatalog.categoryLabels.map { ($0, $0) }
        case "sub": return (GroupScreenCatalog.subcategoryLabels[draft.category] ?? []).map { ($0, $0) }
        case "bookingType": return GroupScreenCatalog.bookingTypes.map { ($0, $0) }
        case "packingScope": return GroupScreenCatalog.packingTypes.map { ($0, $0) }
        case "destination": return destinations.map { ($0, $0) }
        case "type":
            let values: [String]
            switch draft.type {
            case "Itinerary": values = GroupScreenCatalog.itineraryTypes
            case "Save place": values = GroupScreenCatalog.placeTypes
            case "Document": values = GroupScreenCatalog.documentTypes
            case "Meeting point": values = GroupScreenCatalog.meetingTypes
            default: values = GroupScreenCatalog.bookingTypes
            }
            return values.map { ($0, $0) }
        case "status":
            let values: [String]
            switch draft.type {
            case "Booking", "Transport": values = GroupScreenCatalog.bookingStatuses
            case "Task": values = GroupScreenCatalog.taskStatuses
            case "Save place": values = GroupScreenCatalog.placeStatuses
            case "Packing": values = GroupScreenCatalog.packingStatuses
            case "Attendance": values = GroupScreenCatalog.attendanceLabels
            default: values = GroupScreenCatalog.itineraryStatuses
            }
            return values.map { ($0, $0) }
        default: return []
        }
    }

    private var selectedSplits: [String] {
        let live = people.map(\.id).filter { !$0.isEmpty }
        return draft.selectedSplitIds.isEmpty ? live : draft.selectedSplitIds
    }

    private func nestedSelected(_ label: String, _ id: String) -> Bool {
        switch nested {
        case "person": return draft.personId == id || (draft.personId.isEmpty && people.first?.id == id)
        case "to": return draft.toId == id
        case "selected23": return selectedSplits.contains(id)
        case "split": return draft.split == label
        case "category": return draft.category == label
        case "sub": return draft.subcategory == label
        case "bookingType": return draft.bookingType == label
        case "packingScope": return draft.packingScope == label
        case "destination": return draft.destination == label
        case "type": return draft.itemType == label || draft.bookingType == label
        case "status": return draft.status == label
        default: return false
        }
    }

    private func choose(_ label: String, _ id: String) {
        switch nested {
        case "person": draft.personId = id; draft.personLabel = label
        case "to": draft.toId = id; draft.toLabel = label
        case "selected23":
            var current = selectedSplits
            if let idx = current.firstIndex(of: id) { current.remove(at: idx) } else { current.append(id) }
            draft.selectedSplitIds = current
            return
        case "split": draft.split = label; draft.shareValues = [:]
        case "category": draft.category = label; draft.subcategory = GroupScreenCatalog.defaultSubcategory(label)
        case "sub": draft.subcategory = label
        case "bookingType": draft.bookingType = label
        case "packingScope": draft.packingScope = label
        case "destination": draft.destination = label
        case "type":
            draft.itemType = label
            if draft.type == "Booking" || draft.type == "Transport" { draft.bookingType = label }
        case "status": draft.status = label
        default: break
        }
        nested = nil
    }

    @ViewBuilder private var fields: some View {
        let paidBy = draft.personLabel.isEmpty ? (people.first?.title ?? "") : draft.personLabel
        let dest = draft.destination.isEmpty ? (destinations.first ?? "") : draft.destination
        switch draft.type {
        case "Expense":
            GroupField(label: "What is it?", value: $draft.title, placeholder: "Lunch at Anjuna")
            GroupField(label: "Amount · \(draft.currency)", value: $draft.amount, placeholder: "0.00")
            GroupAmountChips(currency: draft.currency) { draft.amount = $0.isEmpty ? "" : GroupLive.grouped($0) }
            HStack {
                GroupSelector(label: "Category", value: draft.category, icon: draft.category) { nested = "category" }
                GroupSelector(label: "Subcategory", value: draft.subcategory, icon: draft.subcategory) { nested = "sub" }
            }
            GroupSelector(label: "Paid by", value: paidBy, icon: "people") { nested = "person" }
            HStack {
                GroupSelector(label: "Split among", value: "\(selectedSplits.count) of \(people.count) people", icon: "people") { nested = "selected23" }
                GroupSelector(label: "Split method", value: draft.split, icon: "settle") { nested = "split" }
            }
            if draft.split != "Equal" {
                ForEach(people.filter { selectedSplits.contains($0.id) }) { row in
                    GroupField(label: "\(draft.split) · \(row.title)", value: Binding(get: { draft.shareValues[row.id] ?? "" }, set: { draft.shareValues[row.id] = $0 }))
                }
            } else {
                GroupSheetMuted(text: "Equal split among \(selectedSplits.count) travellers")
            }
            GroupSelector(label: "When", value: draft.date.isEmpty ? "Choose" : draft.date, icon: "booking") { nested = "date" }
            moreDetails
            if draft.moreOpen {
                GroupSelector(label: "Destination", value: dest.isEmpty ? "Choose" : dest, icon: "place") { nested = "destination" }
                chipSet("Payment method", GroupScreenCatalog.paymentLabels, draft.payment) { draft.payment = $0 }
                GroupField(label: "Notes (optional)", value: $draft.notes, placeholder: "Anything else?")
                attachmentRow(images: false)
            }
        case "Contribute":
            GroupField(label: "What is it?", value: $draft.title, placeholder: "Trip contribution")
            GroupField(label: "Amount · \(draft.currency)", value: $draft.amount)
            GroupAmountChips(currency: draft.currency) { draft.amount = $0.isEmpty ? "" : GroupLive.grouped($0) }
            GroupSelector(label: "Traveller", value: paidBy, icon: "people") { nested = "person" }
            GroupSelector(label: "When", value: draft.date.isEmpty ? "Choose" : draft.date, icon: "booking") { nested = "date" }
            moreDetails
            if draft.moreOpen {
                chipSet("Payment method", GroupScreenCatalog.paymentLabels, draft.payment) { draft.payment = $0 }
                GroupField(label: "Notes (optional)", value: $draft.notes)
                attachmentRow(images: false)
            }
        case "Settle up":
            GroupField(label: "Amount · \(draft.currency)", value: $draft.amount)
            GroupAmountChips(currency: draft.currency) { draft.amount = $0.isEmpty ? "" : GroupLive.grouped($0) }
            HStack {
                GroupSelector(label: "Paid from", value: paidBy, icon: "people") { nested = "person" }
                GroupSelector(label: "Paid to", value: draft.toLabel, icon: "people") { nested = "to" }
            }
            GroupSelector(label: "When", value: draft.date.isEmpty ? "Choose" : draft.date, icon: "booking") { nested = "date" }
            moreDetails
            if draft.moreOpen {
                chipSet("Payment method", GroupScreenCatalog.paymentLabels, draft.payment) { draft.payment = $0 }
                GroupField(label: "Notes (optional)", value: $draft.notes)
            }
        case "Budget":
            GroupField(label: "Overall budget · \(draft.currency)", value: $draft.amount)
            GroupAmountChips(currency: draft.currency) { draft.amount = $0.isEmpty ? "" : GroupLive.grouped($0) }
            Text("Plan by category").font(.jakarta(15, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
            GroupSheetMuted(text: "Optional · category targets stay on this sheet")
            ForEach(GroupScreenCatalog.categoryLabels, id: \.self) { cat in
                GroupField(label: cat, value: Binding(get: { draft.budgetTargets[cat] ?? "" }, set: { draft.budgetTargets[cat] = $0 }), placeholder: "0")
            }
        case "Itinerary":
            GroupField(label: "What is it?", value: $draft.title, placeholder: "Sunset at Vagator")
            GroupSelector(label: "Type", value: draft.itemType, icon: draft.itemType) { nested = "type" }
            HStack {
                GroupSelector(label: "When", value: draft.date.isEmpty ? "Choose" : draft.date, icon: "booking") { nested = "date" }
                GroupSelector(label: "Time", value: draft.time, icon: "clock") { nested = "time" }
            }
            GroupSelector(label: "Destination", value: dest.isEmpty ? "Choose" : dest, icon: "place") { nested = "destination" }
            HStack {
                GroupSelector(label: "Assigned to", value: paidBy, icon: "people") { nested = "person" }
                GroupSelector(label: "Status", value: draft.status, icon: "plan") { nested = "status" }
            }
            moreDetails
            if draft.moreOpen { GroupField(label: "Notes (optional)", value: $draft.notes) }
        case "Booking":
            GroupField(label: "What is it?", value: $draft.title, placeholder: "Boutique Villa")
            chipSet("Booking type", GroupScreenCatalog.bookingTypes, draft.bookingType) { draft.bookingType = $0 }
            HStack {
                GroupSelector(label: draft.bookingType == "Hotel" ? "Check-in" : "Travel date", value: draft.date.isEmpty ? "Choose" : draft.date, icon: "booking") { nested = "date" }
                GroupSelector(label: draft.bookingType == "Hotel" ? "Check-out" : "End date (optional)", value: draft.endDate.isEmpty ? "Choose" : draft.endDate, icon: "booking") { nested = "endDate" }
            }
            GroupSelector(label: "Destination", value: dest.isEmpty ? "Choose" : dest, icon: "place") { nested = "destination" }
            GroupField(label: "Booking cost (optional) · \(draft.currency)", value: $draft.amount)
            GroupSelector(label: "Status", value: draft.status.isEmpty ? "Confirmed" : draft.status, icon: "plan") { nested = "status" }
            moreDetails
            if draft.moreOpen {
                GroupField(label: "Confirmation / reference", value: $draft.reference)
                GroupField(label: "Notes (optional)", value: $draft.notes)
                attachmentRow(images: false)
            }
        case "Transport":
            GroupField(label: "What is it?", value: $draft.title, placeholder: "Airport pickup")
            chipSet("Travel mode", GroupScreenCatalog.transportModes, draft.bookingType) { draft.bookingType = $0 }
            HStack {
                GroupField(label: "From", value: $draft.fromLoc, placeholder: "Starting point")
                GroupField(label: "To", value: $draft.toLoc, placeholder: "Destination")
            }
            HStack {
                GroupSelector(label: "When", value: draft.date.isEmpty ? "Choose" : draft.date, icon: "booking") { nested = "date" }
                GroupSelector(label: "Time", value: draft.time, icon: "clock") { nested = "time" }
            }
            moreDetails
            if draft.moreOpen {
                GroupSelector(label: "Traveller", value: paidBy, icon: "people") { nested = "person" }
                GroupSelector(label: "Status", value: draft.status, icon: "plan") { nested = "status" }
                GroupField(label: "Confirmation / reference", value: $draft.reference)
                GroupField(label: "Notes (optional)", value: $draft.notes)
            }
        case "Packing":
            GroupField(label: "What do we need?", value: $draft.title, placeholder: "Sunscreen")
            chipSet("Packing type", GroupScreenCatalog.packingTypes, draft.packingScope) { draft.packingScope = $0 }
            GroupSelector(label: "Assigned to", value: paidBy, icon: "people") { nested = "person" }
            HStack {
                Button("−") { draft.quantity = String(max(1, (Int(draft.quantity) ?? 1) - 1)) }
                GroupField(label: "Quantity", value: $draft.quantity)
                Button("+") { draft.quantity = String((Int(draft.quantity) ?? 1) + 1) }
            }
            chipSet("Packing status", GroupScreenCatalog.packingStatuses, draft.status) { draft.status = $0 }
            moreDetails
            if draft.moreOpen { GroupField(label: "Notes (optional)", value: $draft.notes) }
        case "Save place":
            GroupField(label: "What is it?", value: $draft.title, placeholder: "Beach café")
            chipSet("Place type", GroupScreenCatalog.placeTypes, draft.itemType) { draft.itemType = $0 }
            GroupSelector(label: "Destination", value: dest.isEmpty ? "Choose" : dest, icon: "place") { nested = "destination" }
            chipSet("Status", GroupScreenCatalog.placeStatuses, draft.status.isEmpty ? "Saved" : draft.status) { draft.status = $0 }
            moreDetails
            if draft.moreOpen {
                GroupField(label: "Link / address", value: $draft.link, placeholder: "Optional")
                GroupField(label: "Notes (optional)", value: $draft.notes)
            }
        case "Document":
            GroupField(label: "What is it?", value: $draft.title)
            chipSet("Document type", GroupScreenCatalog.documentTypes, draft.itemType) { draft.itemType = $0 }
            GroupSelector(label: "Traveller", value: paidBy, icon: "people") { nested = "person" }
            GroupField(label: "Reference / confirmation number", value: $draft.reference)
            attachmentRow(images: false)
            moreDetails
            if draft.moreOpen {
                GroupSelector(label: "When", value: draft.date.isEmpty ? "Choose" : draft.date, icon: "booking") { nested = "date" }
                GroupField(label: "Notes (optional)", value: $draft.notes)
            }
        case "Meeting point":
            GroupField(label: "What is it?", value: $draft.title)
            chipSet("Type", GroupScreenCatalog.meetingTypes, draft.itemType) { draft.itemType = $0 }
            GroupField(label: "Phone / contact", value: $draft.contact, placeholder: "Contact information")
            GroupSelector(label: "Destination", value: dest.isEmpty ? "Choose" : dest, icon: "place") { nested = "destination" }
            moreDetails
            if draft.moreOpen { GroupField(label: "Notes (optional)", value: $draft.notes) }
        case "Task":
            GroupField(label: "What is it?", value: $draft.title)
            GroupSelector(label: "Assigned to", value: paidBy, icon: "people") { nested = "person" }
            HStack {
                GroupSelector(label: "Due", value: draft.date.isEmpty ? "Choose" : draft.date, icon: "booking") { nested = "date" }
                GroupSelector(label: "Status", value: draft.status.isEmpty ? "Open" : draft.status, icon: "plan") { nested = "status" }
            }
            moreDetails
            if draft.moreOpen { GroupField(label: "Notes (optional)", value: $draft.notes) }
        case "Poll":
            GroupField(label: "Question", value: $draft.title)
            GroupField(label: "Options (separate by comma)", value: $draft.options, placeholder: "Beach, café, shopping")
            moreDetails
            if draft.moreOpen {
                GroupSelector(label: "When", value: draft.date.isEmpty ? "Choose" : draft.date, icon: "booking") { nested = "date" }
                GroupField(label: "Notes (optional)", value: $draft.notes)
            }
        case "Traveller":
            GroupField(label: "Traveller name", value: $draft.title)
            moreDetails
            if draft.moreOpen { GroupField(label: "Notes (optional)", value: $draft.notes) }
        case "Update":
            GroupField(label: "What is it?", value: $draft.title)
            GroupField(label: "What’s happening?", value: $draft.notes, placeholder: "Tell everyone...")
            GroupSelector(label: "When", value: draft.date.isEmpty ? "Choose" : draft.date, icon: "booking") { nested = "date" }
            moreDetails
            if draft.moreOpen {
                GroupSelector(label: "Destination", value: dest.isEmpty ? "Choose" : dest, icon: "place") { nested = "destination" }
            }
        case "Attendance":
            GroupField(label: "What is it?", value: $draft.title)
            GroupSelector(label: "Traveller", value: paidBy, icon: "people") { nested = "person" }
            chipSet("Attendance", GroupScreenCatalog.attendanceLabels, draft.status.isEmpty ? "Present" : draft.status) { draft.status = $0 }
            GroupSelector(label: "When", value: draft.date.isEmpty ? "Choose" : draft.date, icon: "booking") { nested = "date" }
            moreDetails
            if draft.moreOpen { GroupField(label: "Notes (optional)", value: $draft.notes) }
        case "Memory", "Milestone":
            GroupField(label: "Give it a title", value: $draft.title, placeholder: "A moment worth keeping")
            attachmentRow(images: true)
            HStack {
                GroupSelector(label: "When", value: draft.date.isEmpty ? "Choose" : draft.date, icon: "booking") { nested = "date" }
                GroupSelector(label: "Destination", value: dest.isEmpty ? "Choose" : dest, icon: "place") { nested = "destination" }
            }
            GroupField(label: "A little story (optional)", value: $draft.notes, placeholder: "What made this special?")
        default:
            GroupField(label: "What is it?", value: $draft.title)
        }
    }

    private var moreDetails: some View {
        GroupSelector(label: draft.moreOpen ? "Hide details" : "＋ More details", value: draft.moreOpen ? "Open" : "Optional", icon: "brief") {
            draft.moreOpen.toggle()
        }
    }

    private func chipSet(_ label: String, _ values: [String], _ selected: String, _ onSelect: @escaping (String) -> Void) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.jakarta(12, weight: .medium)).foregroundStyle(UnifiedObsidian.textSecondary)
            ForEach(Array(stride(from: 0, to: values.count, by: 3)), id: \.self) { i in
                HStack {
                    ForEach(values[i..<min(i + 3, values.count)], id: \.self) { value in
                        Button { onSelect(value) } label: {
                            Text(value).font(.jakarta(12)).foregroundStyle(value == selected ? Color(hex: 0x251C3D) : UnifiedObsidian.textPrimary)
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 8)
                                .background(value == selected ? MomentraTokens.group : UnifiedObsidian.control)
                                .overlay(RoundedRectangle(cornerRadius: 12).stroke(UnifiedObsidian.border, lineWidth: 1))
                                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                        }.buttonStyle(.plain)
                    }
                }
            }
        }
        .padding(.vertical, 6)
    }

    private func attachmentRow(images: Bool) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            GroupSelector(label: images ? "Capture or attach (optional)" : "Attachment (optional)", value: draft.attachmentName.isEmpty ? (images ? "Photo or short video" : "PDF / image / text") : draft.attachmentName, icon: "brief") {
                showImporter = true
            }
            if !draft.attachmentName.isEmpty {
                GroupSheetMuted(text: "The attachment was not uploaded. Save keeps the record only.")
            }
        }
        .fileImporter(isPresented: $showImporter, allowedContentTypes: images ? [.image, .movie] : [.pdf, .image, .plainText]) { result in
            if case .success(let url) = result { draft.attachmentName = url.lastPathComponent }
        }
    }

    private var preview: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("Preview").font(.jakarta(15, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
            switch draft.type {
            case "Expense":
                GroupSheetMuted(text: "\(selectedSplits.count) travellers · \(draft.split)")
                ForEach(people.filter { selectedSplits.contains($0.id) }) { row in
                    HStack { Text(row.title).foregroundStyle(UnifiedObsidian.textPrimary); Spacer(); Text(GroupLive.grouped(shareAmount(for: row.id))).foregroundStyle(UnifiedObsidian.textPrimary) }
                }
            case "Contribute": GroupSheetMuted(text: "Group pool records this contribution.")
            case "Settle up": GroupSheetMuted(text: "\(draft.personLabel) → \(draft.toLabel) · settlement does not change trip spending.")
            case "Budget":
                let allocated = draft.budgetTargets.values.reduce(0.0) { $0 + GroupLive.money($1) }
                GroupSheetMuted(text: "Allocated \(GroupLive.grouped(String(allocated))) · unallocated \(GroupLive.grouped(String(GroupLive.money(draft.amount) - allocated)))")
            case "Itinerary": GroupSheetMuted(text: "\(draft.date) · \(draft.time) · \(draft.destination)")
            case "Booking": GroupSheetMuted(text: "\(draft.bookingType) · \(draft.status) · booking cost is not automatically counted as an expense.")
            case "Packing": GroupSheetMuted(text: "\(draft.personLabel) · \(draft.packingScope) × \(draft.quantity)")
            case "Memory", "Milestone": GroupSheetMuted(text: "Private group memory · \(draft.date) · \(draft.destination)")
            default: GroupSheetMuted(text: "\(draft.type) will appear in Moments for this trip.")
            }
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(UnifiedObsidian.control)
        .overlay(RoundedRectangle(cornerRadius: 14).stroke(UnifiedObsidian.border, lineWidth: 1))
        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
    }

    private func shareAmount(for id: String) -> String {
        let amount = GroupLive.money(draft.amount)
        let ids = selectedSplits
        switch draft.split {
        case "Exact": return draft.shareValues[id] ?? "0"
        case "Percentage": return String(amount * GroupLive.money(draft.shareValues[id]) / 100)
        case "Shares":
            let total = max(ids.reduce(0.0) { $0 + GroupLive.money(draft.shareValues[$1]) }, 1)
            return String(amount * GroupLive.money(draft.shareValues[id]) / total)
        default: return String(ids.isEmpty ? 0 : amount / Double(ids.count))
        }
    }

    private func defaultStatus(_ type: String) -> String {
        switch type {
        case "Save place": return "Saved"
        case "Booking": return "Confirmed"
        case "Attendance": return "Present"
        case "Task": return "Open"
        default: return "Planned"
        }
    }

    private func defaultType(_ type: String) -> String {
        switch type {
        case "Itinerary": return "Activity"
        case "Save place": return "Beach"
        case "Document": return "Ticket"
        case "Meeting point": return "Meeting point"
        case "Memory": return "Memory"
        case "Milestone": return "Milestone"
        default: return "Activity"
        }
    }

    private func dateBinding(_ end: Bool) -> Binding<Date> {
        Binding(
            get: {
                let raw = end ? draft.endDate : draft.date
                let fmt = DateFormatter(); fmt.dateFormat = "yyyy-MM-dd"; fmt.timeZone = TimeZone(identifier: "Asia/Kolkata")
                return fmt.date(from: String(raw.prefix(10))) ?? Date()
            },
            set: { value in
                let fmt = DateFormatter(); fmt.dateFormat = "yyyy-MM-dd"; fmt.timeZone = TimeZone(identifier: "Asia/Kolkata")
                let key = fmt.string(from: value)
                if end { draft.endDate = key } else { draft.date = key }
            }
        )
    }

    private var timeBinding: Binding<Date> {
        Binding(
            get: {
                let parts = draft.time.split(separator: ":")
                var comps = Calendar.current.dateComponents([.year, .month, .day], from: Date())
                comps.hour = Int(parts.first ?? "9")
                comps.minute = Int(parts.dropFirst().first ?? "0")
                return Calendar.current.date(from: comps) ?? Date()
            },
            set: { value in
                let hour = Calendar.current.component(.hour, from: value)
                let minute = Calendar.current.component(.minute, from: value)
                draft.time = String(format: "%02d:%02d", hour, minute)
            }
        )
    }
}

struct GroupInviteSheet: View {
    @Binding var code: String
    var preview: String?
    var error: String?
    var minted: String?
    var saving: Bool
    var onPreview: () -> Void
    var onRedeem: () -> Void
    var onMint: () -> Void
    var onClose: () -> Void
    var tripName: String = "Trip"
    var people: [GroupNamedRow] = []
    var returnToSetup: (() -> Void)? = nil
    var onPeople: (() -> Void)? = nil
    @State private var copied = false
    @State private var shareItems: [Any] = []
    @State private var showShare = false
    var body: some View {
        let live = minted ?? (code.isEmpty ? nil : code)
        let shareLink = live.map { "https://momentra.tech\(GroupScreenCatalog.invitePathPrefix)\($0)" }
        GroupSheet(title: "Invite people", scene: "people", returnToSetup: returnToSetup, onClose: onClose) {
            GroupMuted(text: "GROUP · \(tripName)")
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text("YOUR PEOPLE").font(.jakarta(11, weight: .semibold)).foregroundStyle(MomentraTokens.group)
                    Text("Better together").font(.jakarta(20, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                    GroupMuted(text: "Share a link or QR to bring everyone in.")
                }
                Spacer()
                GroupHeroArt(kind: "people", size: 72)
            }
            .padding(14)
            .background(Color(hex: 0x2A2344))
            .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
            VStack(alignment: .leading, spacing: 10) {
                HStack {
                    GroupCatalogueIcon(key: "invite", size: 18)
                    Text("Share invitation link").font(.jakarta(15, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                }
                HStack {
                    Text(shareLink ?? "Mint an invite to share a live /j/ link")
                        .font(.jakarta(12))
                        .foregroundStyle(shareLink == nil ? MomentraTokens.muted : MomentraTokens.text)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(12)
                        .background(UnifiedObsidian.control)
                        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                    Button(copied ? "Copied" : "Copy") {
                        guard let shareLink else { return }
                        UIPasteboard.general.string = shareLink
                        copied = true
                    }
                    .font(.jakarta(13, weight: .semibold))
                    .foregroundStyle(MomentraTokens.inkOnAccent)
                    .padding(12)
                    .background(MomentraTokens.group)
                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                    .disabled(shareLink == nil)
                }
                HStack {
                    ForEach(["Share", "Messages", "WhatsApp"], id: \.self) { label in
                        Button {
                            guard let shareLink else { return }
                            shareItems = ["Join \(tripName) on Momentra: \(shareLink)"]
                            showShare = true
                        } label: {
                            VStack {
                                GroupCatalogueIcon(key: "invite", size: 16)
                                Text(label).font(.jakarta(11)).foregroundStyle(MomentraTokens.text)
                            }
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 10)
                            .background(UnifiedObsidian.control)
                            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                        }
                        .disabled(shareLink == nil)
                    }
                }
                if let live {
                    VStack {
                        GroupMuted(text: "OR SCAN TO JOIN")
                        GroupQrArt(code: live).frame(width: 168, height: 168).padding(12).background(Color.white).clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                        Text(live).font(.jakarta(16, weight: .bold)).foregroundStyle(MomentraTokens.text)
                        GroupMuted(text: shareLink ?? live)
                    }
                    .frame(maxWidth: .infinity)
                } else {
                    GroupMuted(text: "No live /j/ code yet. Mint invite stays an explicit tap. Company /c/ codes are never redeemed here.")
                }
            }
            .padding(14)
            .background(MomentraTokens.card)
            .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    GroupCatalogueIcon(key: "people", size: 18)
                    Text("Active members · \(people.count)").font(.jakarta(15, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                }
                GroupMuted(text: "Owner · Moderator · Member · Viewer. Guest is a participant, not a login role.")
                if let onPeople {
                    MomentraPrimaryButton(title: GroupRoles.peopleTitle, action: onPeople)
                }
                ForEach(Array(people.enumerated()), id: \.element.id) { i, row in
                    HStack {
                        Text(String(row.title.prefix(2)).uppercased())
                            .font(.jakarta(11, weight: .semibold))
                            .foregroundStyle(MomentraTokens.inkOnAccent)
                            .frame(width: 36, height: 36)
                            .background(MomentraTokens.group)
                            .clipShape(Circle())
                        VStack(alignment: .leading) {
                            Text(row.title + (i == 0 ? " · You" : "")).font(.jakarta(14, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                            GroupMuted(text: row.subtitle.isEmpty ? "Member" : row.subtitle)
                        }
                    }
                }
            }
            .padding(14)
            .background(MomentraTokens.card)
            .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
            GroupMuted(text: "Join another group")
            GroupField(label: "Invite code", value: $code, placeholder: "Paste a /j/ code")
            MomentraPrimaryButton(title: "Preview invite", action: onPreview)
            MomentraPrimaryButton(title: saving ? "Joining…" : "Redeem invite", enabled: !saving, action: onRedeem)
            MomentraPrimaryButton(title: "Mint invite", enabled: !saving, action: onMint)
            if let preview { Text(preview).font(.jakarta(13)).foregroundStyle(MomentraTokens.group) }
            if let minted { Text("Invite path \(GroupScreenCatalog.invitePathPrefix)\(minted)").font(.jakarta(13)).foregroundStyle(MomentraTokens.group) }
            if let error { Text(error).font(.jakarta(13)).foregroundStyle(MomentraTokens.group) }
        }
        .sheet(isPresented: $showShare) { GroupShareSheet(items: shareItems) }
    }
}

private struct GroupShareSheet: UIViewControllerRepresentable {
    let items: [Any]
    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: items, applicationActivities: nil)
    }
    func updateUIViewController(_ uiViewController: UIActivityViewController, context: Context) {}
}

struct GroupToolSheet: View {
    let kind: String
    let bundle: GroupTripBundle
    var onClose: () -> Void
    var onQa: (String) -> Void
    var returnToSetup: (() -> Void)? = nil
    var body: some View {
        GroupSheet(title: kind, scene: "travel", returnToSetup: returnToSetup, onClose: onClose) {
            if let fail = failCopy {
                GroupHeroArt(kind: kind.localizedCaseInsensitiveContains("intelligence") ? "plan" : "trip", size: 88)
                GroupMuted(text: fail)
            } else {
                let rows = toolRows
                if rows.isEmpty { GroupMuted(text: "No saved \(kind) records.") }
                ForEach(rows) { row in GroupCard { Text(row.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: row.subtitle.isEmpty ? row.status : row.subtitle) } }
                if kind == "Bookings" { MomentraPrimaryButton(title: "Add booking") { onQa("Booking") } }
                if kind == "Tickets" { MomentraPrimaryButton(title: "Add document") { onQa("Document") } }
                if kind == "Packing" { MomentraPrimaryButton(title: "Add packing") { onQa("Packing") } }
                if kind == "Itinerary" { MomentraPrimaryButton(title: "Add itinerary") { onQa("Itinerary") } }
            }
        }
    }

    private var failCopy: String? {
        if let fail = GroupScreenCatalog.failClosed[kind] { return fail }
        if kind == "Live maps" || kind == "Travel map" { return GroupScreenCatalog.failClosed["Live maps"] }
        if kind == "Live AI" || kind == "Trip intelligence" { return GroupScreenCatalog.failClosed["Live AI"] }
        if kind == "Travel Inbox" { return GroupScreenCatalog.failClosed["Gmail import"] }
        return nil
    }

    private var toolRows: [GroupNamedRow] {
        switch kind {
        case "Bookings", "Tickets", "Document", "Travel wallet": return bundle.bookings
        case "People", "Travellers", "Group check-in": return bundle.participants
        case "Balances": return bundle.settlements
        case "Activity": return bundle.activity
        case "Action center": return bundle.tasks
        case "Group Fund": return bundle.contributions
        case "Packing", "My packing": return bundle.packing
        case "Itinerary": return bundle.planning
        case "Memories": return bundle.memories
        default: return bundle.planning + bundle.bookings + bundle.expenses
        }
    }
}

struct GroupSettingsSheet: View {
    let bundle: GroupTripBundle
    var onClose: () -> Void
    var onOpen: (String) -> Void
    var onChooseAnother: () -> Void = {}
    var body: some View {
        GroupSheet(title: "Trip settings", scene: "travel", onClose: onClose) {
            GroupCard { Text(bundle.selected?.title ?? "Trip").foregroundStyle(MomentraTokens.text); GroupMuted(text: "Trip / Vacation") }
            ForEach(["Trip details", "Category budget", "Manage travellers", "Invite / QR", "Trip tools", GroupMasterCatalog.chooseAnother], id: \.self) { row in
                GroupCard(action: { row == GroupMasterCatalog.chooseAnother ? onChooseAnother() : onOpen(row) }) {
                    HStack { GroupCatalogueIcon(key: row, size: 18); Text(row).foregroundStyle(MomentraTokens.text) }
                }
            }
        }
    }
}

struct GroupStorySheet: View {
    let bundle: GroupTripBundle
    @Binding var index: Int
    var onClose: () -> Void
    @Environment(\.accessibilityReduceMotion) private var reduce
    @State private var paused = false
    var body: some View {
        let frames = storyFrames
        let i = min(max(index, 0), max(frames.count - 1, 0))
        let frame = frames.isEmpty ? ("Trip", "") : frames[i]
        GroupSheet(title: "Our trip", scene: "memory", onClose: onClose) {
            HStack(spacing: 4) {
                ForEach(0..<max(frames.count, 1), id: \.self) { idx in
                    Capsule().fill(idx <= i ? MomentraTokens.group : Color(hex: 0x304D64)).frame(height: 4)
                }
            }
            GroupMuted(text: "PRIVATE GROUP STORY · \(i + 1) / \(max(frames.count, 1))")
            ZStack {
                GroupDestinationScene().frame(height: 180)
                GroupHeroArt(kind: "memory", size: 96)
            }
            .frame(maxWidth: .infinity)
            Text(frame.0).font(.jakarta(22, weight: .semibold)).foregroundStyle(MomentraTokens.text)
            GroupMuted(text: frame.1)
            HStack {
                GroupCard(action: { index = max(i - 1, 0) }) { Text("‹").foregroundStyle(MomentraTokens.text) }
                GroupCard(action: { paused.toggle() }) { Text(paused ? "▶ Play" : "❚❚ Pause").foregroundStyle(MomentraTokens.text) }
                GroupCard(action: { index = min(i + 1, max(frames.count - 1, 0)) }) { Text("›").foregroundStyle(MomentraTokens.text) }
            }
            GroupMuted(text: "Saved privately in Memory. Story playback stays on this trip.")
        }
        .onReceive(Timer.publish(every: 5, on: .main, in: .common).autoconnect()) { _ in
            guard !reduce, !paused, frames.count > 1 else { return }
            index = min(i + 1, max(frames.count - 1, 0))
        }
    }

    private var storyFrames: [(String, String)] {
        var frames = [(bundle.selected?.title ?? "Trip", "\(bundle.participants.count) travellers · \(bundle.memories.count) memories")]
        frames += bundle.planning.map { ($0.title, $0.subtitle) }
        frames += bundle.memories.map { ($0.title, $0.subtitle) }
        if !bundle.story.isEmpty { frames.append(("Saved story", "GET /v1/moments/:id/story")) }
        return frames
    }
}
