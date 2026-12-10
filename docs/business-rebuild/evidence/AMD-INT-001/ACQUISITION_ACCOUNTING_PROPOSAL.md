# ACQUISITION_ACCOUNTING_PROPOSAL

**Status:** Design proposal only — not runtime authority.  
**Proposed GRNI role:** LIABILITY (credit normal).  
**Do not invent accounts beyond product-approved roles.**

## Scenario matrix

| Scenario | Illustrative treatment | Notes |
|----------|------------------------|-------|
| Receipt before invoice | Dr INVENTORY / Cr GRNI at receipt valuation | Preferred GRNI path |
| Invoice before receipt | Recognize AP (+ tax evidence); **do not** invent second inventory debit; match on receipt via GRNI/AP clearing | Needs DEC-INT-IBR-01 |
| Simultaneous invoice+receipt | Single matching txn: Dr INVENTORY / Cr AP (GRNI optional 0-balance) | Atomic match |
| Partial receipt | GRNI credit = received qty × unit cost; unmatched PO qty remains open | Quantity conservation |
| Partial invoice | AP for invoiced amount; GRNI residual for received-not-invoiced | Dual open balances OK |
| Multiple receipts / one invoice | Allocate invoice to GRNI layers FIFO/explicit match lines | Source uniqueness per match line |
| Multiple invoices / one receipt | Split GRNI debit across invoices; residual GRNI or price-variance path | Price mismatch policy |
| Quantity mismatch | Variance qty → adjustment path (loss/gain roles if approved) — never silent | Block auto income |
| Price mismatch | Price variance account or GRNI/AP residual per product policy | Needs DEC-INT-PRICE-VAR-01 |
| Supplier advance application | Apply advance to AP on match; overpay → DEC-FIN-OVERPAY-01 | Tax separate |
| Recoverable tax | Dr TAX_RECOVERABLE / Cr AP or tax clearing | STAT-gated |
| Nonrecoverable tax | Dr expense or inventory (policy) / Cr AP | STAT-gated |
| Unknown tax | Fail-closed or manual tax evidence path only | No fabricated recoverability |
| Supplier returns | Reverse GRNI/INVENTORY or AP match lines via correction | Linked to returns |
| Corrections | Source-linked; reverse then replace; no silent restatement | See physical + journal corrections |
| FX evidence | Rate + source on each monetary line; no silent revalue | Existing FX restrictions |

## Valuation / rounding / reconciliation

- Valuation basis: receipt cost evidence or PO agreed cost (product pick one; default receipt evidenced cost when present).  
- Rounding: per-line then document; residual ≤1 minor unit to designated variance (not SUSPENSE).  
- Reconciliation: GRNI TB = Σ unmatched receipt layers; AP open = Σ unmatched invoice layers; periodic match report required for P3.8/P4.9 claims.

## Source uniqueness

Match lines unique on `(receipt_movement_id, invoice_line_id)` or equivalent; duplicate match fail-closed.
