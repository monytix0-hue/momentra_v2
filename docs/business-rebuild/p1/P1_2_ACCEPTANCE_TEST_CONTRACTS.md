# P1.2 Acceptance Test Contracts

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36`  
**Machine-readable:** `registries/acceptance-test-registry.json`  
**Total:** 160 (30 mandatory + per-command smoke)

### AT-P12-01 — Sale 59000 collect 20k then 10k AR 29000
- **Kind:** positive
- **Commands:** `RecordSale`, `CollectMoney`
- **Decisions:** —
- **Expect:** AR remaining 29000; no duplicate revenue

### AT-P12-02 — Amount-only incomplete tax no stock
- **Kind:** positive
- **Commands:** `RecordSale`
- **Decisions:** D-01
- **Expect:** NOT_RECORDED tax; no stock; no fabricated GST heads

### AT-P12-03 — Retail deferred handover reservation
- **Kind:** positive
- **Commands:** `FastSellCheckout`
- **Decisions:** D-04, D-09
- **Expect:** physical on-hand unchanged; available reduced; pending issue

### AT-P12-04 — Later retail handover once
- **Kind:** positive
- **Commands:** `CompleteHandover`
- **Decisions:** D-04
- **Expect:** reservation released; physical issue once; no second sale

### AT-P12-05 — Retail customer-order rejected
- **Kind:** negative
- **Commands:** `CreateCustomerOrder`
- **Decisions:** D-03
- **Expect:** CAPABILITY_NOT_AVAILABLE

### AT-P12-06 — Concurrent checkout cannot oversell
- **Kind:** concurrency
- **Commands:** `FastSellCheckout`
- **Decisions:** D-09
- **Expect:** one succeeds; other INSUFFICIENT_AVAILABLE_QUANTITY

### AT-P12-07 — Split tender reconciles
- **Kind:** positive
- **Commands:** `ApplySplitTender`, `FastSellCheckout`
- **Decisions:** —
- **Expect:** parts >0 sum to received

### AT-P12-08 — Purchase 100 receive 60 consume 40
- **Kind:** positive
- **Commands:** `RecordPurchase`, `ReceiveGoods`, `RecordMaterialConsumption`
- **Decisions:** D-09
- **Expect:** on-hand 20; pending receipt 40

### AT-P12-09 — Production 100 accepted 75
- **Kind:** positive
- **Commands:** `StartProduction`, `RecordProductionOutputs`, `RecordQcDisposition`, `ReleaseAcceptedOutput`
- **Decisions:** —
- **Expect:** 75 sellable; rejected not sellable

### AT-P12-10 — Plan overcommit warn; neg consume reject
- **Kind:** positive
- **Commands:** `CreateProductionPlan`, `RecordMaterialConsumption`
- **Decisions:** D-24, D-09
- **Expect:** warn on plan; execution INSUFFICIENT_STOCK

### AT-P12-11 — Customer-owned custody excluded
- **Kind:** positive
- **Commands:** `CreateJobWorkOrder`, `RecordJobWorkCustodyMovement`
- **Decisions:** D-06, D-02
- **Expect:** custody not company-owned stock

### AT-P12-12 — Job-work overbilling rejected
- **Kind:** negative
- **Commands:** `RecordJobWorkServiceInvoice`
- **Decisions:** D-06
- **Expect:** OVER_FULFILMENT

### AT-P12-13 — Manual overhead cannot exceed/duplicate
- **Kind:** negative
- **Commands:** `AllocateProductionCost`
- **Decisions:** D-05
- **Expect:** OVER_ALLOCATION or duplicate reject

### AT-P12-14 — Partial quotation conversion limit
- **Kind:** positive
- **Commands:** `ConvertQuotation`
- **Decisions:** D-17
- **Expect:** cannot exceed remaining; commitment only

### AT-P12-15 — Order invoice vs dispatch independent
- **Kind:** positive
- **Commands:** `CreateCustomerOrder`, `RecordSale`, `DispatchGoods`
- **Decisions:** D-15
- **Expect:** independent remainings

### AT-P12-16 — Same-company transfer no revenue
- **Kind:** positive
- **Commands:** `InitiateTransfer`, `DispatchTransfer`, `ReceiveTransfer`
- **Decisions:** D-08
- **Expect:** no artificial revenue/purchase

### AT-P12-17 — Cross-company transfer rejected
- **Kind:** negative
- **Commands:** `InitiateTransfer`
- **Decisions:** D-08
- **Expect:** CAPABILITY_NOT_AVAILABLE or FORBIDDEN

### AT-P12-18 — FX snapshot required
- **Kind:** negative
- **Commands:** `RecordSale`
- **Decisions:** D-10
- **Expect:** FX_SNAPSHOT_REQUIRED

### AT-P12-19 — Cross-currency settlement rejected
- **Kind:** negative
- **Commands:** `CollectMoney`
- **Decisions:** D-10
- **Expect:** CROSS_CURRENCY_SETTLEMENT_UNSUPPORTED

### AT-P12-20 — Own Campaign client invoice/collection rejected
- **Kind:** negative
- **Commands:** `RecordClientInvoice`, `RecordClientCollection`
- **Decisions:** —
- **Expect:** CAPABILITY_NOT_AVAILABLE

### AT-P12-21 — Attributed sales observational
- **Kind:** positive
- **Commands:** `RecordCampaignResult`
- **Decisions:** —
- **Expect:** no accounting sale

### AT-P12-22 — Duplicate retry one posting
- **Kind:** idempotency
- **Commands:** `RecordSale`
- **Decisions:** —
- **Expect:** identical Idempotency-Key replays result

### AT-P12-23 — Stale source version conflict
- **Kind:** concurrency
- **Commands:** `CollectMoney`
- **Decisions:** —
- **Expect:** SOURCE_VERSION_CONFLICT / VERSION_CONFLICT

### AT-P12-24 — Unauthorized financial masked
- **Kind:** authorization
- **Commands:** `CollectMoney`
- **Decisions:** —
- **Expect:** GOVERNANCE_DENIED; no restricted values in error

### AT-P12-25 — Approval cannot bypass stock
- **Kind:** authorization
- **Commands:** `ApproveRequest`, `DispatchGoods`
- **Decisions:** D-12, D-09
- **Expect:** INSUFFICIENT_STOCK after revalidation

### AT-P12-26 — Tax config change preserves snapshots
- **Kind:** positive
- **Commands:** `ConfigureTaxProfile`, `RecordSale`
- **Decisions:** D-25
- **Expect:** historic snapshots unchanged

### AT-P12-27 — Legacy retail recovery no finance dup
- **Kind:** positive
- **Commands:** `RecoverLegacyRetailFulfilment`
- **Decisions:** D-03
- **Expect:** inventory only; no duplicate invoice

### AT-P12-28 — Unsupported statutory transfer blocked
- **Kind:** negative
- **Commands:** `InitiateTransfer`
- **Decisions:** D-08
- **Expect:** TAX_TREATMENT_UNSUPPORTED

### AT-P12-29 — Correction preserves lineage
- **Kind:** positive
- **Commands:** `CorrectOrReversePostedRecord`
- **Decisions:** —
- **Expect:** original retained; audit chain

### AT-P12-30 — Failed TX no partial writes/outbox
- **Kind:** concurrency
- **Commands:** `RecordSale`
- **Decisions:** —
- **Expect:** rollback; no outbox events

## Per-command smoke

`AT-CMD-*` entries (130) require schema/authz/posting/state validation for each non-ui command.
