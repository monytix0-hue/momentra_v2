# AMD-INT-001 / C7 — Statutory Dependency Isolation Matrix

**Gate status:** `REL-STAT-01` = **OPEN** (statutory compliance NOT claimed; no GST filing; no inferred tax exemptions or ITC eligibility).

## Statutory Separation Classes

| Class | Meaning | Runtime Status |
|-------|---------|----------------|
| **A** | Independent operational infrastructure (non-statutory accounting, stock, FIFO, settlement, advance principal, same-registration transfers) | **ACTIVE (non-prod disposable DB)** |
| **B** | Explicit manual tax evidence (`ConfigureTaxProfile`, `ResolveIncompleteTaxClassification` with `STATUTORY_REVIEW_REQUIRED`) | **ACTIVE (evidence-only, no statutory posting)** |
| **C** | Verified statutory posting (GST on advances, ITC recoverability, place-of-supply CGST/SGST/IGST splits, registration-sensitive inter-GSTIN transfer tax, statutory credit/debit notes, international statutory rules) | **FAIL-CLOSED (BLOCKED)** |
| **D** | Statutory reporting & compliance (GSTR-1/3B returns, e-invoicing, e-way bill, statutory compliance certificates) | **UNAVAILABLE / DEFERRED** |

## Affected Finance & Inventory Paths

| Path / Command | Statutory Dependency | Class | Runtime Behaviour | Command Activation Impact | Mandatory Acceptance Impact | WP Impact | Industry Entry Impact (P5–P8) | Production Release Impact |
|---|---|---|---|---|---|---|---|---|
| `RecordCustomerAdvance`, `RecordSupplierAdvance` | GST on advances (`TAX_INCLUDED`, `TAX_EXTRA`, `EXEMPT`, `STATUTORY_GST`) | A (principal) / C (tax) | Principal with `NOT_RECORDED`/`NOT_APPLICABLE` succeeds; any tax-bearing or inferred-exempt flag fails closed (`ADVANCE_TAX_PATH_BLOCKED_UNTIL_P35`) | Command active for non-statutory principal only | Operational ATCs PASS; statutory advance-tax ATCs BLOCKED (`REL-STAT-01`) | P3.5/P3.8 operational PASS; statutory slice BLOCKED | P5/P6/P7/P8 non-statutory flows unblocked; GST-registered advance flows gated | Blocks production activation until `REL-STAT-01` closes |
| `CollectMoney`, `PaySomeone` (DEC-FIN-OVERPAY-01) | GST on confirmed excess advance remainder | A / C | Exact settlement & non-statutory confirmed overpayment active; `TAX_INCLUDED`/`TAX_EXTRA`/`EXEMPT`/`STATUTORY_GST` fail closed (`ADVANCE_TAX_PATH_BLOCKED_UNTIL_P35`) | Active for operational non-statutory settlements | 27/27 C6 operational + fail-closed ATCs PASS | P3.4/P3.8 operational PASS; statutory slice BLOCKED | Same as above | Blocks production until `REL-STAT-01` closes |
| `RecordPurchase`, `LinkInvoiceToSourceLines` | Input tax / ITC recoverability on GRNI/IBR/direct acquisitions | A / C | Operational `NOT_RECORDED`/`NOT_APPLICABLE` active; `TAX_INCLUDED`/`TAX_EXTRA` fail closed (`ADVANCE_TAX_PATH_BLOCKED_UNTIL_P35`) | Active for non-statutory acquisition matching | C2 acquisition + price variance ATCs PASS; ITC/GST ATCs BLOCKED | P3.2/P4.6 operational PASS; ITC slice BLOCKED | Non-statutory trading/retail/mfg unblocked; GST ITC gated | Blocks production until `REL-STAT-01` closes |
| `RequestStockTransfer`, `DispatchTransfer`, `ReceiveTransfer` | Registration-sensitive inter-GSTIN branch supply | A / C | Same `tax_registration_id` (including both null) succeeds operationally with zero artificial revenue/purchase; differing `tax_registration_id` fails closed (`REGISTRATION_SENSITIVE_TRANSFER_BLOCKED`) | Active for same-registration transfers only | Operational transfer + registration-sensitive fail-closed ATCs PASS | P4.7 operational PASS; inter-GSTIN transfer BLOCKED | Same-GSTIN connected Moments unblocked; multi-GSTIN gated | Blocks production until `REL-STAT-01` closes |
| `ConfigureTaxProfile`, `ResolveIncompleteTaxClassification` | Place of supply, rounding, India GST adapter, international jurisdictions | B / C | Persists manual evidence with `statutory_status = STATUTORY_REVIEW_REQUIRED` and `activatedStatutoryComponents = []`; `INDIA_GST` adapter rejected for non-India jurisdictions (`INTERNATIONAL_INDIA_GST_MISUSE_BLOCKED`) | Active as Class B evidence infrastructure only | Evidence + fail-closed ATCs PASS; statutory posting ATCs BLOCKED | P3.5 infra PASS; statutory posting BLOCKED | Evidence capture available; statutory calculation gated | Blocks production until `REL-STAT-01` closes |
| `CorrectOrReversePostedRecord`, `CorrectPhysicalMovement` | Statutory tax credit/debit notes & return amendments | A / C | Operational journal & physical reversals active; statutory return amendment paths unavailable | Active for operational reversals | C5/C6 operational reversal ATCs PASS; statutory credit-note ATCs BLOCKED | P3.7/P4.8 operational PASS; statutory slice BLOCKED | Non-statutory corrections unblocked | Blocks production until `REL-STAT-01` closes |
| `FileGstReturn` / statutory compliance commands | GST return filing, e-invoicing, e-way bill | D | `classifyCommand() = UNSUPPORTED` (not registered) | Deactivated | DEFERRED / BLOCKED (`REL-STAT-01`) | Outside P3/P4 shared engines | Not required for non-statutory industry entry review | Blocks statutory production release |

## Verification Evidence
- `backend/typescript/tests/biz-amd-int-001-c7-c8-integrity.test.ts` (real PostgreSQL assertions verified 2026-12-11).
