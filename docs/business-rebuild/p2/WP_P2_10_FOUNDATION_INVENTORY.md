# WP-P2.10 Foundation Inventory (P2.1–P2.9)

| Package | Tag / checkpoint | Scope complete? | Commands Δ | Tables Δ | Notes |
|---|---|---|---|---|---|
| WP-P2.1 | business-v1-p2-1-complete | Isolation / quarantine | — | — | Legacy `/v1/business` 501 |
| WP-P2.2 | business-v1-p2-2-complete | Schema foundation | — | V106 | biz schema |
| WP-P2.3 | business-v1-p2-3-complete | Company workspace | Create/Invite/Redeem/Revoke/Settings | V107 | Membership |
| WP-P2.4 | business-v1-p2-4-complete | Authz | AssignRole | grants | 11 roles / 48 perms |
| WP-P2.5 | business-v1-p2-5-complete | Moment lifecycle | Setup/Activate/Close/… | V108 | 5 types |
| WP-P2.6 | business-v1-p2-6-complete | Master data | Product/Material/… | V109 | No stock |
| WP-P2.7 | business-v1-p2-7-complete | Command infra | gateway + mirror | V110 | 24→ then +masters |
| WP-P2.8 | `2f856a49…` / p2-8-complete | Approvals + audit | +5 lifecycle | V111 | 29 total |
| WP-P2.9 | `2e74df55…` / p2-9-complete | Events + outbox | 29 unchanged | 0 new | 26+1+1 events |

**Completed package scope ≠ complete product.** Finance, inventory, industry workflows, projections, Memory, Attention, AI remain deferred.

## Current foundation constants

| Metric | Value |
|---|---|
| Executable commands | **29** |
| Biz BASE TABLEs | **17** |
| Canonical registered events | **26** |
| Extension evidence | **1** (`ApprovalRequestsStaled`) |
| Security audit events | **1** (`RestrictedMomentOwnerAdminBypass`) |
| Moment types | **5** |
| Role templates | **11** |
| Permissions | **48** |
| Authz policy | AUTHZ-EVAL-01 |
| Workers / schedulers | DISABLED |
