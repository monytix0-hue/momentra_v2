# WP-P2.8 Approval Policy Evaluation

**Source:** `backend/typescript/src/modules/biz/approval-policy.ts`  
**Decisions:** D-12, SEC-P16-05

## Matching
1. Scope: `company_id` + `action_code` + `currency_code` (exact; **no FX**)
2. Effective window: `effective_from ≤ businessEffectiveOn ≤ effective_to` (or open-ended)
3. Moment: moment-scoped rules preferred over company-wide (`moment_id IS NULL`)
4. Version: highest `version` among equally specific candidates
5. Ambiguity: multiple top-version rules with disagreeing `requires_approval|threshold` → fail closed (`AMBIGUOUS_POLICY`)

## Outcomes
| reasonCode | required | Meaning |
|---|---|---|
| NO_POLICY | false | No matching rule |
| POLICY_NOT_REQUIRED | false | Matched; not required or below threshold |
| ALWAYS_REQUIRED | true | requires_approval with null threshold |
| THRESHOLD_MET | true | amount ≥ threshold (decimal-safe) |
| UNSUPPORTED_AMOUNT | true | amount missing/invalid when threshold present |
| AMBIGUOUS_POLICY | true | Cannot safely choose |

## Gateway integration
`executeBizCommand` calls `assertApprovalGateOrThrow` **before** domain dispatch for all non-approval-lifecycle commands. Amount/currency taken from payload (`defaultPrice`/`defaultCurrencyCode` or `amount`/`currencyCode`).

## Independence (SEC-P16-05)
`assertIndependentApprover` — submitter cannot approve/reject; no Owner/Admin/single-owner exception.
