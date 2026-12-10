# AMD-D12-001 — Risk Classification Contract

Implementation: `backend/typescript/src/modules/biz/risk-classification.ts`

| Item | Contract |
|---|---|
| Vocabulary | LOW, MEDIUM, HIGH, CRITICAL |
| Authority | Server-derived only |
| Client supply | Rejected (`CLIENT_RISK_FORBIDDEN`) |
| AI / numeric scores | Forbidden |
| Foundation classifiers | None approved → `UNAVAILABLE` / `NO_APPROVED_CLASSIFIER` |
| Fallback | No automatic LOW |
| Policy requiring risk | Fail-closed when UNAVAILABLE |
