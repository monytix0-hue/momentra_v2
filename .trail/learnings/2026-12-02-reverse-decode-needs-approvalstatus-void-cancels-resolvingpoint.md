---
title: Reverse decode needs approvalStatus; void cancels ORDER
author: Resolvingpoint-dot
date: 2026-12-02
branch: feat/business-v4-greenfield
cost: { minutes: 41, tokens: 43927 }
id: l-c445fd7a
scope: repo
status: active
src: agent
touches:
  - apk/app/src/main/java/com/example/momentra/ui/shell/business/shared/OperatingChromeSheets.kt
  - momentra/momentra/Shell/BusinessOperating/OperatingMomentHubView.swift
  - momentra/momentra/Shell/BusinessOperating/TradingCaptureLayouts.swift
  - apk/app/src/main/java/com/example/momentra/data/api/Dto.kt
  - apk/app/src/main/java/com/example/momentra/ui/shell/business/shared/BusinessPullToRefresh.kt
  - apk/app/src/main/java/com/example/momentra/ui/shell/business/shared/OperatingChromeState.kt
  - apk/app/src/main/java/com/example/momentra/ui/shell/business/shared/OperatingMomentScreens.kt
  - apk/app/src/main/java/com/example/momentra/ui/shell/business/shared/OperatingQuickSheet.kt
  - apk/app/src/test/java/com/example/momentra/ui/shell/business/shared/OperatingLovCatalogTest.kt
  - backend/typescript/src/modules/business/operating-catalog.ts
---

## Decided
- PATCH revise/void must return `approvalStatus` (same shape as POST) so iOS `RecordOperatingEventResult` can decode; make client field optional as belt-and-suspenders.
- Voiding ORDER/CUSTOMER_ORDER/SHIPMENT/DELIVERY sets contract status CANCELLED and catalog/trading `effective()` treats `activityStatus=CANCELLED` as dead.
- Business pull-to-refresh: Android `BusinessPullToRefreshBox` bumps `OperatingChromeState.refresh`; iOS hub uses `.refreshable { await reload() }`.
Record Purchase / Sale product pick resolves HSN+GST from same-name catalogue MASTER when the id-matched projection EVENT row has sell/MRP but empty tax. Edit of ORDER / PURCHASE_ORDER / CUSTOMER_ORDER seeds orderSide (Supplier vs Customer) and entryMode/lines so purchase-side orders do not open as Customer order.
When an HSN is set on a product/master, it must be exactly 8 digits so GST can use a precise tariff line. Blank remains allowed. Lookup note and UI placeholders say "8 digits"; chapter/heading typeahead picks pad to 8 with trailing zeros; common helper codes in operating-hsn.ts are stored as 8-digit (heading + 0000).

## Tried and ruled out
- Treating "Couldn't update" as only a ledger BLOCKED_SETTLED issue — iOS failed on successful 200 responses because `approvalStatus` was missing from revise payload.
Returning the first priced byId master for prefill — that preferred EVENT duplicates without HSN and left the HSN field blank on itemized purchase.
Keeping 2/4/6/8 validation — shorter codes only resolve chapter-level rates and operators thought those were precise.

## Watch out
- Settled sales with allocations still 409 with "Settled financial events cannot be rewritten"; reverse unpaid/unsettled rows and commitments.
PRODUCT LOV must keep form.catalogueMasters in sync with tableMasters after listMasters; otherwise applyLov resolve can still miss tax fields before merge finishes.
Existing masters saved with 4/6-digit HSN will fail PATCH until padded to 8. Rate lookup still falls back to 4- then 2-digit prefixes when the exact 8-digit line is missing from the helper table.

## In the code
- backend/typescript/src/modules/business/operating-hsn.ts — isValidHsnCode, toEightDigitHsn, searchHsn, hsnEntry, HSN_FORMAT_MESSAGE, HSN_LOOKUP_NOTE
- backend/typescript/src/modules/business/operating-masters.ts — hsnSchema
- CreateSkuForm / OperatingMastersSheet / TradingMastersSheetHost / TradingCaptureLayouts — 8-digit placeholders and pad-on-pick
