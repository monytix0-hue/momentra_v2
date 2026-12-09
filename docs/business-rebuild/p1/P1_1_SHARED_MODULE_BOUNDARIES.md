# P1.1 Shared Module Boundaries

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36`  
**Rule:** One finance engine and one inventory engine across industries. Industry packs extend; they do not fork ledgers.

## Shared modules

| Module | Responsibility | Must not |
|---|---|---|
| Company and access | Company tenancy, membership, invites (`/c/` future), multi-company UX | Mix with Group `/j/` invites |
| Moment lifecycle | Create/activate/complete/reopen/archive; type selection | Auto-enable legacy BUSINESS domainCode |
| Guided setup | Draft setup steps, activation idempotency | Treat role preview as grants |
| Catalogue and categories | Product/SKU/material taxonomy, version snapshots | Duplicate SKUs on Connected share |
| Units and conversions | Base/sale/purchase UOM, conversions | Aggregate incompatible units |
| Parties and relationships | Customers, suppliers, principals, vendors, clients | Fabricate walk-in parties |
| Locations | Location masters and scoped access | Infer stock at other locations |
| Finance | Sale/purchase/expense/AR/AP/settlement/credits | Repost source on settlement; invent zeros |
| Taxation | Conditional GST snapshots, inclusive/exclusive | Apply GST to settlement/stock/dispatch |
| Inventory | On hand, reserved, transit, available, adjustments | Negative stock without policy; amount-only → qty |
| Orders and fulfilment | Commitments; ordered/invoiced/moved independence | Invoice implying dispatch |
| Connected Moments and transfers | Share/request/transfer state machine | Automatic revenue on transfer |
| Plans and targets | Versioned effective-dated targets/budgets | Implicit ledger posting |
| Approvals | Maker-checker, thresholds | Self-approval |
| Activity and evidence | Issues, updates, reflections | Implicit money |
| Media and attachments | Uploads, creative binaries | Inherit approval on new version |
| Drafts | Client/server draft retention | False success on conflict |
| Analytics | Pulse/Moments/Life/Memory projections | Invent trends/margin without sources |
| Memory and Stories | Historical narratives, story snapshots | Fabricate financial success (P0 lesson) |

## Industry extension packages

| Package | Extends | Boundary |
|---|---|---|
| Trading distribution | Principals, dealer network widgets, ownership/consignment tags | Settlement policy for consignment **PRODUCT_APPROVAL_REQUIRED** |
| Manufacturing production | BOM, plans, runs, QC, pack, rework, job work, custody, costing | Custody ≠ owned inventory; costing allocation open |
| Retail counter | Fast Sell, split tender, unified stock hub | FORBIDDEN new orders/PO/fulfil routes |
| Marketing campaigns | Activities, creative, calendar, bookings, client billing, results | Own FORBIDDEN client invoice/collect; attributed ≠ accounting |

## Cross-cutting constraints

- Commands use platform `runCommand` + idempotency + outbox.
- Governance asserts company + Moment + location + capability grants.
- OpenAPI remains design-time until cutover; P0 UNAVAILABLE stays until P1.x implements.


## P1.1A boundary locks

| Module | Lock |
|---|---|
| Taxation | Shared country-aware engine; amount-only incompleteness; India first |
| Inventory | Ownership tags; negative hard block; same-company CM; retail reservation handover |
| Manufacturing | Manual overhead; ownership matrix; plan warn / execute enforce |
| Approvals | Configurable thresholds; integrity validations non-bypassable |
| Finance | Manual FX snapshots; no cross-currency settlement until ENG-P13-03 |
