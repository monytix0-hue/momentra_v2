# WP-P2.4 Role Assignment Security Report

Command: AssignRole · POST `/v1/biz/companies/{companyId}/roles`

Enforced:
- PERM-GOV-MEMBER-WRITE via membership authz
- Locked-actor revalidation
- Delegation subset (`canDelegateRole`); Owner-only for ROLE-TPL-OWNER
- No self-assignment
- No client permission/role claims
- No custom roles
- Last-Owner demotion protection
- Audit `BIZ_COMPANY_ROLE_ASSIGN` + cache invalidation

Invite issuance uses the same delegation rules.
