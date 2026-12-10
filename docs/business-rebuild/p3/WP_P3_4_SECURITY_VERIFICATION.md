# WP-P3.4 Security Verification

Skill path: Security reviewer (authz, validation, audit for finance settlement).

## Findings

| Check | Result |
|---|---|
| Auth middleware | Commands require authenticated user (`X-Dev-Firebase-Uid` local-only; Firebase JWT production path unchanged) |
| Tenant isolation | Company membership + company_id on obligation/settlement/journal |
| Authorization | `assertAuthorized` action `SettleObligation`, required `PERM-FIN-POST`, Moment grant |
| Own Campaign | Hard 403 `OWN_CAMPAIGN_COLLECTION_FORBIDDEN` |
| Input validation | Zod `settleObligationSchema`; decimal-safe money; ISO currency |
| Secrets | No new credentials; no .env edits |
| Audit | `BIZ_COLLECTMONEY` / `BIZ_PAYSOMEONE` audit actions + afterSnapshot |
| Financial redaction | Replay path continues to redact invite secrets; settlement payloads are operational amounts only |
| Cross-company | Obligation company mismatch → 404/not found |
| Incomplete accounting | Fail closed — not settlement-eligible |
| Over-settlement | Hard block; not approval-overridable |
| Idempotency | Platform record + biz mirror; resourceType `SETTLEMENT` |

## Residual risks / gaps

- Cash/bank overdraft / availability policy not separately enforced beyond account eligibility
- Settlement risk classifier UNAVAILABLE
- AllocateAdvance absent (cannot silently over-allocate advances)
- Production posting still gated by release holds
