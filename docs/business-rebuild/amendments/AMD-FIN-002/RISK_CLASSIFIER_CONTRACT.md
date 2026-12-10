# Risk Classifier Contract — amd-fin-002.risk.v1

Hard integrity validation **precedes** classification. Invalid → reject, never “higher risk.”

| Command | Eligible predicate → class | Reason code |
|---|---|---|
| RecordOpeningCash | positive AMOUNT or VERIFIED_ZERO evidence | MEDIUM / OPENING_CASH |
| RecordOpeningBank | positive AMOUNT or VERIFIED_ZERO evidence | MEDIUM / OPENING_BANK |
| RecordOpeningReceivable | eligible opening contract | MEDIUM / OPENING_AR |
| RecordOpeningPayable | eligible opening contract | MEDIUM / OPENING_AP |
| CollectMoney | valid JOURNAL_BACKED collection | LOW / SETTLEMENT_COLLECTION |
| PaySomeone | completed payment **recording** | MEDIUM / SETTLEMENT_PAYMENT_RECORD |
| RecordCustomerAdvance | eligible receipt | MEDIUM / ADVANCE_IN |
| RecordSupplierAdvance | eligible funded advance | MEDIUM / ADVANCE_OUT |
| AllocateAdvance | single-obligation | LOW / ADVANCE_APPLY_SINGLE |
| AllocateAdvance | multi-obligation | MEDIUM / ADVANCE_APPLY_MULTI |
| ConfigureTaxProfile | authorized | HIGH / TAX_PROFILE |
| ResolveIncompleteTaxClassification | authorized | HIGH / TAX_CLASSIFY |
| CaptureFxSnapshot | manual immutable FX | MEDIUM / FX_SNAPSHOT |
| CorrectOrReversePostedRecord | Finance-only eligible | HIGH / CORRECTION_FIN |

## Restrictions

- UNKNOWN opening → no posting; classifier N/A for post  
- Overdraft / payment initiation unavailable  
- Inventory corrections → UNAVAILABLE / blocked until P4  
- Future sale/purchase classifiers **not** activated by this amendment  
- CRITICAL reserved  
- No fallback LOW/MEDIUM; missing evidence → UNAVAILABLE  
- No client/AI/monetary thresholds  
- Combined settlement+advance: component classifications evaluated separately; do not inherit least restrictive silently — if combined semantics underspecified, path UNAVAILABLE  

Persist: rule version, reason code, authoritative input facts.
