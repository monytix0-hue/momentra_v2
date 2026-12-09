# P1.3 Engineering Decision Review

**Source:** `P1_2_OPEN_ENGINEERING_DECISIONS.md` (10 IDs preserved).  
Recommendations below are **not** additional product approvals.

### ENG-P13-01 — Inventory valuation method

- **Classification:** ENGINEERING_ACCOUNTING_REVIEW
- **Status:** RECOMMENDED_NOT_APPROVED
- **Question:** Which inventory valuation method is authoritative for Phase 1 COGS and stock carrying value: perpetual FIFO, weighted average, or another method?
- **Affected commands:** RecordPurchase, ReceiveGoods, RecordSale, FastSellCheckout, CompleteHandover, RecordMaterialConsumption, RecordProductionOutputs, ReleaseAcceptedOutput, DispatchTransfer, ReceiveTransfer, ReturnGoods, AdjustStock…
- **Affected entities:** StockLedgerEntry, OpeningStock, ProductionCostAllocation, ManualOverheadAllocation, SaleInvoice, PurchaseInvoice
- **Alternatives:** A: Perpetual FIFO with explicit cost layers (recommended) | B: Moving weighted average | C: Periodic valuation only (no perpetual COGS)
- **Recommended policy:** A — perpetual FIFO with explicit cost layers; incomplete cost marked UNKNOWN_COST (never fabricated zero).
- **Integrity:** Layer quantity conservation; COGS must reconcile to consumed layers; custody excluded from company valuation.
- **Performance:** Layer consume requires ordered FOR UPDATE of open layers; index (company, product, location, received_at).
- **Migration:** Create cost_layer + cost_consumption tables; valuation_method gated until approved.
- **Acceptance:** DB-ATC-FIFO-* contracts remain PROPOSED until approved; physical movement tests independent.
- **Product/accounting approval required:** YES
- **Blocks physical schema:** NO — schema accommodates gated behavior
### ENG-P13-02 — Multi-output / by-product cost split

- **Classification:** ENGINEERING_ACCOUNTING_REVIEW
- **Status:** RECOMMENDED_NOT_APPROVED
- **Question:** How are joint costs split across finished goods, by-products, and scrap when a production run yields multiple outputs?
- **Affected commands:** RecordProductionOutputs, ReleaseAcceptedOutput, AllocateEligibleProductionCost, RecordRework
- **Affected entities:** ProductionRun, ProductionCostAllocation, QcLotDisposition
- **Alternatives:** A: Explicit operator allocation weights per output line (recommended Phase 1) | B: Fixed BOM ratio allocation | C: Scrap/by-product at NRV with residual to primary (deferred)
- **Recommended policy:** A — require explicit allocation weights summing to 1.0 when >1 valued output; reject silent equal-split when policy unset; scrap may be zero-valued with reason code.
- **Integrity:** Sum of allocated cost = eligible production cost pool; no double allocation.
- **Performance:** Small write set; constraint on weight sum.
- **Migration:** production_output_cost_allocation table with check sum weights.
- **Acceptance:** Over-allocation and missing-policy rejection cases.
- **Product/accounting approval required:** YES
- **Blocks physical schema:** NO — schema accommodates gated behavior
### ENG-P13-03 — Cross-currency settlement and FX differences

- **Classification:** PRODUCT_OR_ACCOUNTING_REQUIRED
- **Status:** RECOMMENDED_NOT_APPROVED
- **Question:** When may settlements occur in a currency different from the obligation, and how are realized/unrealized FX differences posted?
- **Affected commands:** CollectMoney, PaySomeone, AllocateAdvance, RecordRefund, CaptureFxSnapshot
- **Affected entities:** CollectionAllocation, PaymentAllocation, FxRateSnapshot, SaleInvoice, PurchaseInvoice
- **Alternatives:** A: Hard-block cross-currency settlement (Phase 1) — recommended | B: Allow with realized FX difference accounts (needs chart + policy) | C: Store only; no journal FX difference (rejected — incomplete)
- **Recommended policy:** A — D-10 manual FX snapshot on foreign-currency posting; same-currency settlement only; cross-currency settlement rejected until accounting contract approved. Do not invent FX difference behavior.
- **Integrity:** Obligation currency must equal settlement currency; journal base amounts use immutable FX snapshot.
- **Performance:** Negligible.
- **Migration:** CHECK / trigger reject mismatched currencies; fx_snapshot_id required when txn ≠ base.
- **Acceptance:** AT-18, AT-19 mapped; realized FX tests deferred.
- **Product/accounting approval required:** YES
- **Blocks physical schema:** NO — schema accommodates gated behavior
### ENG-P13-04 — Certified India GST / filing claims

- **Classification:** STATUTORY_REVIEW
- **Status:** RECOMMENDED_NOT_APPROVED
- **Question:** Which India GST treatments, ITC, and filing outputs may be claimed as statutory-ready versus operational tax snapshots?
- **Affected commands:** RecordSale, RecordPurchase, RecordCredit, ResolveIncompleteTaxClassification, ConfigureTaxProfile
- **Affected entities:** TaxConfiguration, TaxClassificationState, TaxJurisdictionConfig, SaleInvoice, PurchaseInvoice
- **Alternatives:** A: Operational tax snapshots only; no filing/ITC claims (recommended Phase 1) | B: Certified GSTR-ready exports after statutory review
- **Recommended policy:** A — CGST/SGST/IGST components as first adapter; fail closed on unsupported; no statutory liability/ITC/filing readiness claims without review.
- **Integrity:** Immutable tax snapshots; incomplete ≠ zero tax.
- **Performance:** Snapshot JSONB + component lines.
- **Migration:** tax_* tables in biz; no dependency on filing tables.
- **Acceptance:** Incomplete tax and snapshot immutability tests; filing tests deferred.
- **Product/accounting approval required:** YES
- **Blocks physical schema:** NO — schema accommodates gated behavior
### ENG-P13-05 — Transfer tax across registrations

- **Classification:** STATUTORY_REVIEW
- **Status:** RECOMMENDED_NOT_APPROVED
- **Question:** What tax treatment applies when stock moves across GST registrations / locations within the same company?
- **Affected commands:** InitiateTransfer, DispatchTransfer, ReceiveTransfer, ApproveStockRequest
- **Affected entities:** ConnectedTransfer, TaxJurisdictionConfig, Location
- **Alternatives:** A: Block transfers that cross mismatched tax registrations until policy approved (recommended) | B: Auto stock-transfer invoice (GST) — needs statutory review | C: Ignore tax on internal transfers (rejected when registrations differ)
- **Recommended policy:** A — D-08 same-company CM transfers without artificial revenue; if registration mismatch, fail closed (unsupported statutory).
- **Integrity:** No artificial sale/purchase; conservation of stock; tax path gated.
- **Performance:** Registration compare on transfer validate.
- **Migration:** location.tax_registration_id; transfer eligibility check.
- **Acceptance:** AT-16, AT-28.
- **Product/accounting approval required:** YES
- **Blocks physical schema:** NO — schema accommodates gated behavior
### ENG-P13-06 — Legacy Standard/MTO quote migration

- **Classification:** DATA_MIGRATION_REQUIRED
- **Status:** RECOMMENDED_ENGINEERING
- **Question:** How are legacy Standard and MTO quotations mapped into new Quotation versions without inventing financial postings?
- **Affected commands:** CreateQuotation, IssueQuotation, ConvertQuotation, RecoverLegacyRetailFulfilment
- **Affected entities:** Quotation, RetailSourceRecovery, CustomerOrder
- **Alternatives:** A: Read-only legacy bridge + explicit import job with lineage (recommended) | B: Big-bang rewrite into biz.quotation | C: Leave unmigrated indefinitely (ops risk)
- **Recommended policy:** A — preserve legacy rows; optional controlled import into biz with source_legacy_id; no auto journal.
- **Integrity:** No duplicate conversion; lineage required for retail recovery (D-17).
- **Performance:** Batch import offline.
- **Migration:** Stage after core biz tables; mapping table legacy_quote_map.
- **Acceptance:** Import idempotency; AT-27 lineage.
- **Product/accounting approval required:** NO
- **Blocks physical schema:** NO — schema accommodates gated behavior
### ENG-P13-07 — Commission / consignment settlement

- **Classification:** DEFERRED_FEATURE
- **Status:** DEFERRED
- **Question:** When and how are commission and consignment settlements modeled relative to ownership and revenue?
- **Affected commands:** —
- **Affected entities:** Party, PrincipalRelationship, StockOwnershipTag
- **Alternatives:** Defer until product pack approved | Partial ownership tags only without settlement
- **Recommended policy:** Defer settlement commands; ownership tags may exist; no commission posting templates in Phase 1.
- **Integrity:** Prevents inventing revenue splits.
- **Performance:** N/A
- **Migration:** No tables required beyond ownership tags.
- **Acceptance:** N/A deferred.
- **Product/accounting approval required:** YES
- **Blocks physical schema:** NO — schema accommodates gated behavior
### ENG-P12-01 — ErrorCode expansion vs details.reasonCode

- **Classification:** ENGINEERING
- **Status:** RESOLVED_ENGINEERING
- **Question:** Should P1.2 logical errors become first-class ErrorCode enum values or remain reasonCode under VALIDATION_FAILED/CONFLICT?
- **Affected commands:** CreateCompany, UpdateCompanySettings, InviteCompanyMember, RedeemCompanyInvite, AssignMomentRole, ConfigureApprovalPolicy, RevokeAccess, CreateMomentSetupDraft, UpdateMomentSetup, ConfigureMomentCapabilities, ActivateMoment, UpdateAuthorizedMomentSettings…
- **Affected entities:** —
- **Alternatives:** A: Keep ErrorCode small; put business codes in details.reasonCode (recommended) | B: Expand ErrorCode enum for every logical code
- **Recommended policy:** A — aligns with existing platform/errors.ts; reasonCode registry in P1.2 error-registry.json.
- **Integrity:** Stable client contracts via reasonCode.
- **Performance:** N/A
- **Migration:** None.
- **Acceptance:** Error envelope tests.
- **Product/accounting approval required:** NO
- **Blocks physical schema:** NO — schema accommodates gated behavior
### ENG-P12-02 — FastSellCheckout subcommand visibility

- **Classification:** ENGINEERING
- **Status:** RESOLVED_ENGINEERING
- **Question:** Are FastSell internal steps separate public commands or private orchestration steps?
- **Affected commands:** FastSellCheckout, RecordSale, CompleteHandover, ReserveStock
- **Affected entities:** SaleInvoice, StockReservation, PendingHandoverIssue
- **Alternatives:** A: Single orchestration command; shared services private (recommended) | B: Expose subcommands publicly
- **Recommended policy:** A — matches P1.2 orchestration kind; UI maps to FastSellCheckout only.
- **Integrity:** One idempotency key for atomic checkout.
- **Performance:** Single TX.
- **Migration:** No extra tables.
- **Acceptance:** AT-3,4,6,7.
- **Product/accounting approval required:** NO
- **Blocks physical schema:** NO — schema accommodates gated behavior
### ENG-P12-03 — Media booking / client funding extended semantics

- **Classification:** ENGINEERING
- **Status:** RESOLVED_WITH_GATED_SEMANTICS
- **Question:** What financial postings (if any) do media booking and client funding create before full product policy exists?
- **Affected commands:** RecordCampaignSpend, RecordClientInvoice, RecordClientCollection
- **Affected entities:** MediaBooking, ClientFundingReceipt, ClientInvoice, CampaignSpend
- **Alternatives:** A: Persist operational records only; commercial posting via shared RecordExpense/RecordClientInvoice when explicitly invoked (recommended) | B: Auto-post from booking/funding (rejected — invents policy)
- **Recommended policy:** A — media_booking and client_funding_receipt are operational; Own Campaign blocks client invoice/collection (D-01 marketing).
- **Integrity:** No duplicate campaign ledger.
- **Performance:** N/A
- **Migration:** Tables without forced journal FKs.
- **Acceptance:** AT-20,21; funding auto-post tests absent.
- **Product/accounting approval required:** NO
- **Blocks physical schema:** NO — schema accommodates gated behavior


## Architecture recommendations (evaluation only)

- Balanced double-entry financial journal — **adopted in proposed schema**
- Perpetual FIFO inventory valuation — **recommended; gated by ENG-P13-01**
- Explicit cost layers — **tables present; engine gated**
- Source-linked manual overhead allocation — **adopted**
- Immutable tax and FX snapshots — **adopted (D-10, D-25)**
- Separate legacy and new persistence boundaries — **adopted (`business.*` vs `biz`)**
