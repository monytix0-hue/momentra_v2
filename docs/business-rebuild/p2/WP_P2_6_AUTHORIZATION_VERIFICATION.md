# WP-P2.6 Authorization Verification

Reuses AUTHZ-EVAL-01 (`assertAuthorized` / `evaluateAuthorization`) and WP-P2.4 role grants.

## Mutation path
1. Server-derived `ctx.userId` only (client `actorUserId` / `ownerUserId` spoof → 403)
2. Active company membership loaded then `FOR UPDATE` (revocation race)
3. Company status must be ACTIVE
4. Optional Moment loaded; RESTRICTED requires grant
5. Required permissions:
   - Master writes: `PERM-MASTER-WRITE`
   - Location create: `PERM-MASTER-WRITE` + `PERM-LOC-WRITE`
6. Owner/Admin restricted-Moment bypass does not skip action/company/location checks

## Query path
- `PERM-MOMENT-READ` before filter/count/pagination
- Restricted Moment without grant → Moment not found (no existence leak)
- Cross-company companyId → Company not found
- Party contact/tax fields returned only when actor has `PERM-MASTER-WRITE` or `PERM-GOV-MEMBER-READ`

## Verified behaviors
- Unauthorized CreateProduct → 404/403
- Cross-company category association → 400
- Concurrent membership lock on write
- Stale `expectedVersion` on UpdateProduct → 409
