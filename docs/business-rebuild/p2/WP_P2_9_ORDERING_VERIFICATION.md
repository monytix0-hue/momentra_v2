# WP-P2.9 Ordering Verification

Classifier: `platform/events/ordering.ts` — no global order.

| Case | Action |
|---|---|
| First / unversioned | PROCESS |
| expected next (n+1) | PROCESS |
| duplicate version | SKIP_DUPLICATE |
| older than applied | QUARANTINE |
| version gap | DEFER_RETRY |

Acceptance: INT-ATC-011 (integration on disposable PG).
