import SwiftUI

/// Manufacturing Catalogue extras on the Create / Edit SKU form: kind (SKU · Product · Material ·
/// Consumable), reorder point / minimum stock, and the BOM / recipe editor on SKU / PRODUCT
/// (`payload.bom[]`, picked from MATERIAL / CONSUMABLE masters). Stored in
/// `operating_master.payload` — no migration. APK twin: `ManufacturingMasterExtras.kt`.
struct ManufacturingMasterExtrasCard: View {
    let palette: OperatingMasterPalette
    @Binding var kind: String
    let kindEditable: Bool
    @Binding var reorderPoint: String
    @Binding var minStock: String
    @Binding var bom: [ManufacturingBomLine]
    let materials: [OperatingMasterPayload]
    let errors: [String: String]

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Manufacturing")
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(palette.accentColor)
            label("Kind")
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 6) {
                    ForEach(ManufacturingP1.masterKinds, id: \.self) { option in
                        let on = kind == option
                        Button {
                            if kindEditable { kind = option }
                        } label: {
                            Text(ManufacturingP1.kindLabel(option))
                                .font(.system(size: 12, weight: .semibold))
                                .foregroundStyle(on ? palette.onAccent : palette.inkColor)
                                .padding(.horizontal, 10)
                                .padding(.vertical, 7)
                                .background(on ? palette.accentColor : palette.insetColor)
                                .clipShape(RoundedRectangle(cornerRadius: 10))
                                .overlay(RoundedRectangle(cornerRadius: 10).stroke(on ? palette.accentColor : palette.borderColor, lineWidth: 1))
                        }
                        .buttonStyle(.plain)
                        .disabled(!kindEditable && !on)
                    }
                }
            }
            HStack(alignment: .top, spacing: 8) {
                VStack(alignment: .leading, spacing: 4) {
                    label("Reorder point")
                    input("Optional", text: $reorderPoint)
                    error(ManufacturingP1.fieldReorderPoint)
                }
                VStack(alignment: .leading, spacing: 4) {
                    label("Minimum stock")
                    input("Optional", text: $minStock)
                    error(ManufacturingP1.fieldMinStock)
                }
            }
            Text("Low-stock alerts fire when on-hand drops to the reorder point (critical at minimum stock).")
                .font(.system(size: 11))
                .foregroundStyle(palette.bodyColor)
            if ManufacturingP1.bomKinds.contains(kind.uppercased()) {
                bomEditor
            }
        }
        .padding(14)
        .background(palette.surfaceColor)
        .clipShape(RoundedRectangle(cornerRadius: 16))
        .overlay(RoundedRectangle(cornerRadius: 16).stroke(palette.borderColor, lineWidth: 1))
    }

    @ViewBuilder
    private var bomEditor: some View {
        label("BOM / recipe (per 1 unit)")
        if materials.isEmpty {
            Text("Add Material or Consumable masters first, then pick them here.")
                .font(.system(size: 11)).foregroundStyle(palette.bodyColor)
        }
        ForEach(bom.indices, id: \.self) { index in
            HStack(spacing: 8) {
                Text(bom[index].materialName.isEmpty ? "Pick a material" : bom[index].materialName)
                    .font(.system(size: 13))
                    .foregroundStyle(palette.inkColor)
                    .frame(maxWidth: .infinity, alignment: .leading)
                input("Qty", text: qtyBinding(index)).frame(width: 80)
                Text(bom[index].unit ?? "")
                    .font(.system(size: 12)).foregroundStyle(palette.bodyColor)
                    .frame(width: 40, alignment: .leading)
                Button {
                    if bom.indices.contains(index) { bom.remove(at: index) }
                } label: {
                    Image(systemName: "xmark.circle").foregroundStyle(palette.bodyColor)
                }
                .buttonStyle(.plain)
            }
        }
        let used = Set(bom.map(\.materialMasterId))
        let available = materials.filter { !used.contains($0.id) }
        if !available.isEmpty {
            Menu {
                ForEach(available) { m in
                    Button(m.name) {
                        bom.append(ManufacturingBomLine(materialMasterId: m.id, materialName: m.name, qtyPerUnit: "", unit: m.unit))
                    }
                }
            } label: {
                Text("+ Material / consumable")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(palette.accentColor)
            }
        }
        error(ManufacturingP1.fieldBom)
        Text("A BOM pre-fills consumption on a detailed batch (qty per unit × output). It never consumes stock by itself.")
            .font(.system(size: 11))
            .foregroundStyle(palette.bodyColor)
    }

    private func qtyBinding(_ index: Int) -> Binding<String> {
        Binding(
            get: { bom.indices.contains(index) ? bom[index].qtyPerUnit : "" },
            set: { if bom.indices.contains(index) { bom[index].qtyPerUnit = $0 } }
        )
    }

    private func label(_ text: String) -> some View {
        Text(text).font(.system(size: 12)).foregroundStyle(palette.bodyColor)
    }

    @ViewBuilder
    private func error(_ key: String) -> some View {
        if let message = errors[key], !message.isEmpty {
            Text(message).font(.system(size: 11)).foregroundStyle(ManufacturingPalette.negative)
        }
    }

    private func input(_ placeholder: String, text: Binding<String>) -> some View {
        TextField(placeholder, text: text)
            .keyboardType(.decimalPad)
            .font(.system(size: 14))
            .foregroundStyle(palette.inkColor)
            .padding(.horizontal, 10)
            .padding(.vertical, 9)
            .background(palette.insetColor)
            .clipShape(RoundedRectangle(cornerRadius: 10))
            .overlay(RoundedRectangle(cornerRadius: 10).stroke(palette.borderColor, lineWidth: 1))
    }
}
