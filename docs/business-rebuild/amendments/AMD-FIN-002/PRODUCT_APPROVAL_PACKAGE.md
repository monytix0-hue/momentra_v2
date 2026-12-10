# AMD-FIN-002 — Consolidated Product Approval Package

**Status:** PROPOSAL ONLY — NOT APPROVED — AWAITING PRODUCT AUTHORIZATION  
**Design-only.** No runtime, migrations, classifiers, posting, push, or deploy.  
**Does not modify** architecture freeze, AMD-D12-001, or AMD-FIN-001.

## Checkpoint verification (accepted)

| Item | Value |
|---|---|
| Risk correction | `daaa6c16393cc10ee2fdcfcace78456734ef0419` |
| Settlement checkpoint | `619f1513b214094364e43f71d77c95c847e2a772` |
| Tag | `business-v1-p3-4-settlement-foundation` → same commit |
| Business regression (at checkpoint) | 194 PASS / 0 FAIL |
| Freeze | `c85b4cda…` / `business-v1-architecture-freeze` preserved |
| AMD-D12 / AMD-FIN-001 | preserved |
| `business-v1-p3-4-complete` | **NOT created** |

## Already approved (do not reopen)

| ID | Binding selection |
|---|---|
| DEC-FIN-OPEN-OFFSET-01 | EQUITY + `OPENING_BALANCE` classification for opening offsets |
| DEC-FIN-OPEN-JT-01 | JT_OPENING_AR / JT_OPENING_AP atomic |
| DEC-FIN-OPEN-TIMING-01 | Atomic post on eligible commit; drafts/approvals unposted |
| DEC-FIN-OPEN-DATE-01 | Explicit company `accounting_cutover_on` |
| DEC-FIN-SETTLE-ELIG-01 | JOURNAL_BACKED + settlement integrity |
| DEC-FIN-RISK-OPEN-01 | **Approach only** (deterministic server-derived + fail-closed). Specific MEDIUM class was **not** independently authorized; runtime remains UNAVAILABLE pending matrix |
| D-01 | India GST first |
| D-25 | Internationally extensible tax architecture |
| D-10 | Exact currency; no automatic FX; no unapproved exchange differences |
| PD-D12-02 | Risk vocabulary LOW/MEDIUM/HIGH/CRITICAL; server-derived |
| REL-STAT-01 | OPEN — no statutory filing / ITC readiness claims |

---

# A. Exact outstanding decision register

Each entry is complete decision text for product approval.

---

### DEC-FIN-OPEN-CASH-01 — Opening cash posting contract

- **Source authority:** WP-P3.2 “Money accounts and opening balances”; V114 CASH account exists; no freeze command/template for opening cash.
- **Current contract:** CASH system/company account seed only. No opening cash command.
- **Missing contract:** Canonical command, JT template, amount/zero/unknown semantics, cutover binding.
- **Alternatives:** (1) Dr CASH / Cr EQUITY with OPENING_BALANCE; (2) defer indefinitely; (3) dedicated opening-clearing account.
- **Recommended selection:** **(1)** Continuity with DEC-FIN-OPEN-OFFSET-01. New amendment templates `JT_OPENING_CASH`. **Proposed new commands** (not in freeze registry today): `RecordOpeningCash` (and optional companion settings for verified-zero — see DEC-FIN-OPEN-ZERO-01).
- **Accounting:** Increases CASH; credits EQUITY opening classification; no revenue/expense/GST/stock.
- **Security:** PERM-FIN-POST + SETUP_OPENING_BALANCES; AMD-D12 gate; no Owner override of integrity.
- **UI/UX:** Opening balances setup: cash amount or “unknown” / “verified zero”.
- **Database:** Reuse company_account CASH; opening source evidence; cutover lock (existing).
- **Commands/events:** Proposed `RecordOpeningCash` + `OpeningCashRecorded`; JT_OPENING_CASH.
- **Affected WPs:** WP-P3.2, WP-P3.8, funding for WP-P3.4.
- **Blocking:** **BLOCKS** `business-v1-p3-2-complete` and truthful cash funding.

---

### DEC-FIN-OPEN-BANK-01 — Opening bank posting contract

- **Source authority:** WP-P3.2; V114 BANK; no freeze opening-bank command/template.
- **Current:** BANK account seed only.
- **Missing:** Command/template; multi-account (see MULTI-BANK); overdraft (see OD-01).
- **Alternatives:** (1) Dr BANK / Cr EQUITY OPENING_BALANCE; (2) defer; (3) clearing account.
- **Recommended:** **(1)** + `JT_OPENING_BANK`. **Proposed new command:** `RecordOpeningBank` (per company bank account instance).
- **Accounting / security / UX / DB:** Parallel to cash; must target company-owned bank account row.
- **Commands/events:** `RecordOpeningBank` + `OpeningBankRecorded`.
- **Affected WPs:** WP-P3.2, P3.4 payments, P3.8.
- **Blocking:** **BLOCKS** P3.2 complete.

---

### DEC-FIN-OPEN-ZERO-01 — Verified zero vs unknown *(proposed new decision)*

- **Source authority:** Completeness doctrine (unknown ≠ zero); AMD-FIN completeness semantics.
- **Current:** Missing balance treated operationally as unknown; no verified-zero evidence type.
- **Missing:** Explicit verified-zero recording without fabricating a zero-value journal.
- **Alternatives:** (1) Durable “verified zero” evidence flag/record, no journal; (2) force zero journal; (3) leave always unknown until positive opening.
- **Recommended:** **(1)** Explicit verified-zero evidence bound to company+account+cutover; **no zero-value journal**.
- **Accounting:** No GL movement; reporting may show verified zero vs unknown.
- **Security:** Same opening capability + audit.
- **UI/UX:** Three-state: Unknown | Verified zero | Amount.
- **Database:** Additive evidence table or company_account opening_status enum.
- **Commands:** May be fields on RecordOpeningCash/Bank or `ConfirmOpeningAccountZero`.
- **Affected WPs:** P3.2, P3.8, funding.
- **Blocking:** **BLOCKS** honest funding/availability.

---

### DEC-FIN-OPEN-NEG-CASH-01 — Negative physical cash *(proposed new decision)*

- **Source authority:** Product direction under review; cash ASSET normal debit balance.
- **Current:** No rule.
- **Missing:** Reject vs allow negative opening cash.
- **Alternatives:** (1) Reject negative physical cash; (2) allow with liability reclass; (3) suspense.
- **Recommended:** **(1) Reject** negative physical cash openings and cash-reducing payments that would breach physical cash without separate authority.
- **Accounting:** No negative CASH from opening.
- **Security / UX:** Hard validation.
- **Affected WPs:** P3.2, P3.4 PaySomeone (cash tender).
- **Blocking:** Recommended before funding enforcement.

---

### DEC-FIN-OPEN-OD-01 — Existing bank overdraft / negative bank

- **Source authority:** WP-P3.2 residual; funding integrity review; must not invent overdraft.
- **Current:** No overdraft liability account; PaySomeone does not check bank availability.
- **Missing:** Explicit liability accounting vs forbid negative bank.
- **Alternatives:** (1) Dedicated OVERDRAFT_LIABILITY (or BANK_OD) + facility rules; (2) forbid negative bank balances; (3) bank contra account.
- **Recommended:** **Require explicit choice:** prefer **(1)** if real overdraft facilities exist in V1, else **(2) forbid** until facility contract exists. **Do not** use SUSPENSE.
- **Accounting:** If (1): opening negative bank = Dr EQUITY / Cr OVERDRAFT_LIABILITY (or split), never silent negative BANK asset.
- **Database:** Optional 14th system account OVERDRAFT_LIABILITY.
- **Affected WPs:** P3.2, P3.4, P3.8.
- **Blocking:** **BLOCKS** safe PaySomeone activation claims.

---

### DEC-FIN-OPEN-MULTI-BANK-01 — Multiple company bank accounts

- **Source authority:** WP-P3.2; company_account model already supports multiple rows per code pattern — confirm product shape.
- **Current:** System code BANK; company accounts enableable; paymentAccountCode CASH|BANK coarse.
- **Missing:** Named bank account identity on opening and settlement.
- **Alternatives:** (1) Multiple company_account rows classified BANK with display identity; (2) single pooled BANK.
- **Recommended:** **(1)** Separate company-owned bank accounts; settlements/openings reference `companyAccountId`, not only system code.
- **UI/UX:** Bank account picker.
- **Commands:** RecordOpeningBank / PaySomeone / CollectMoney payload includes account id.
- **Affected WPs:** P3.2, P3.4.
- **Blocking:** Soft-blocks multi-bank businesses; recommended before P3.4 complete.

---

### DEC-FIN-FUND-01 — Funding evidence for payments *(proposed new)*

- **Source authority:** WP-P3.4 funding integrity; JT_PAYMENT credits CASH/BANK.
- **Current:** Account eligibility only; unknown ≠ verified funded.
- **Missing:** Authoritative available-balance / funding evidence rules.
- **Alternatives:** (1) Require verified opening or prior journal-backed funding before PaySomeone; (2) allow payments without funding check (record-only historical); (3) dual mode: HISTORICAL_RECORD vs INITIATE_PAYMENT.
- **Recommended:** **(3)** Distinguish **recording actual historical payments** (requires explicit acknowledgement + source evidence; still no invented balances) vs **initiating payments** (requires authoritative funding evidence and concurrent DB validation). Insufficient **physical cash** blocked for initiate mode. Bank OD only per DEC-FIN-OPEN-OD-01.
- **Security:** No Owner override of insufficient funds in initiate mode.
- **Database:** Balance derived from immutable journals + locks; no Redis-only locks.
- **Affected WPs:** P3.4, P3.2, P3.8.
- **Blocking:** **BLOCKS** claiming funding-safe payments.

---

### DEC-FIN-ADV-LIAB-01 — Customer advance liability account

- **Source authority:** Freeze `JT_ADVANCE_IN` line account `CUSTOMER_ADVANCE`; command `RecordCustomerAdvance`.
- **Current:** V114 nine accounts — **CUSTOMER_ADVANCE missing** despite template reference.
- **Missing:** System account seed + company enablement.
- **Alternatives:** (1) Add CUSTOMER_ADVANCE liability; (2) misuse AP; (3) SUSPENSE.
- **Recommended:** **(1) CUSTOMER_ADVANCE** liability. Never revenue.
- **Accounting:** Receipt Dr CASH/BANK / Cr CUSTOMER_ADVANCE.
- **Affected WPs:** P3.4, AMD-FIN-002, P3.8.
- **Blocking:** **BLOCKS** RecordCustomerAdvance / P3.4 complete.

---

### DEC-FIN-ADV-ASSET-01 — Supplier advance asset account

- **Source authority:** Advance allocation contracts; no freeze `SUPPLIER_ADVANCE` template line yet; no `RecordSupplierAdvance` command in registry.
- **Current:** Gap.
- **Missing:** Account + command + templates.
- **Alternatives:** (1) SUPPLIER_ADVANCE asset + new command; (2) defer supplier advances; (3) misuse AR.
- **Recommended:** **(1)** SUPPLIER_ADVANCE asset. **Proposed new command:** `RecordSupplierAdvance` (explicitly new — not in freeze command registry). Templates: `JT_ADVANCE_OUT` (Dr SUPPLIER_ADVANCE / Cr CASH|BANK); allocation Dr AP / Cr SUPPLIER_ADVANCE.
- **Affected WPs:** P3.4 (+ registry amendment), P3.8.
- **Blocking:** **BLOCKS** supplier-advance completeness.

---

### DEC-FIN-ALLOC-MULTI-01 — Multi-obligation allocation

- **Source authority:** WP-P3.4 title includes allocations; `biz.settlement_allocation`; `AllocateAdvance`.
- **Current:** Single-obligation CollectMoney/PaySomeone only.
- **Missing:** User-selected multi-line allocations; lock order; party/currency rules.
- **Alternatives:** (1) Explicit user-selected allocations only; (2) optional assist suggestions; (3) automatic oldest-first.
- **Recommended:** **(1)** Explicit user-selected allocations; same company + eligible party; exact currency; no over-allocation; deterministic lock ordering by obligation_id; **no silent oldest-first**.
- **Affected WPs:** P3.4.
- **Blocking:** **BLOCKS** `business-v1-p3-4-complete`.

---

### DEC-FIN-OVERPAY-01 — Excess payment / unallocated remainder

- **Source authority:** Advance + allocation contracts.
- **Current:** Over-settlement hard-blocked; no auto-advance.
- **Missing:** Explicit confirmation path to create advance from excess.
- **Alternatives:** (1) Reject excess always; (2) excess → advance only with explicit confirmation + authorized accounting; (3) silent auto-advance.
- **Recommended:** **(2)** Explicit confirmation; post advance via RecordCustomerAdvance / RecordSupplierAdvance accounting; no duplicate cash.
- **Affected WPs:** P3.4.
- **Blocking:** Recommended for P3.4 complete.

---

### DEC-FIN-TAX-ACCT-01 — Tax payable / recoverable accounts

- **Source authority:** Freeze JT_SALE_ACCRUAL `TAX_PAYABLE`; JT_PURCHASE `TAX_RECEIVABLE_OR_SUSPENSE`; D-01/D-25; REL-STAT-01.
- **Current:** Nine accounts lack TAX_*; V114 has SALES not REVENUE (template uses REVENUE).
- **Missing:** TAX_PAYABLE; TAX_RECOVERABLE (supported recoverability only); SALES↔REVENUE naming map; SUSPENSE_TAX_CLASSIFICATION treatment.
- **Alternatives:** (1) Add TAX_PAYABLE + TAX_RECOVERABLE; map SALES as operational revenue alias or add REVENUE; (2) defer commercial engines.
- **Recommended:** **(1)** Add **TAX_PAYABLE** (liability) and **TAX_RECOVERABLE** (asset) for supported recoverability evidence only. **Recorded input tax ≠ automatic ITC.** Unknown tax ≠ zero. Keep REL-STAT-01 OPEN. Map freeze `REVENUE` → existing **SALES** system account **or** approve rename/alias decision (see DEC-FIN-REV-ALIAS-01).
- **Statutory:** Account existence ≠ filing/ITC certification.
- **Affected WPs:** P3.5, sale/purchase engines, P3.8.
- **Blocking:** **BLOCKS** P3.5 GL posting.

---

### DEC-FIN-REV-ALIAS-01 — SALES vs REVENUE naming *(proposed new)*

- **Source authority:** V114 `SALES`; freeze templates `REVENUE` / `REVENUE_OR_RETURNS`.
- **Recommended:** Treat **SALES** as the seeded system account fulfilling freeze `REVENUE` role via explicit alias in AMD-FIN-002 (no silent dual books).
- **Blocking:** Soft-blocks template implementation clarity.

---

### DEC-FIN-TAX-SUSPENSE-01 — Incomplete tax classification account *(proposed new)*

- **Source authority:** Freeze `SUSPENSE_TAX_CLASSIFICATION` on JT_SALE_ACCRUAL when tax incomplete.
- **Alternatives:** (1) Dedicated SUSPENSE_TAX_CLASSIFICATION system account; (2) reuse SUSPENSE with mandatory classification dimension; (3) block posting until classified.
- **Recommended:** **(2)** Reuse SUSPENSE with mandatory opening_classification/tax_classification dimension **or** (1) if dimension insufficient — product pick. Must not invent taxable revenue.
- **Blocking:** Blocks incomplete-tax sale posting path.

---

### DEC-FIN-TAX-ROUND-01 / DEC-FIN-TAX-POS-01

- **Source:** P3.5; statutory.
- **Recommended:** **Do not invent** statutory rounding or place-of-supply rules in product approval alone. Approve *that* Momentra will consume a versioned India GST adapter with externally reviewed rate/POS tables; mark adapter content as **STATUTORY_REVIEW_REQUIRED**.
- **Blocking:** Blocks claiming GST correctness; does not block adapter scaffolding if fail-closed without tables.

---

### DEC-FIN-RISK-MATRIX-01 — Command-specific risk classes

- **Source:** DEC-FIN-RISK-OPEN-01 (approach); AMD-D12 vocabulary; runtime UNAVAILABLE.
- **Missing:** Explicit predicates per command (see section E below).
- **Recommended:** Approve the matrix in §E as version `amd-fin-002.risk.v1`. Until approved, keep UNAVAILABLE; no LOW/MEDIUM fallback.
- **Blocking:** Blocks risk-gated approval policies for finance commands.

---

### Corrections / FX (mostly preserve existing)

| ID | Recommendation |
|---|---|
| D-10 / P3.6 | Preserve; CaptureFxSnapshot manual immutable evidence; cross-currency settlement disabled; JT_FX_DIFFERENCE_BLOCKED remains |
| CorrectOrReversePostedRecord (P3.7) | Immutable originals; source-linked reversals; reverse allocations; preserve tax/FX/cost snapshots; inventory-dependent corrections **blocked until P4** |
| REL-STAT-01 | Remains OPEN |

---

# B. Recommended selections (summary checklist)

1. Opening cash/bank: EQUITY offset continuity; new cmds/templates; verified-zero without zero journal; reject negative physical cash; explicit OD policy; multi bank via companyAccountId.  
2. Funding: dual mode historical vs initiate; DB-backed concurrent validation; unknown ≠ zero.  
3. Advances: CUSTOMER_ADVANCE + SUPPLIER_ADVANCE; freeze JT_ADVANCE_IN; new supplier command; allocate without duplicate cash/revenue/expense.  
4. Multi-alloc: user-selected only; excess→advance only with confirmation.  
5. Tax: TAX_PAYABLE + TAX_RECOVERABLE; no auto ITC; D-01/D-25; REL-STAT-01 OPEN; SALES aliases REVENUE.  
6. FX: D-10 preserved.  
7. Risk: approve §E matrix or keep UNAVAILABLE.  

---

# C. Final proposed system account catalog

## Existing nine (V114) — preserve

| Code | Classification | Normal balance |
|---|---|---|
| CASH | ASSET | DEBIT |
| BANK | ASSET | DEBIT |
| AR | ASSET | DEBIT |
| AP | LIABILITY | CREDIT |
| SALES | REVENUE (alias freeze REVENUE) | CREDIT |
| COGS | EXPENSE | DEBIT |
| EXPENSE | EXPENSE | DEBIT |
| EQUITY | EQUITY | CREDIT |
| SUSPENSE | SUSPENSE | CREDIT/DEBIT per use |

## Proposed additions (AMD-FIN-002) — minimum + OD optional

| Code | Class | Purpose |
|---|---|---|
| CUSTOMER_ADVANCE | LIABILITY | Customer advances (freeze JT_ADVANCE_IN) |
| SUPPLIER_ADVANCE | ASSET | Supplier advances |
| TAX_PAYABLE | LIABILITY | Output tax evidence |
| TAX_RECOVERABLE | ASSET | Supported recoverability evidence only — **not** automatic ITC |

**13-account minimum** = 9 + CUSTOMER_ADVANCE + SUPPLIER_ADVANCE + TAX_PAYABLE + TAX_RECOVERABLE.

### Sufficiency assessment

| Need | Covered by 13? |
|---|---|
| Opening cash/bank/AR/AP/equity | Yes |
| Advances | Yes |
| Basic GST payable/recoverable | Yes |
| Freeze SUSPENSE_TAX_CLASSIFICATION | **Only if** SUSPENSE+dimension accepted (DEC-FIN-TAX-SUSPENSE-01) |
| Overdraft liability | **No** — needs OVERDRAFT_LIABILITY if OD-01 selects (1) → **14** |
| Inventory/WIP | P4 — out of Finance minimum |
| REVENUE distinct from SALES | Alias decision — not a 14th if alias approved |

**Verdict:** 13 is sufficient for the proposed Finance completion directions **if** SUSPENSE handles incomplete tax classification and overdraft is forbidden (OD-01 option 2). If overdraft facilities or dedicated tax-suspense accounts are approved, catalog becomes 14+.

Company-account relationships: every posting line resolves **company-owned** account for same company; system_account alone insufficient (preserve AMD-FIN/P3.2 rule).

---

# D. Final proposed journal template inventory

## Preserve existing freeze templates

JT_SALE_ACCRUAL, JT_PURCHASE_ACCRUAL, JT_EXPENSE, JT_COLLECTION, JT_PAYMENT, JT_ADVANCE_IN, JT_CREDIT_NOTE, JT_COGS_FIFO (P4), JT_CLIENT_INVOICE, JT_PRODUCTION_COST (P4), JT_NONE, JT_FX_DIFFERENCE_BLOCKED, JT_COMMISSION_BLOCKED.

## Preserve AMD-FIN-001

JT_OPENING_AR, JT_OPENING_AP.

## Proposed new / amended templates (AMD-FIN-002)

| Template | Command | Lines |
|---|---|---|
| JT_OPENING_CASH | RecordOpeningCash *(new)* | Dr CASH / Cr EQUITY (OPENING_BALANCE) |
| JT_OPENING_BANK | RecordOpeningBank *(new)* | Dr BANK / Cr EQUITY (OPENING_BALANCE) |
| JT_ADVANCE_IN | RecordCustomerAdvance | Dr CASH\|BANK / Cr CUSTOMER_ADVANCE *(account now real)* |
| JT_ADVANCE_OUT | RecordSupplierAdvance *(new)* | Dr SUPPLIER_ADVANCE / Cr CASH\|BANK |
| JT_ADVANCE_APPLY_AR | AllocateAdvance (customer) | Dr CUSTOMER_ADVANCE / Cr AR — **no cash** |
| JT_ADVANCE_APPLY_AP | AllocateAdvance (supplier) | Dr AP / Cr SUPPLIER_ADVANCE — **no cash** |
| JT_OPENING_OD *(optional)* | only if OD-01 liability | per approved OD math |

Sale/purchase templates gain real TAX_* accounts when P3.5 activates; tax incomplete path per DEC-FIN-TAX-SUSPENSE-01.

---

# E. Complete proposed risk matrix (`amd-fin-002.risk.v1`) — NOT APPROVED

Vocabulary: LOW / MEDIUM / HIGH / CRITICAL. Server-derived only. Client risk forbidden. No monetary thresholds. No AI. Missing required risk evidence → EVALUATION_BLOCKED. Integrity failures stay hard rejects.

**Precedence:** First matching predicate wins within command; any CRITICAL match wins over lower; UNAVAILABLE if no rule package approved.

| Command | Authoritative facts | Predicates → class | Reason codes | Missing evidence | Hard rejects (not risk) |
|---|---|---|---|---|---|
| RecordOpeningCash/Bank | cutover, accountId, amount\|zero\|unknown, currency | unknown status → UNAVAILABLE if policy needs risk; verified amount + cutover present → **MEDIUM**; OD liability path → **HIGH** | OPENING_CASH_BANK_BASELINE; OPENING_OD_PATH | Fail closed if policy requires risk | Neg cash; missing cutover; cross-company account |
| RecordOpeningReceivable/Payable | cutover, party, amount, currency | Eligible opening → **MEDIUM** | OPENING_AR_AP_BASELINE | Fail closed if required | Integrity/currency/party/cutover |
| CollectMoney | JOURNAL_BACKED, amount, currency, tender account | Eligible collection → **LOW**; missing journal → N/A (hard reject) | SETTLEMENT_COLLECTION | Fail closed if required | Over-settle; FX; incomplete accounting |
| PaySomeone | same + funding mode | Historical record ack → **MEDIUM**; initiate with funding OK → **LOW**; initiate without funding evidence → hard reject not risk | SETTLEMENT_PAYMENT | Fail closed if required | Insufficient cash; OD breach; over-settle |
| RecordCustomerAdvance | amount, tender, party | → **MEDIUM** | ADVANCE_IN | | Invalid account/currency |
| RecordSupplierAdvance | amount, tender, party | → **MEDIUM** | ADVANCE_OUT | | Funding fail |
| AllocateAdvance | advanceId, allocations[] | → **LOW** if balanced; multi-obligation → **MEDIUM** | ADVANCE_APPLY | | Over-alloc; party mismatch |
| ConfigureTaxProfile | jurisdiction | → **HIGH** | TAX_PROFILE | | Unauthorized jurisdiction |
| ResolveIncompleteTaxClassification | source doc | → **HIGH** | TAX_CLASSIFY | | Missing source |
| CaptureFxSnapshot | pair, rate, evidence | → **MEDIUM** | FX_SNAPSHOT | | Auto-FX attempt reject |
| CorrectOrReversePostedRecord | target, reason | → **HIGH**; opens inventory → block until P4 | CORRECTION | | Delete/edit immutable |
| RecordSale/Purchase/Expense *(future)* | tax completeness, amount | tax complete → **LOW**; tax incomplete → **MEDIUM**; backdated beyond policy → **HIGH** | COMMERCIAL_* | | Stock inference from amount-only |

**Approval authority:** AMD-D12 any-match policies remain; this matrix only supplies `riskClass` when CLASSIFIED.  
**New product approval required:** Yes — this entire table.

Until approved: all `classifyCommandRisk` → UNAVAILABLE (current runtime).

---

# F. Exact amendment impact matrix

| Area | Freeze | AMD-D12 | AMD-FIN-001 | AMD-FIN-002 (proposed) |
|---|---|---|---|---|
| Opening AR/AP | gap closed by FIN-001 | — | JT_OPENING_* | unchanged |
| Opening cash/bank | no cmds | — | — | **add cmds/templates** |
| Accounts 9 | V114 | — | — | **+4 (+optional OD)** |
| Advances | JT_ADVANCE_IN refs CUSTOMER_ADVANCE | — | — | **seed account + supplier side** |
| Tax accounts | TAX_PAYABLE in templates | — | — | **seed TAX_*** |
| Risk | vocabulary | PD-D12-02 | approach; MEDIUM claim corrected | **matrix v1** |
| Settlement | JT_COLLECTION/PAYMENT | — | eligibility | funding modes |
| REL-* gates | unchanged | unchanged | unchanged | **unchanged** |

---

# G. Finance completion batches

| Batch | Content | Depends on | Parallel with |
|---|---|---|---|
| **F-P32-OPEN** | RecordOpeningCash/Bank, JT_OPENING_*, zero evidence, multi-bank ids, OD decision binding, funding balance projection | DEC-FIN-OPEN-*, FUND-01, account seeds | Design-only tax/FX docs |
| **F-P34-ADV** | CUSTOMER/SUPPLIER_ADVANCE seed; RecordCustomerAdvance; RecordSupplierAdvance; AllocateAdvance; multi-alloc; overpay confirm | ADV-*, ALLOC-*, OVERPAY-*; F-P32-OPEN recommended before initiate-pay funding | F-P35 design after taxonomy lock |
| **F-P35-TAX** | TAX_* accounts; ConfigureTaxProfile; ResolveIncompleteTaxClassification; snapshots; India adapter scaffolding fail-closed | TAX-ACCT, REV-ALIAS, TAX-SUSPENSE; statutory inputs | F-P34-ADV after shared migration sequencing |
| **F-P36** | CaptureFxSnapshot; preserve FX blocks | D-10 | After journals exist |
| **F-P37** | CorrectOrReversePostedRecord finance paths | Posted artifacts from prior | After P3.4/P3.5 postings |
| **F-P38** | Integrity gate acceptance | All mandatory Finance rows except explicit P4 | Last |

**Mandatory internal checkpoints:** after F-P32-OPEN (P3.2 complete candidate); after F-P34-ADV (P3.4 complete candidate); after F-P35 (tax scaffold); after F-P37; F-P38 exit.

**Shared-file serialization:** migrations, system_account seed, command-registry, events, journal-foundation.

**P4 cycle:** JT_COGS_FIFO, RecordOpeningStock, inventory corrections — Finance P3.8 marks these **P4-dependent**, not weakened.

Preserve all **64** frozen WP IDs.

---

# H. P3.8 exit conditions

Pass only when applicable:

- Journal balance + immutability  
- Account integrity including new seeds  
- Opening cash/bank/AR/AP (+ verified zero semantics)  
- Obligation + settlement + advance reconciliation  
- Tax evidence rules (not statutory certification)  
- D-10 currency integrity  
- Correction integrity for non-inventory paths  
- Tenant isolation, visibility, approval, idempotency, concurrency, atomicity, outbox  
- Unsupported ops rejected  
- Inventory-coupled rows explicitly **P4-blocked**, not falsely passed  

---

# I. Remaining P4-dependent conditions

- RecordOpeningStock  
- JT_COGS_FIFO / physical stock from sales  
- Inventory/WIP accounts beyond Finance minimum  
- CorrectPhysicalMovement / production-custody finance coupling  
- Amount-only must not imply stock (preserve)  

---

# J. Unresolved statutory review requirements

| Item | Note |
|---|---|
| India GST rate tables | External/statutory versioning |
| Place of supply / IGST vs CGST+SGST | Statutory |
| HSN/SAC legal precision | Product UX may assist; law owns correctness |
| Rounding statute | Do not invent |
| ITC eligibility / filing | REL-STAT-01 OPEN — recorded recoverable ≠ ITC claim |
| International tax regimes | D-25 extensibility only; no fake compliance |
| Overdraft facility legal terms | If OD-01 selects liability path |

---

## Exit

**READY — AMD-FIN-002 CONSOLIDATED PRODUCT APPROVAL PACKAGE PREPARED**

Await explicit product approval before any runtime implementation.
