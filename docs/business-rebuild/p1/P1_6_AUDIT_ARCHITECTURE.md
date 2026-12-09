# P1.6 Audit Architecture

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Append-only audit families

Membership, role, approval, financial correction, and admin inspect actions append immutable audit events.

| eventType | appendOnly |
|---|---|
| biz.v1.company.RoleAssigned | True |
| biz.v1.company.AccessRevoked | True |
| biz.v1.approvals.ApprovalApproved | True |
| biz.v1.finance.FinancialCorrectionPosted | True |

Aligns with P1.3 outbox contract — sensitive fields never logged in plaintext.
