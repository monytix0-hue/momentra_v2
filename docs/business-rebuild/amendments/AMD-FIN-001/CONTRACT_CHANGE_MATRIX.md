# Contract Change Matrix

| Original | Amended | Authority | Packages |
|---|---|---|---|
| Opening cmds write obligation only | + JT_OPENING_* journal | DEC-FIN-OPEN-JT-01 | P3.2/P3.3 |
| No cutover field | accounting_cutover_on | DEC-FIN-OPEN-DATE-01 | P3.2/P3.3 |
| EQUITY undifferentiated | opening_classification | DEC-FIN-OPEN-OFFSET-01 | P3.3 |
| Risk UNAVAILABLE for opening | MEDIUM amd-fin-001.v1 | DEC-FIN-RISK-OPEN-01 | P3.3 |
| Completeness response-only | JOURNAL_BACKED verified | DEC-FIN-OPEN-JT-01 | P3.3 |
| Settlement eligibility undefined | Require JOURNAL_BACKED+ | DEC-FIN-SETTLE-ELIG-01 | P3.4 |

64 frozen WP IDs preserved. AMD-D12-001 unchanged.
