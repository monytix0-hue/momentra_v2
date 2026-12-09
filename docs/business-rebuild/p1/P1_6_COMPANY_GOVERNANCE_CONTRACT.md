# P1.6 Company Governance Contract

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Governance actions

| action | permissionIds |
|---|---|
| create_company | PERM-AUTH-SESSION |
| assign_owner | PERM-GOV-OWNER |
| invite_member | PERM-GOV-MEMBER-WRITE |
| configure_approval_policy | PERM-GOV-SETTINGS-WRITE,PERM-GOV-OWNER |
| transfer_ownership | PERM-GOV-OWNER |

## Owner protections

- Prevent removal of the **last eligible Owner** without a valid ownership transfer.
- **Ownership transfer** requires `PERM-GOV-OWNER` and confirmation.
- Company deletion must not cascade through financial/inventory history without an approved retention contract.

## Approval configuration

Company approval policies are configurable per **D-12** — see `approval-policy-registry.json`.
