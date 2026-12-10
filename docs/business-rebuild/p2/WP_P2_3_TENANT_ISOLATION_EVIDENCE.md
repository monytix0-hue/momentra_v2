# WP-P2.3 Tenant Isolation Evidence

- List companies filters `user_id = ctx.userId AND status = ACTIVE` before projection.
- Get/context/memberships require ACTIVE membership for path `companyId`.
- Unauthorized and missing company share `404 RESOURCE_NOT_FOUND` + generic message.
- Revoke refuses membership IDs outside the path company.
- Invite redeem binds membership to invite’s `company_id` only.
- No global request-scoped company context store.
