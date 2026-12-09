# P1.1 Product Decision Register

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36`  
**P1.1A update:** 2026-12-09 — all former `PRODUCT_APPROVAL_REQUIRED` decisions are **PRODUCT_OWNER_APPROVED**.  
**Authoritative approval record:** `P1_1A_APPROVED_PRODUCT_DECISIONS.md` + `registries/product-decisions.json`  
**Rule:** Do not silently resolve remaining engineering/statutory/accounting questions.

Classification:

- `RESOLVED_BY_SPEC` — closed by approved baseline text
- `ENGINEERING_DECISION` — safe for contract detailing
- `PRODUCT_OWNER_APPROVED` — product owner locked in P1.1A (was PRODUCT_APPROVAL_REQUIRED)
- `DEFERRED_WITH_JUSTIFICATION` — explicitly out of Phase 1 / awaiting assets

| ID | Topic | Classification | Approved policy / note | Affected modules |
|---|---|---|---|---|
| D-01 | Quick amount tax treatment | PRODUCT_OWNER_APPROVED | Explicit classification or incomplete tax (`NOT_APPLICABLE` / `TAX_INCLUDED` / `TAX_EXTRA` / `NOT_RECORDED`) | Finance, Taxation |
| D-02 | Consignment / agency ownership | PRODUCT_OWNER_APPROVED | Custody tracking only in Phase 1; no commission settlement | Inventory, Finance |
| D-03 | Retail legacy fulfilment | PRODUCT_OWNER_APPROVED | Source-linked recovery; no restored order/PO/fulfil nav | Retail, Inventory |
| D-04 | Retail deferred handover | PRODUCT_OWNER_APPROVED | Allow with stock reservation + pending issue | Retail, Inventory |
| D-05 | Manufacturing costing | PRODUCT_OWNER_APPROVED | Direct costs + manual overhead; valuation method → ENG-P13-01 | Manufacturing, Analytics |
| D-06 | Job work ownership | PRODUCT_OWNER_APPROVED | Explicit per-line ownership matrix | Manufacturing, Inventory |
| D-07 | Marketing client funding & bookings | RESOLVED_BY_SPEC | Funding ≠ fee; booking ≠ incurred until spend | Marketing, Finance |
| D-08 | Cross-Moment inventory sharing | PRODUCT_OWNER_APPROVED | Same-company only; reject cross-company | Connected Moments, Tax |
| D-09 | Negative stock | PRODUCT_OWNER_APPROVED | Hard block; no override | Inventory |
| D-10 | Currency / FX | PRODUCT_OWNER_APPROVED | Multi-currency with manual FX snapshots; cross-currency settlement → ENG-P13-03 | Finance |
| D-11 | Financial visibility / masking | RESOLVED_BY_SPEC | Server-side mask | Governance |
| D-12 | Approval thresholds | PRODUCT_OWNER_APPROVED | Configurable; no hardcoded INR | Approvals |
| D-13 | Draft / offline behavior | ENGINEERING_DECISION | Platform drafts + Idempotency-Key | Drafts |
| D-14 | Legacy Business data compatibility | DEFERRED_WITH_JUSTIFICATION | No migration in P1.1/P1.1A; production HOLD | DB |
| D-15 | Fulfilment metrics | PRODUCT_OWNER_APPROVED | Independent order / invoice / movement metrics | Orders, Analytics |
| D-16 | Multi-product fulfilment | RESOLVED_BY_SPEC | Spec wins (per-line) | Orders |
| D-17 | Quotation conversion | PRODUCT_OWNER_APPROVED | Eligibility + partial conversion; legacy MTO mapping → ENG-P13-06 | Orders |
| D-18 | Collect vs customer advance | ENGINEERING_DECISION | Separate command IDs | Finance |
| D-19 | Retail Memory Walk-in default | RESOLVED_BY_SPEC | No invented Walk-in | Analytics |
| D-20 | Own attributed sales | RESOLVED_BY_SPEC | Observations only | Marketing |
| D-21 | Own client invoice/collection | RESOLVED_BY_SPEC | FORBIDDEN | Marketing |
| D-22 | Architecture diagrams / empty states | DEFERRED_WITH_JUSTIFICATION | `NOT_SUPPLIED` | Design |
| D-23 | Restaurant / Consumer Service | DEFERRED_WITH_JUSTIFICATION | Out of baseline | — |
| D-24 | Production overcommit | PRODUCT_OWNER_APPROVED | Warn on plan; enforce on execution (D-09) | Manufacturing |
| D-25 | Country taxation | PRODUCT_OWNER_APPROVED | India first + extensible engine; certified filing → ENG-P13-04 | Taxation |

## Counts (post P1.1A)

| Classification | Count |
|---|---:|
| RESOLVED_BY_SPEC | 6 |
| ENGINEERING_DECISION | 2 |
| PRODUCT_OWNER_APPROVED | 14 |
| DEFERRED_WITH_JUSTIFICATION | 3 |
| **Total** | **25** |

## Downstream open (not approved)

See `registries/product-decisions.json` → `downstreamOpenQuestions` (ENG-P13-01 … ENG-P13-07) and `P1_1A_DEFERRED_FEATURES.md`.
