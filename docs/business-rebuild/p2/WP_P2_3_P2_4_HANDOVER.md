# WP-P2.4 Handover (from WP-P2.3)

**Next eligible package:** `WP-P2.4` — Roles and authorization

## Provided by WP-P2.3

- Company create / settings / list / get / context
- Membership list + invite mint/redeem + revoke
- Last-Owner protection under row locks
- Minimum OWNER/ADMIN/MEMBER role codes on memberships
- `/v1/biz` company routes; other routes remain fail-closed

## WP-P2.4 must

- Implement AssignRole and full permission evaluation
- Not weaken Company Workspace tenant isolation
- Not treat feature flags as authorization
- Keep legacy Business quarantine

## Do not start WP-P2.4 without explicit authorization
