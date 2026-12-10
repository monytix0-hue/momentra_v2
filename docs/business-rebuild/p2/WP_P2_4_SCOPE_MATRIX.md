# WP-P2.4 Implementation Scope Matrix

| Item | Classification | Notes |
|---|---|---|
| AUTHZ-EVAL-01 central evaluator | IMPLEMENT_NOW | `biz/authz/authorize.ts` |
| 11 ROLE-TPL-* templates | IMPLEMENT_NOW | Frozen p16 role-registry |
| 48 PERM-* definitions + evaluation | IMPLEMENT_NOW | Frozen p16 permission-registry; capabilities not activated |
| Role→permission matrix | IMPLEMENT_NOW | Frozen p16 role-permission-map |
| AssignRole command + POST /companies/:id/roles | IMPLEMENT_NOW | |
| Integrate Create/Update/Invite/Redeem/Revoke | IMPLEMENT_NOW | Delegation + ROLE-TPL storage + cache invalidation |
| list/get/memberships/context | EXISTING_REUSE | Membership revalidation retained |
| Financial visibility (5 levels) | IMPLEMENT_NOW | Foundations; no finance APIs |
| Restricted Moment gate + Owner/Admin bypass | IMPLEMENT_NOW | Fixtures via `biz.business_moment` + `biz.moment_grant` |
| Approval independence SEC-P16-05 | IMPLEMENT_NOW | Policy helpers; engine deferred |
| Emergency dormant SEC-P16-04 | IMPLEMENT_NOW | activationEnabled=false |
| Offline windows constants | IMPLEMENT_NOW | No evidence issuance (WP-OFF blocked) |
| In-process authz cache | IMPLEMENT_NOW | No Redis |
| New DB migrations / tables | NOT_APPLICABLE | Reuse V106/V107 |
| Moment create/activation | DEFERRED | WP-P2.5 |
| Approval policy management | DEFERRED | Later WP |
| Finance/inventory/workers | DEFERRED | Later WP |
| Custom roles | NOT_APPLICABLE | Rejected |
