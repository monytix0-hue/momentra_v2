# P1.1 Product Baseline Reconciliation

**Date:** 2026-12-09  
**Development baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` (`business-rebuild-p0-complete`)  
**Product import:** `reference/business/baseline-2026-12-09/`  
**Scope:** Contract design only — no Business runtime, migrations, or active endpoints.

## Checksum verification

| Asset | Path | SHA-256 | Result |
|---|---|---|---|
| Trading & Distribution V5.1 | `trading/Momentra_Trading_Distribution_V5_1_Integrated_Functional_Specification.docx` | `edcb8fd0…2d1067` | **MATCH** |
| Trading HTML V5.0 | `trading/momentra_trading_distribution_v5_0.html` | `0bbd9ce7…6d98b47` | **MATCH** |
| Manufacturing V8.1 | `manufacturing/Momentra_Manufacturing_V8_1_Integrated_Functional_Specification.docx` | `7584c14d…0c412f7` | **MATCH** |
| Manufacturing HTML V8.1 | `manufacturing/momentra_manufacturing_v8_1.html` | `983de5bd…1a80bf` | **MATCH** |
| Retail Store V6.0 | `retail/Momentra_Retail_Store_V6_0_Integrated_Functional_Specification.docx` | `ed614f69…d496a56` | **MATCH** |
| Retail HTML V2.3 | `retail/momentra_retail_v2_3.html` | `bde2b30d…249a3f` | **MATCH** |
| Marketing V6.0 | `marketing/Momentra_Marketing_Campaigns_V6_0_Integrated_Functional_Specification.docx` | `29b68eb4…8244bb0` | **MATCH** |
| Marketing HTML V1.0 | `marketing/momentra_marketing_campaigns_v1_0.html` | `7278b17e…de741701` | **MATCH** |

Overall: **PASS** against `BASELINE_MANIFEST.md`.

## Missing / not supplied assets

| Asset | Status | Handling |
|---|---|---|
| Architecture diagrams | `NOT_SUPPLIED` | Recorded; **not** substituted from older `reference/` docs |
| Shared empty-state HTML V1 | `NOT_SUPPLIED` (`shared/` empty) | App states inventoried from in-prototype `states` / `cm-states` demos only |
| Shared brand/asset pack beyond specs | Not in this import | Deferred; do not invent |

## Reconciliation method

1. Read complete DOCX functional specs (sections + appendices).
2. Inspect **final effective JavaScript** in each HTML prototype (later overrides win).
3. Treat HTML sample records and calculations as **illustrative**, not production ledger truth.
4. Where navigation conflicts: **Retail V2.3 HTML wins** over older retail/food docs; Marketing/Trading/Manufacturing **spec wins** when HTML is incomplete or fixture-only.
5. Map five Moment types; Restaurant and Consumer Service remain **outside** this baseline.

## Industry reconciliation summary

### Trading & Distribution (V5.1 / HTML V5.0)

- One Moment unifies buy/resell, wholesale, distribution, dealership via setup capabilities (emphasis, not separate ledgers).
- Canonical posting separation (§1.1) is binding for all commercial industries.
- Connected Moments transfer state machine is in scope; Story Appendix A preserved as lineage.
- HTML still blocks multi-product fulfilment; **production must follow per-line eligibility** (spec P0).

### Manufacturing & Job Work (V8.1 / HTML V8.1)

- One Moment unifies Make & sell, MTO, Give/Take job work.
- Shares Trading commercial command frames; production/QC/pack/rework/custody retain distinct semantics.
- Customer-owned custody **must not** become company inventory.
- Open: quote eligibility, costing allocation, negative-stock policy sign-off.

### Retail Store (V6.0 / HTML V2.3)

- Counter-first Fast Sell; Quick Amount = value-only; Itemized = lines + optional handover issue.
- **FORBIDDEN:** new customer orders, POs, fulfilment/commitments routes (`obsolete23`).
- Legacy unfulfilled sales: recovery decision required (do not restore full order journey).

### Marketing & Campaigns (V6.0 / HTML V1.0)

- Two distinct Moment types: **CLIENT_CAMPAIGN** and **OWN_BUSINESS_CAMPAIGN** (immutable after financial posting).
- Own: QA-05/06 and client funding **FORBIDDEN**; attributed sales are observations only.
- 17 AN-* widgets; roles/privilege matrix §6 binding for contract design.

## Precedence rules (design-time)

| Conflict | Winner |
|---|---|
| Spec vs HTML fixtures/metrics | Spec (HTML illustrative) |
| Retail navigation vs older V5 food/retail doc | Retail V2.3 HTML + V6.0 retail-only contract |
| HTML multi-product block vs Trading V5.1 | Spec (production) |
| Marketing HTML incompleteness | Marketing V6.0 spec |
| Older `reference/` root docs | **Do not override** this baseline |

## Outputs

Working extracts (engineering scratch, not deliverables): used to seed registries under `docs/business-rebuild/p1/registries/`.  
Authoritative P1.1 docs: this folder (`P1_1_*`).


## P1.1A supersession

Product-owner approvals in `P1_1A_APPROVED_PRODUCT_DECISIONS.md` supersede conflicting prototype behavior and unresolved P1.1 alternatives. Original eight baseline files remain unchanged; overrides are versioned via decision and requirement IDs only.
