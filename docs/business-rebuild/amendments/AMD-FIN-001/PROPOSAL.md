**Status: SUPERSEDED BY APPROVED IMPLEMENTATION — see APPROVED_DECISIONS.md / EXIT_GATE.md**
# AMD-FIN-001 — Opening Balance Journal Contract (PROPOSAL ONLY)

**Status: DESIGN-ONLY — NOT APPROVED — DO NOT IMPLEMENT**

Does not modify original freeze `c85b4cda…` or AMD-D12-001.

## Exact gap

`postingEffects.financial` for RecordOpeningReceivable/Payable is `opening_ar`/`opening_ap`, but `journal-posting-templates.json` has no opening templates and command-table-map omits journal tables.

## Proposed contents (after product decisions)

- JT_OPENING_AR / JT_OPENING_AP with EQUITY (or approved clearing) offset
- Explicit no-revenue / no-expense / no-stock / no-GST-inference rules
- Accounting completeness representation (derived and/or authorized column)
- Settlement eligibility requires JOURNAL_BACKED
- Optional risk matrix version for opening/settlement
- DB impact: none required for derived completeness; optional `accounting_status` if product wants persisted enum
- Command impact: either extend RecordOpening* or add FinalizeOpeningBalances
- API/event: surface completeness; journal events only when posted
- Acceptance: AT-CMD opening journal balance cases
- Preserve all 64 frozen work-package IDs; no package renumbering

## Product decisions prerequisite

See `docs/business-rebuild/p3/FINANCE_PRODUCT_DECISIONS_REQUIRED.md` (DEC-FIN-OPEN-*).
