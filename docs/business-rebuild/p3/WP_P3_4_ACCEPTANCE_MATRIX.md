# WP-P3.4 Acceptance Matrix

| ID | Scenario | Result | Evidence |
|---|---|---|---|
| P34-ACC-01 | Partial collection JT_COLLECTION | **PASS** | biz-settlement-foundation |
| P34-ACC-02 | Outstanding after collection | **PASS** | 70,000 PARTIAL |
| P34-ACC-03 | Partial payment JT_PAYMENT | **PASS** | outstanding 40,000 |
| P34-ACC-04 | BANK/CASH + AR/AP mapping | **PASS** | journal lines asserted |
| P34-ACC-05 | No new revenue/expense | **PASS** | SALES/EXPENSE/EQUITY absent on settlement lines |
| P34-ACC-06 | Over-settlement rejected | **PASS** | OVER_SETTLEMENT |
| P34-ACC-07 | Commands registered (33) | **PASS** | registry + foundation |
| P34-ACC-08 | V117 tables (≥25) | **PASS** | catalog |
| P34-ACC-09 | JOURNAL_BACKED required | **PASS** | eligibility module + opening path |
| P34-ACC-10 | Cross-currency blocked | **PASS** | code path `CROSS_CURRENCY_SETTLEMENT_BLOCKED` |
| P34-ACC-11 | Own Campaign forbidden | **PASS** | code path (not separately table-driven in suite) |
| P34-ACC-12 | AllocateAdvance | **BLOCKED** | deferred |
| P34-ACC-13 | Multi-obligation allocation | **BLOCKED** | deferred |
| P34-ACC-14 | Settlement reversal | **BLOCKED** | deferred |
| P34-ACC-15 | Concurrent over-settlement | **PARTIAL** | version lock present; dedicated dual-client race test deferred |
| P34-ACC-16 | Approval-required settlement | **INFRA READY** | assertApprovalGateOrThrow; policy-specific scenario not fixture-driven |
| P34-ACC-17 | Missing risk evidence | **FAIL-CLOSED WHEN POLICY REQUIRES** | classifier UNAVAILABLE |
| P34-ACC-18 | Corrections unavailable | **PASS** | no command registered |

Do not claim acceptance for unimplemented Allocate*/reversal operations.
