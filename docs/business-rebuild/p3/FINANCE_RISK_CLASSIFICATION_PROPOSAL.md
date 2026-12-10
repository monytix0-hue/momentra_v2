# Finance Risk Classification Proposal (design-only)

Vocabulary (approved): LOW / MEDIUM / HIGH / CRITICAL.  
Authority: server-derived only (AMD-D12-001). Client risk rejected. No AI/numeric scores. No automatic LOW.

## Current truth

`classifyCommandRisk` → `UNAVAILABLE` / `NO_APPROVED_CLASSIFIER` for all commands.  
Policies requiring risk fail-closed.

## Source review

| Area | Approved deterministic rules? | Notes |
|---|---|---|
| Opening AR/AP | **None** | Product decision |
| Settlements CollectMoney/PaySomeone | **None** beyond integrity rejects | Thresholds may be approval-policy config, not risk class |
| Opening corrections | Assigned P3.7 | Not classified yet |
| Backdated entries | Not frozen as risk map | Integrity vs risk distinction required |
| Hard integrity failures | Remain **rejections** (validation/governance) | Not remapped to HIGH/CRITICAL |

## Proposed matrix (requires product approval; do not implement)

| Command | Facts | Proposed class | Reason code | Version | Missing evidence |
|---|---|---|---|---|---|
| RecordOpeningReceivable | amount, currency, moment type, capability | *(product)* | OPENING_AR_BASELINE | v0-proposal | → EVALUATION_BLOCKED if policy needs risk |
| RecordOpeningPayable | same | *(product)* | OPENING_AP_BASELINE | v0-proposal | same |
| CollectMoney / PaySomeone | amount, currency, obligation journal-backed | *(product)* | SETTLEMENT_* | v0-proposal | Block if incomplete accounting |
| Backdated opening effective date | effective < accounting start | *(product)* possibly HIGH | OPENING_BACKDATE | v0-proposal | Reject if date invalid |

Monetary thresholds: only if explicitly approved **and** configurable via approval policy — not hardcoded classifier constants.
