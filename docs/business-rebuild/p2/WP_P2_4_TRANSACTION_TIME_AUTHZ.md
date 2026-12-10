# WP-P2.4 Transaction-Time Authorization

AssignRole / Invite / Settings / Revoke / Redeem:

1. Preliminary `assertCan*` (membership + permission) from live DB.
2. `lockCompanyMemberships` — `ORDER BY membership_id FOR UPDATE` (consistent lock ordering).
3. Locked-actor revalidation (`assertLockedActorCanManageMembers` / settings equivalent) before mutation.
4. Owner-affecting demotion/revoke: `countActiveOwners(locked)` only — **no unlocked recount**.
5. Cache invalidate after commit; authorization freshness for other processes uses DB membership/company stamps (`membershipFreshnessToken`), not in-process invalidate alone.
