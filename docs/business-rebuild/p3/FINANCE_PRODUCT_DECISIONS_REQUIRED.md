# Finance Product Decisions Required

Only unresolved decisions blocking accounting activation / P3.4 readiness.

| Decision ID | Existing approved requirement | Gap | Alternatives | Recommended | Implications | Blocks |
|---|---|---|---|---|---|---|
| DEC-FIN-OPEN-OFFSET-01 | Nine system accounts include EQUITY; opening postingEffects exist without JT | Which account offsets opening AR/AP | A EQUITY / B new clearing / C stay incomplete | **A EQUITY** (smallest) pending confirm | Accounting, UX, DB seed if B | Opening journals; AMD-FIN-001 |
| DEC-FIN-OPEN-JT-01 | Balanced journals per template invariant | No JT_OPENING_AR/AP | Approve templates vs keep deferred | Approve JT_OPENING_* after offset decision | Commands, events, acceptance | Journal posting |
| DEC-FIN-OPEN-TIMING-01 | Atomic command effects | Journal with create vs finalize step | Atomic with RecordOpening* / separate Finalize | Separate finalize if partial UX needed; else atomic | API, capability | Completeness lifecycle |
| DEC-FIN-OPEN-DATE-01 | due_on exists; no effective_date column | Opening effective vs due vs recorded | Add effective_on / use created_at only / company start | Product pick; prefer explicit effective_on via amendment if backdating allowed | Schema, reporting | Cutover correctness |
| DEC-FIN-RISK-OPEN-01 | AMD-D12 vocabulary; UNAVAILABLE classifier | No opening risk rules | Keep UNAVAILABLE / approve matrix | Keep UNAVAILABLE until matrix approved | Approvals fail-closed when risk required | Risk-gated policies only |
| DEC-FIN-SETTLE-ELIG-01 | P3.4 settlements | Must journal-backed obligations settle? | Require JOURNAL_BACKED / allow incomplete | **Require JOURNAL_BACKED** fail-closed | P3.4 eligibility | Settlement activation |

Do not reopen: Retail order prohibition, Own Campaign invoice prohibition, REL-STAT-01, EG activation disabled, offline TTL locks.
