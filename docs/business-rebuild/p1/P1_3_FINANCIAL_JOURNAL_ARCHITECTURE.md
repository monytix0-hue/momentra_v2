# P1.3 Financial Journal Architecture

## Recommendation

Balanced **double-entry** `journal_entry` + `journal_line` with operational subledgers (commercial documents, obligations, settlements). Phase 1 does **not** require traditional ERP GL UI.

## Balancing

Within the same `runCommand` transaction: `sum(debit_base) = sum(credit_base)` for every `journal_entry`. Unbalanced insert must abort.

## Incomplete tax

Amount-only / incomplete classification posts to **`SUSPENSE_TAX_CLASSIFICATION`** (or equivalent system account) preserving recorded amounts. **Do not treat unknown tax as zero.**

## Templates

See `registries/p13/journal-posting-templates.json` (11 templates). `JT_NONE` covers quotations, orders, plans, drafts, approvals, campaign observations.

## Reversal

Posted journals reversed by new reversing entry (`reversal_of_journal_entry_id`); no destructive edits.
