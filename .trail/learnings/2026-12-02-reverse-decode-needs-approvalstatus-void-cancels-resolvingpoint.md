---
title: Reverse decode needs approvalStatus; void cancels ORDER
author: Resolvingpoint-dot
date: 2026-12-02
branch: feat/business-v4-greenfield
cost: { minutes: 12, tokens: 37880 }
id: l-c445fd7a
scope: repo
status: active
src: agent
---

## Decided
- PATCH revise/void must return `approvalStatus` (same shape as POST) so iOS `RecordOperatingEventResult` can decode; make client field optional as belt-and-suspenders.
- Voiding ORDER/CUSTOMER_ORDER/SHIPMENT/DELIVERY sets contract status CANCELLED and catalog/trading `effective()` treats `activityStatus=CANCELLED` as dead.
- Business pull-to-refresh: Android `BusinessPullToRefreshBox` bumps `OperatingChromeState.refresh`; iOS hub uses `.refreshable { await reload() }`.
Record Purchase / Sale product pick resolves HSN+GST from same-name catalogue MASTER when the id-matched projection EVENT row has sell/MRP but empty tax. Edit of ORDER / PURCHASE_ORDER / CUSTOMER_ORDER seeds orderSide (Supplier vs Customer) and entryMode/lines so purchase-side orders do not open as Customer order.

## Tried and ruled out
- Treating "Couldn't update" as only a ledger BLOCKED_SETTLED issue — iOS failed on successful 200 responses because `approvalStatus` was missing from revise payload.
Returning the first priced byId master for prefill — that preferred EVENT duplicates without HSN and left the HSN field blank on itemized purchase.

## Watch out
- Settled sales with allocations still 409 with "Settled financial events cannot be rewritten"; reverse unpaid/unsettled rows and commitments.
PRODUCT LOV must keep form.catalogueMasters in sync with tableMasters after listMasters; otherwise applyLov resolve can still miss tax fields before merge finishes.
