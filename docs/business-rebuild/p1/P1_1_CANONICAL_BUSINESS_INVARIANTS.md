# P1.1 Canonical Business Invariants

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36`  
**Rule:** One shared posting model. Industry packs add records; they do not redefine these separations.

## Commitment versus actual posting

| Event class | Posts | Must never post |
|---|---|---|
| Quote / plan / customer or supplier order / job work order / media booking | Commitment, estimates, optional estimate tax | Revenue, AR/AP cash, physical stock, GST liability |
| Sale / purchase / client invoice / incurred spend | Commercial balance + immutable tax snapshot (when tax applies) | Dispatch/receipt from invoice alone; second invoice on settlement |
| Dispatch / receipt / stock adjust / transfer / handover issue | Physical / custody movement once | Second invoice or tax |
| Collection / payment / client collection | Cash + allocation to eligible source | New revenue/expense/GST |
| Approval / update / plan revise | Audit / versioned plan | Ledger |

Sources: Trading V5.1 §1.1; Manufacturing V8.1 §8; Retail V6.0 §1.1; Marketing V6.0 §0/§4D.

## Invoice versus physical movement

- Ordered, invoiced, and physically fulfilled quantities are **independent per source line**.
- Amount-only (quick) sale/purchase **does not** infer SKU quantities or stock.
- Retail Fast Sell issues stock only on **eligible handover**, not on tender alone when deferred (policy open — see decision register).

## Cash settlement versus revenue

- Settlement never reposts the source document.
- Partial settlement: `0 < amount ≤ remaining` on the **chosen source**, not merely global AR/AP.
- Customer advances (manufacturing): liability until allocated; allocation is not new cash.

## Outstanding balances and allocations

- AR/AP from invoice gross; credits/refunds reduce via controlled adjustments using **original tax snapshots**.
- Over-allocation rejected even if party has other open balances.

## Stock ownership and custody

- Third-party / consignment / agency stock is tagged; not company-owned without approved policy.
- Manufacturing **customer-owned custody** never becomes company inventory or material cost.
- Available = owned on hand − reserved − held (policy); transit excluded from destination until received.
- Unknown stock must not display as invented zero.
- Internal transfers: two-sided custody/location movement; **no automatic revenue**.

## Returns, credits, refunds

- Physical return and commercial credit/refund are separately governed.
- No independent GST rate entry on returns; use original line snapshots.
- No destructive edit of posted sources — append-only reversal/replacement.

## Opening balances

- Opening stock / AR / AP are explicit facts, posted once per verified source.
- Opening dues are **not** revenue/purchase/cash events.

## Corrections and reversals

- Append-only with reason, actor, timestamp; block when dependents exist.
- UI “delete” maps to authorized reversal, not hard delete.

## Tax snapshots

- GST conditional; limited to sale/purchase/(orders estimate) as industry allows.
- Settlement, expense (retail: no standalone GST calculator), stock, dispatch, receipt, plan, update: no GST rate entry.
- Disabling tax must not rewrite historic snapshots.
- Indicative GST widgets ≠ certified liability/ITC/filing.

## Currency and decimal precision

- ISO currency; decimal arithmetic; configured rounding boundary.
- Multi-currency requires authorized FX snapshots when supported — **no silent INR conversion**.

## Business-local dates and UTC timestamps

- Business-local calendar for as-of / period widgets; reject future dates for actuals.
- Event audit timestamps in UTC; expected dates may be future.

## Effective-dated targets and budgets

- Plan revisions create versions with effective periods; as-of history required.
- Missing target → not configured / unavailable — not 0%.

## Idempotency, concurrency, audit

- Every money/membership/lifecycle command: `Idempotency-Key`, atomic TX, OCC where applicable.
- Stock concurrency: reject insufficient / conflicting consumption.
- Immutable audit + source lineage on every projection card.

## Industry-specific additions (do not fork engines)

| Industry | Extra invariant |
|---|---|
| Retail | No new customer/PO orders; split tender sums to received; walk-in paid path without customer |
| Manufacturing | Only QC-accepted output sellable; BOM expected ≠ actual consumption; job billing ≤ completed qty |
| Marketing Own | No client invoice/collection/funding; attributed sales observational only |
| Marketing Client | Client funding ≠ fee revenue; media booking commitment ≠ incurred until spend |
| Trading | Distribution widgets conditional on Distribute/Dealership capability |

## Explicit non-goals for engines

Do **not** design separate financial or inventory engines per industry.
## P1.1A approved policy locks

Approved product decisions that refine invariants (full text in `P1_1A_APPROVED_PRODUCT_DECISIONS.md`):

| Decision | Lock |
|---|---|
| D-01 | Amount-only tax states; unknown tax ≠ zero; never invent stock from amount-only |
| D-02 | Custody tags; no Phase-1 commission settlement automation |
| D-04 | Deferred handover = reserve available + pending issue; not a second sale |
| D-05 | Direct + manual overhead; suppress unsupported margins; valuation method open (ENG-P13-01) |
| D-06 | Per-line job-work ownership matrix; block ambiguous ownership posts |
| D-08 | Same-company Connected transfers only |
| D-09 | Hard block negative available; approval cannot bypass |
| D-10 | Manual FX snapshots; no silent conversion; cross-currency settlement disabled |
| D-12 | Configurable thresholds; no HTML INR hardcodes |
| D-15 | Independent ordered/invoiced/moved metrics |
| D-17 | Quote conversion → commitment only; partial allowed |
| D-24 | Plan may warn on shortage; execution enforces D-09 |
| D-25 | India-first extensible tax; no certified filing claims without statutory review |

