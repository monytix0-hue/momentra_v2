# P1.3 Exit Gate

## Verdict

# PASS WITH GAPS — ENGINEERING OR ACCOUNTING DECISIONS REQUIRED

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Production implementation / migrations executed:** NO  
**V103:** NOT applied  
**Backend Business runtime changes:** NONE (design docs only)

## Gate checklist

| Criterion | Status |
|---|---|
| Persistent domain entities mapped | PASS |
| Write commands mapped to DB objects | PASS |
| Explicit finance/inventory posting ownership | PASS |
| Source lineage columns | PASS |
| Tenant isolation contract | PASS |
| Concurrency / locking contract | PASS |
| Constraint design | PASS |
| Approved product decisions preserved | PASS (D-01…D-25 bindings) |
| Legacy preservation strategy | PASS |
| Machine-readable registries valid | PASS (see generator validation) |
| Unresolved decision invalidates architecture | NO — gated tables/templates |
| Production implementation introduced | NO |

## Counts

| Metric | Count |
|---|---:|
| Proposed schemas | 1 (`biz`) |
| Proposed tables | 73 |
| Columns | 830 |
| Relationships | 94 |
| Constraints | 174 |
| Indexes | 157 |
| Journal posting templates | 11 |
| Inventory movement types | 18 |
| Transaction boundaries | 130 |
| Migration stages | 13 |
| Mapped commands | 130 |
| Unmapped commands | 0 |
| Database acceptance contracts | 185 |
| Resolved engineering decisions | 4 |
| Remaining approval-required decisions | 6 |

## Remaining approval-required decisions

- **ENG-P13-01** (ENGINEERING_ACCOUNTING_REVIEW): Which inventory valuation method is authoritative for Phase 1 COGS and stock carrying value: perpetual FIFO, weighted average, or another method? Options: A: Perpetual FIFO with explicit cost layers (recommended) || B: Moving weighted average || C: Periodic valuation only (no perpetual COGS). Recommendation: A — perpetual FIFO with explicit cost layers; incomplete cost marked UNKNOWN_COST (never fabricated zero).
- **ENG-P13-02** (ENGINEERING_ACCOUNTING_REVIEW): How are joint costs split across finished goods, by-products, and scrap when a production run yields multiple outputs? Options: A: Explicit operator allocation weights per output line (recommended Phase 1) || B: Fixed BOM ratio allocation || C: Scrap/by-product at NRV with residual to primary (deferred). Recommendation: A — require explicit allocation weights summing to 1.0 when >1 valued output; reject silent equal-split when policy unset; scrap may be zero-valued with reason code.
- **ENG-P13-03** (PRODUCT_OR_ACCOUNTING_REQUIRED): When may settlements occur in a currency different from the obligation, and how are realized/unrealized FX differences posted? Options: A: Hard-block cross-currency settlement (Phase 1) — recommended || B: Allow with realized FX difference accounts (needs chart + policy) || C: Store only; no journal FX difference (rejected — incomplete). Recommendation: A — D-10 manual FX snapshot on foreign-currency posting; same-currency settlement only; cross-currency settlement rejected until accounting contract approved. Do not invent FX difference behavior.
- **ENG-P13-04** (STATUTORY_REVIEW): Which India GST treatments, ITC, and filing outputs may be claimed as statutory-ready versus operational tax snapshots? Options: A: Operational tax snapshots only; no filing/ITC claims (recommended Phase 1) || B: Certified GSTR-ready exports after statutory review. Recommendation: A — CGST/SGST/IGST components as first adapter; fail closed on unsupported; no statutory liability/ITC/filing readiness claims without review.
- **ENG-P13-05** (STATUTORY_REVIEW): What tax treatment applies when stock moves across GST registrations / locations within the same company? Options: A: Block transfers that cross mismatched tax registrations until policy approved (recommended) || B: Auto stock-transfer invoice (GST) — needs statutory review || C: Ignore tax on internal transfers (rejected when registrations differ). Recommendation: A — D-08 same-company CM transfers without artificial revenue; if registration mismatch, fail closed (unsupported statutory).
- **ENG-P13-07** (DEFERRED_FEATURE): When and how are commission and consignment settlements modeled relative to ownership and revenue? Options: Defer until product pack approved || Partial ownership tags only without settlement. Recommendation: Defer settlement commands; ownership tags may exist; no commission posting templates in Phase 1.

## Stop

Do **not** start P1.4 automatically.

---

## P1.3A supersession

Engineering gaps closed. See `P1_3A_EXIT_GATE.md` — **FAIL — DATABASE ARCHITECTURE INCOMPLETE**.
