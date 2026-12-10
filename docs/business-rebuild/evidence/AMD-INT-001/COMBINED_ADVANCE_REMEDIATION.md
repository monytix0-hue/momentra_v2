# COMBINED_ADVANCE_REMEDIATION

**Decision:** DEC-FIN-OVERPAY-01 — **already approved**. Do not re-request approval.  
**Evidence flag:** `COMBINED_OVERPAY_EVIDENCE_INCOMPLETE` (AMD-INV integrity).

## Gap classification

| Gap type | Present? | Detail |
|----------|----------|--------|
| Missing product decision | **No** | DEC-FIN-OVERPAY-01 approved |
| Missing implementation | **Yes** | Combined settle+apply-advance happy path not complete |
| Missing mandatory acceptance | **Yes** | Overpay ATCs not fully executable green |
| Missing authoritative risk evidence | **Partial** | Fail-closed risk fact exists; success-path evidence incomplete |
| Missing tax treatment | **Yes** | Advance tax on overpay/application under REL-STAT-01 |
| Missing correction contract | **Yes** | How to reverse combined overpay application |

## Remediation plan (implement nothing in this review)

1. **C6.1** Implement approved overpay application semantics exactly per DEC-FIN-OVERPAY-01.  
2. **C6.2** Wire mandatory acceptance IDs (happy path, concurrency, idempotency, fail-closed).  
3. **C6.3** Attach risk-fact success evidence (not only block stubs).  
4. **C6.4** Isolate tax: operational apply without claiming statutory GST treatment until REL-STAT-01.  
5. **C6.5** Define correction/reversal command chain; atomic with settlement reverse.  

No weaken of release gates. No synthetic substitute for domain-handler success tests.
