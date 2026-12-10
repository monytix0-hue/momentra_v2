# WP-P2.3 Owner Protection Evidence

Invariant: company must retain ≥1 ACTIVE `OWNER` membership.

Enforcement in `revokeAccessCommand`:

1. `assertCanManageMembers`
2. `lockCompanyMemberships` — `SELECT … FOR UPDATE` ordered by `membership_id`
3. Recount ACTIVE OWNER rows under lock
4. Deny when target is OWNER and count ≤ 1
5. Soft-revoke (`status = REVOKED`), never hard-delete

Tests:

- Single last-Owner revoke → `403 GOVERNANCE_DENIED`
- Concurrent dual-Owner revoke race → ≤1 success; ≥1 Owner remains
