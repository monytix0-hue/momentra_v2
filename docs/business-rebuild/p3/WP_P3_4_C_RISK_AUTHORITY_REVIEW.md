# WP-P3.4-C — Opening Risk Classifier Authority Review

## Implementation located

| Field | Value |
|---|---|
| File | `backend/typescript/src/modules/biz/risk-classification.ts` |
| Function | `classifyCommandRisk` |
| Prior rule id (removed) | AMD-FIN-001-RISK-01 / `amd-fin-001.v1` |
| Prior class | MEDIUM (constant for opening commands) |
| Reason code (prior) | `OPENING_BALANCE_EQUITY_OFFSET` |
| Missing evidence | Policies requiring risk → `EVALUATION_BLOCKED` via AMD-D12 |

## Authority gate classification

**B — Proposed rule implemented without explicit class approval.**

Evidence:

1. Product DEC-FIN-RISK-OPEN-01 authorized *deterministic server-derived classification using explicitly approved rules* and fail-closed missing evidence — not a specific MEDIUM class.
2. `FINANCE_RISK_CLASSIFICATION_PROPOSAL.md` stated opening AR/AP had **None** approved deterministic rules; proposed class was `*(product)*`.
3. `FINANCE_PRODUCT_DECISIONS_REQUIRED.md` recommended **Keep UNAVAILABLE until matrix approved**.
4. AMD-FIN-001 `APPROVED_DECISIONS.md` recorded MEDIUM during implementation; that supplement claim does not independently create product class authority beyond DEC language.
5. Runtime previously returned constant MEDIUM for any opening command without fact-conditioned rules → also resembles **C** (constant fallback) once authority is stripped.

## Corrective action (separate history)

- Runtime: `classifyCommandRisk` returns **UNAVAILABLE** / `NO_APPROVED_CLASSIFIER` for all commands including opening and settlement.
- No automatic LOW or MEDIUM fallback.
- Client risk supply still rejected (`rejectClientRiskSupply`).
- AMD-FIN-001 historical checkpoint docs/tags **not rewritten**.
- Settlement risk remains UNAVAILABLE.

## Remaining dependency

Product must approve an explicit command-specific class matrix (opening + settlement + corrections) before any CLASSIFIED result is production-authoritative.
