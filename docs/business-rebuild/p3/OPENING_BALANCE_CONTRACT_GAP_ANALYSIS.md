# Opening Balance Contract Gap Analysis

## Classification

**C — Genuine missing accounting contract** (with partial adjacent authority).

Not A (overlooked approved JT template): frozen `journal-posting-templates.json` has **13** templates; **none** reference `RecordOpeningReceivable` / `RecordOpeningPayable` / opening cutover.

Not solely D: WP-P3.2 title includes “opening balances”; WP-P3.3 owns receivables/payables; posting-effect registry labels `opening_ar` / `opening_ap` — but templates and table-maps omit journal tables for opening commands.

## Exact sources

| Source | Finding |
|---|---|
| `p13/journal-posting-templates.json` | No JT_OPENING_*; JT_COLLECTION/JT_PAYMENT exist for settlements |
| `p13/command-table-map.json` RecordOpening* | Tables: obligation + audit/event/outbox/idempotency only; `postingEffects.financial`: `opening_ar`/`opening_ap` |
| Traceability edges | Opening commands → `biz.obligation` only (no journal edges) |
| Seeded accounts | EQUITY exists; no dedicated OPENING_CLEARING account |
| SUSPENSE | Seeded but **must not** hide opening gaps |

## Runtime state

`journalPosting: DEFERRED_NO_FROZEN_TEMPLATE` is returned on command commit and derived on list queries. It is **not** a persisted column (schema amendment would be required for a stored enum). Completeness is durably evidenced by journal absence.

## Implication

Implementing opening journals now would invent an unapproved template → **blocked**. Proposed design supplement: `AMD-FIN-001` (design-only, not approved).
