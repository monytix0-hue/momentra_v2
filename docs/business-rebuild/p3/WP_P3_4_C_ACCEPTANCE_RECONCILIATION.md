# WP-P3.4-C — Acceptance Reconciliation

## Settlement (WP-P3.4)

| ID | Requirement | Test file | Case | Result |
|---|---|---|---|---|
| AT-CMD-CollectMoney / P34-ACC-01 | Partial collection JT_COLLECTION | biz-settlement-foundation.test.ts | partial collection/payment… | **PASS** |
| P34-ACC-02 | Outstanding after partial | same | AR 70,000 PARTIAL | **PASS** |
| AT-CMD-PaySomeone / P34-ACC-03 | Partial payment JT_PAYMENT | same | AP 40,000 | **PASS** |
| P34-ACC-04 | CASH/BANK + AR/AP mapping | same | journal line asserts | **PASS** |
| P34-ACC-05 | No revenue/expense | same | SALES/EXPENSE/EQUITY absent | **PASS** |
| P34-ACC-06 | Over-settlement | same | OVER_SETTLEMENT | **PASS** |
| P34-ACC-07 | Commands = 33 | same + registry tests | CollectMoney/PaySomeone | **PASS** |
| P34-ACC-08 | V117 catalog ≥25 | same | tables + FK/PUBLIC | **PASS** |
| P34-ACC-09 | JOURNAL_BACKED required | rejects ACCOUNTING_INCOMPLETE… | incomplete | **PASS** |
| P34-ACC-10 | Cross-currency blocked | same | USD reject | **PASS** |
| P34-ACC-11 | Full settle + idempotent retry | full collection settles… | SETTLED + replay | **PASS** |
| P34-ACC-12 | AllocateAdvance unavailable | same | not executable | **PASS** (blocked cmd) |
| P34-ACC-13 | Multi-obligation allocation | — | — | **DEFERRED** |
| P34-ACC-14 | Settlement reversal | — | — | **DEFERRED** (P3.7) |
| P34-ACC-15 | Concurrent over-settlement dual client | — | version lock present | **DEFERRED** fixture |
| P34-ACC-16 | Approval-required settlement fixture | assertApprovalGateOrThrow wired | — | **INFRA READY / NOT_EXECUTED** end-to-end |
| P34-ACC-17 | Risk UNAVAILABLE | biz-opening-accounting + classifier | UNAVAILABLE | **PASS** |
| P34-ACC-18 | Funding/overdraft policy | — | — | **DEFERRED** (no invent) |
| P34-ACC-19 | Own Campaign forbid | code path | — | **PASS** (code) / **NOT_EXECUTED** HTTP fixture |

## Opening accounting (AMD-FIN residual)

| Scenario | Result | Notes |
|---|---|---|
| JT_OPENING_AR/AP balanced | PASS | AMD-FIN suite |
| Atomic obligation+journal | PASS | |
| No revenue/expense/GST/stock | PASS | |
| Missing cutover blocks | PASS | |
| Risk MEDIUM | **CORRECTED** → UNAVAILABLE | See RISK_AUTHORITY_REVIEW |

Five new settlement tests ≠ complete freeze ATC coverage; deferred rows remain explicit.
