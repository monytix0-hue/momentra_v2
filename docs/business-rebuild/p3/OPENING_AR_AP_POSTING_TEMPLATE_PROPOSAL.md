# Opening AR/AP Posting Template Proposal (design-only)

**Not approved. Do not implement without AMD-FIN-001 + product decisions.**

## Proposed JT_OPENING_AR (illustrative)

| Field | Value |
|---|---|
| Source command | RecordOpeningReceivable |
| Source obligation | `biz.obligation` (RECEIVABLE) |
| Debit | AR |
| Credit | EQUITY *(pending product confirmation)* |
| Amount / currency | Obligation original_amount / currency_code |
| Effective date | Product decision (see cutover semantics) |
| Recorded timestamp | `journal_entry.created_at` / now() |
| Source uniqueness | `(company_id, source_command_id)` existing journal unique index |
| Approval | AMD-D12 dimensions; risk per approved classifier |
| Events | Keep OpeningReceivableRecorded; add journal evidence only when posted |
| Correction | P3.7 reverse/correct — no delete |
| Boundary | Same TX as obligation **or** authorized finalization command |

**Must not** credit SALES.

## Proposed JT_OPENING_AP (illustrative)

| Field | Value |
|---|---|
| Source command | RecordOpeningPayable |
| Debit | EQUITY *(pending)* |
| Credit | AP |
| Same constraints as AR template | |
| Must not | Debit EXPENSE / invent GST/ITC / stock |

## Account mapping blockers

1. Confirm EQUITY vs new clearing account.
2. Confirm whether journal posts atomically with obligation create or via separate FinalizeOpeningBalances.
3. Confirm effective-date field authority (schema currently has `due_on` only on obligation).
