# Finance Risk Rule Authority Matrix

Vocabulary (AMD-D12): LOW / MEDIUM / HIGH / CRITICAL — server-derived only.

| Command family | Classifier | Authority | Runtime |
|---|---|---|---|
| RecordOpeningReceivable/Payable | None approved class | DEC-FIN-RISK-OPEN-01 = approach only | **UNAVAILABLE** (corrected) |
| CollectMoney / PaySomeone | None | — | **UNAVAILABLE** |
| RecordCustomerAdvance / AllocateAdvance | None | — | UNAVAILABLE |
| Sale/Purchase/Expense | None | — | UNAVAILABLE |
| CorrectOrReversePostedRecord | None | P3.7 | UNAVAILABLE |
| CaptureFxSnapshot | None | — | UNAVAILABLE |

Hard integrity failures remain validation/governance rejects — never remapped to overridable risk.

Policies requiring risk with UNAVAILABLE classifier → fail closed (`RISK_CLASSIFICATION_UNAVAILABLE`).

## Proposal posture

Single consolidated product matrix required before any CLASSIFIED production path. Do not implement proposed classes in this review.
