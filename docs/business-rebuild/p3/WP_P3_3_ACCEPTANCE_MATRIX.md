# WP-P3.3 — Acceptance Matrix

Assigned aliases (p17 registries): `AT-CMD-RecordOpeningReceivable`, `AT-CMD-RecordOpeningPayable`, `DB-MAP-AT-CMD-RecordOpeningReceivable`, `DB-MAP-AT-CMD-RecordOpeningPayable`.

| ID | Requirement | Test / evidence | Result | Remaining dependency |
|---|---|---|---|---|
| AT-CMD-RecordOpeningReceivable | Commit opening receivable obligation via command gateway | `biz-obligation-foundation.test.ts` | PASS | Journal template deferred |
| AT-CMD-RecordOpeningPayable | Commit opening payable obligation | same | PASS | Journal template deferred |
| DB-MAP-* | Persist `biz.obligation` + audit/event/outbox/idempotency tables per freeze map | V115 + command side-effects | PASS | — |
| P33-ACC-01 | V115 catalog; PUBLIC revoked; cmd count 31 | foundation test | PASS | — |
| P33-ACC-02 | List obligations tenant-scoped | GET obligations | PASS | — |
| P33-ACC-03 | Capability denial | no SETUP_OPENING_BALANCES → 400 | PASS | — |
| P33-ACC-04 | Invalid amount rejected | zero amount | PASS | — |
| P33-ACC-05 | No invented journal without template | journal count 0 | PASS | Product template decision |
| P33-ACC-06 | Operational engines remain blocked | CollectMoney rejected | PASS | P3.4 |
| P33-ACC-07 | Balanced journal debit/credit for opening | — | **DEFERRED** | No freeze journal lines |
| P33-ACC-08 | Settlement / allocation | — | **BLOCKED** | WP-P3.4 |
| P33-ACC-09 | Risk classifier reproducibility | `classifyCommandRisk` | UNAVAILABLE | Product decision |
| P33-ACC-10 | Inventory quantity implication | amount-only; no stock | PASS / N/A | — |

## Gap classification

| Gap | Class |
|---|---|
| Opening journal posting (`opening_ar`/`opening_ap`) | Future activation / product template decision |
| Collections, payments, allocations | Future-package WP-P3.4 |
| Deterministic risk thresholds for opening cmds | Product decision (classifier UNAVAILABLE) |
| RecordOpeningStock | Not applicable (P4) |
