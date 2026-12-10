# FIN-H Acceptance Matrix (scoped)

**Checkpoint:** `business-v1-finance-hardening-risk-facts-checkpoint`  
**Classifier:** `amd-fin-002.risk.v1` (unchanged classes)  
**Business suite:** 200 PASS / 0 FAIL (was 196; +4 FIN-H tests)

| Acceptance ID | Requirement | Result | Evidence |
|---|---|---|---|
| ACC-INV-001-FIN-H-RISK-01 | Authoritative risk facts resolved server-side | PASS | `risk-facts.ts` + `biz-finance-risk-facts.test.ts` |
| ACC-INV-001-FIN-H-RISK-02 | Client risk facts rejected | PASS | `rejectClientRiskFactSupply` |
| ACC-INV-001-FIN-H-RISK-03 | SubmitApprovalRequest snapshots classification | PASS | `_approvalMeta.riskClassification` |
| ACC-INV-001-FIN-H-EXEC-01 | Real approved RecordOpeningCash via executeApprovedCommand | PASS | PostgreSQL domain handler commit |
| ACC-INV-001-FIN-H-EXEC-02 | Idempotent approved replay | PASS | `idempotentReplay: true` |
| ACC-INV-001-FIN-H-EXEC-03 | Revoked requester blocked | PASS | `REQUESTER_REVOKED` |
| ACC-INV-001-FIN-H-GATE-01 | Finance command gate passes risk into D-12 eval | PASS | `command-executor.ts` |
| Opening/settlement/FX/tax/correction full frozen matrices | Mandatory P3.2–P3.7 matrices | NOT_EXECUTED / scoped prior | F-P32…F-P38 gaps remain |
| DEC-FIN-OVERPAY-01 combined settle+advance | Atomic excess confirmation | BLOCKED | `COMBINED_OVERPAY_EVIDENCE_INCOMPLETE` |
| EXPENSE_CLEARING / GRNI / statutory | Unresolved contracts | BLOCKED / DEFERRED | AMD-INV-001 UNRESOLVED |

## Explicit non-claims

- Not `business-v1-p3-8-complete`
- Not full `business-v1-finance-hardening-verified` (full mandatory matrices incomplete)
- Combined overpay runtime still blocked
- Inventory valuation paths still gated