# Trading Quick Adds Redesign Implementation Plan

**Date**: 2026-11-29  
**Target**: iOS, Android (Kotlin), Backend (TypeScript)  
**Branch**: feat/business-v4-greenfield  

## Overview

This plan implements TRADING quick adds redesign across all platforms, focusing on:
1. Support & Management hub organization
2. Chip reordering for logical flows
3. Field visibility based on payment/delivery status
4. Data prefill from linked records

---

## 1. SUPPORT & MANAGEMENT - Separate suppliers and buyers

### Files to Modify:

**iOS (`momentra/Shell/BusinessActive/DistributionQuickAddCopy.swift`)**
- Add `suppliersHubTitle()` and `buyersHubTitle()` functions
- Separate SUPPLIERS and BUYERS hub tiles from combined `VENDORS_CREATORS`

**Android (`apk/app/src/main/java/com/example/momentra/ui/shell/business/distribution/DistributionQuickAdds.kt`)**
- Update `DistributionSheet` enum to handle separate supplier/buyer modes
- Add `suppliersQuickAddCode()` and `buyersQuickAddCode()` mappings

**Backend (`backend/typescript/src/modules/business/operating-catalog.ts`)**
- In `ownBusinessQuickAddHub()`:
  - Replace `{ code: 'VENDORS_CREATORS', label: 'Vendors & creators', ... }` with:
    - `{ code: 'SUPPLIERS', label: 'Suppliers', kind: 'NAV', chromeOnly: true }`
    - `{ code: 'BUYERS', label: 'Buyers', kind: 'NAV', chromeOnly: true }`

---

## 2. Order - Commitment amount & Delivery removal

### Files to Modify:

**iOS (`TradingCaptureLayouts.swift`)**
- Remove `field("Delivery", text: $draft.title)` from `orderBody` when `isDistribution`
- Keep commitment amount validation (keep below unit price chip)

**Android (`OperatingQuickSheet.kt`)**
- Update `ORDER` mode handler in `modeBody`
- Remove delivery field
- Add validation: commitment < unit price (client-side in `opsQaValidationInput`)

**Backend (`router.ts` + `operating-service.ts`)**
- Add validation schema: commitment_amount < unit_price
- Error message: "Commitment amount must be below unit price."

---

## 3. Sale - Chip reordering (Open orders at top)

### Current Order (iOS `saleBody`):
```
Entry mode chips → Itemized/Quick amount → Open orders link → Amount → 
Channel → Customer → Sale date → Payment chips → Amount now (Part paid) → 
Due date (Pay later) → Open orders → Delivery status → More details
```

### New Order:
```
Entry mode chips → Open orders link → Itemized/Quick amount → 
Amount → Channel → Customer → Sale date → Payment chips → 
Amount now (Part paid) → Due date (Pay later) → Delivery status → More details
```

### Files to Modify:

**iOS** - `TradingCaptureLayouts.swift`
- Line ~454-509: Reorder `saleBody` view builder

**Android** - `OperatingQuickSheet.kt`
- Line ~439-491: Reorder SALE mode in `modeBody`

---

## 4. Purchase - Follow sale structure with GST

### Current Order:
```
Entry mode → Amount → Title → Supplier → Date → Payment → Receipt state → GST → Ownership
```

### New Order:
```
Entry mode → Open purchase orders → Amount → Supplier state (INTRA/INTER) → 
GST supply section → Supplier → Date → Payment → Receipt state → Ownership
```

### Key Changes:

1. **Remove "Title" chip** - Not needed for purchase quick add
2. **Add supplier state selection** - Inside/Outside your state
3. **Add Open purchase orders** - At top, like Open orders in Sale
4. **GST supply section** - Must include INTRA/INTER selection before GST rate
5. **Payment state behavior**:
   - "Pay later" → Show due date
   - "Part paid" → Show amount now, customer, due date

### Files to Modify:

**iOS** - `TradingCaptureLayouts.swift`
- `purchaseBody` (line ~511-538)
- Add `supplyChoice` field to `TradingCaptureDraft`
- Update validation to require supplyChoice for GST

**Android** - `OperatingQuickSheet.kt`
- `purchaseBody` Composable
- Add `supplyChoice` state to `CaptureForm`

**Backend** - `operating-trading-contract.ts`
- Add delivery state validation
- Update contract schema for purchase orders

---

## 5. Record Collection - Chip reordering & auto-propose

### New Order:
```
Open invoices → Collection amount → Amount now → Customer → Date → Method → Reference → More details
```

### Key Changes:
1. Move "Open invoices" to top
2. Auto-propose remaining amount from linked invoice
3. Amount field prefilled with remaining balance

### Files to Modify:

**iOS** - `TradingCaptureLayouts.swift`
- `collectionBody` (line ~541-556)

**Android** - `OperatingQuickSheet.kt`
- `collectionBody` Composable

**Backend** - API reads remaining amount from `paymentReadiness` source

---

## 6. Record Payment - Chip reordering & auto-propose

### New Order:
```
Open payables → Payment amount → Document amount → Supplier/payee → Date → Method → Reference → More details
```

### Key Changes:
1. Move "Open payables" to top
2. Auto-propose remaining amount from linked payable
3. Payee selection shows only custom entries

### Files to Modify:

**iOS** - `TradingCaptureLayouts.swift`
- `paymentBody` (line ~558-574)

**Android** - `OperatingQuickSheet.kt`
- `paymentBody` Composable

---

## 7. Record Expense - Payee filtering

### Key Changes:
1. Remove supplier/buyer from PAYEE picker
2. Show only custom entries in payee selection
3. Enable payee field only when payment state is "Part paid" or "Pay later"
4. Payment chips for SPEND: "Paid", "Part paid", "Pay later"

### Files to Modify:

**iOS** - `TradingCaptureLayouts.swift`
- `spendBody` (line ~576-604)
- Update `lovField("Payee", ...)` to filter by kind

**Android** - `OperatingQuickSheet.kt`
- `spendBody` Composable
- Update `SupplyPicker` for expense payee

---

## 8. Stock Update/Add/Reduce - Chip reordering

### Current Order:
```
Action chips (Set/Add/Reduce/Transfer) → Quantity → Title → Item/SKU → UOM → Location → Reason → Stock quantity → Date → More details
```

### New Order:
```
Action chips → Item → UOM → Quantity → Date → Reason → Location → More details
```

### Key Changes:
1. Move "Item" to top
2. Put quantity below UOM
3. Remove "Title" chip
4. Remove "stock quantity" (quantity field serves this)

### Files to Modify:

**iOS** - `TradingCaptureLayouts.swift`
- `stockBody` (line ~608-647)

**Android** - `OperatingQuickSheet.kt`
- `stockBody` Composable

---

## 9. Delivery - Sale/Purchase source chips

### New Order (iOS `shipmentBody`):
```
For Outgoing:
  Sale source (shows only sale orders) → Quantity → Title → Delivery status → Date → Carrier → UOM → Note → More details

For Incoming:
  Purchase source (shows only purchase orders) → Quantity → Title → Delivery status → Date → Carrier → UOM → Note → More details
```

### Key Changes:
1. Add "Sale source" chip for outgoing delivery
2. Add "Purchase source" chip for incoming delivery
3. Source picker filters by order type

### Files to Modify:

**iOS** - `TradingCaptureLayouts.swift`
- `shipmentBody` (line ~667-714)

**Android** - `OperatingQuickSheet.kt`
- `shipmentBody` Composable

---

## Implementation Order

1. **Backend first**: API schemas and validation
2. **iOS**: SwiftUI implementation
3. **Android**: Kotlin/Jetpack Compose implementation
4. **Tests**: Update both iOS and Android tests

## Testing Checklist

- [ ] Order creation with commitment validation
- [ ] Sale quick add with reordered chips
- [ ] Purchase with supplier state selection
- [ ] Collection from open invoices
- [ ] Payment from open payables
- [ ] Expense with payee filtering
- [ ] Stock updates with chip reordering
- [ ] Delivery with source filtering