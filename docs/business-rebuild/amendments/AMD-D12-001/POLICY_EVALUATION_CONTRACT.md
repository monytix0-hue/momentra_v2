# AMD-D12-001 — Policy Evaluation Contract

Implementation: `backend/typescript/src/modules/biz/approval-policy.ts`

## Context (server-derived)
company, moment, action, amount, currency, quantity, UOM, requester role (authoritative membership), location, risk classification, resource ids/versions, evaluation time, policy versions.

## Outcomes
- `APPROVAL_REQUIRED`
- `NO_POLICY` / no policy approval required
- `EVALUATION_BLOCKED` (fail-closed on unresolved required evidence)

## Precedence (PD-D12-06)
Evaluate all applicable policies. Any satisfied `requires_approval=true` wins. A `requires_approval=false` rule never suppresses a mandatory match. Deterministic ordering for audit evidence.

## Predicates
- Exact currency (no FX)
- Quantity `>=` with authorized compatible UOM conversion only
- Role exact ROLE-TPL-* match
- Location exact tenant-aware match
- Risk exact class when classification available; else blocked if policy requires risk

## Invalidation
P2.8 semantics preserved; impact detection extended to new dimensions.
