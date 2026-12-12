---
name: raise-cap-table
description: Use when modelling what a term sheet does to the Momentra founders' real ownership. Computes dilution from the round terms and shows the result fully diluted, with every assumption visible.
---

# Cap Table Impact Modeler

Ownership is arithmetic. Show the arithmetic and the assumptions, and never bury a pool or a
conversion inside a round number.

**REQUIRED:** `raise-facts` for defaults. Use the founder's **actual** current cap table if they
provide it; if they don't, use the stated assumptions below and label the result illustrative.

## Defaults when no actual cap table is given (label as illustrative)

- Round: ₹5 Cr new money. Pre-money: model the range ₹25 Cr and ₹30 Cr as two cases.
- Implied investor stake before the pool: 16.67% (at ₹25 Cr) to 14.29% (at ₹30 Cr).
- Option pool: **ask**, because it isn't specified. Model 10% and 15% pools, both pre-money
  (pool created before the round, so founders and existing holders absorb it) as the default,
  and show post-money as a comparison.

## Compute, for each case

1. Post-money = pre-money + new money.
2. Investor % = new money / post-money.
3. If the pool is pre-money, expand the pre-money shares so the pool is the target % **after**
   the round, then apply the investor %. Founders' collective % = what's left.
4. Show **fully diluted** ownership: founders (collective) · option pool · new investor · any
   existing holders. State the share count basis if known, percentages if not.

## Show the real cost, not just the percentage

- Rupees raised per point of dilution.
- What the founder keeps in the **1x liquidation** case at a few exit values (e.g. ₹30 Cr,
  ₹100 Cr, ₹300 Cr) — because preference, not percentage, decides a modest exit.

## Output

A small table per case · the single assumption the result is most sensitive to (usually pool
size and pre- vs post-money) · an explicit "illustrative, not your cap table" banner whenever
actual holder data wasn't supplied. Not financial or legal advice.
