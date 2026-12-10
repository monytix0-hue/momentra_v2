# WP-P2.4 Revocation Verification

## In-process cache

Mutations (`AssignRole`, `RevokeAccess`, invite mint/redeem, settings where applicable) call `invalidateCompanyAuthzCache(companyId)`.

## Multi-instance / DB-backed freshness

In-process invalidation alone is **insufficient** across backend processes: a second process can retain a stale Allow under an old cache key.

Approved minimum correction (no Redis):

- `createAuthzCacheStore()` — isolated per-process stores for testing two instances.
- `membershipFreshnessToken({ membershipVersion, membershipStatus, companyStatus })` derived from DB stamps.
- Cache `get`/`set` **require** a non-empty freshness token matching the entry.
- Inactive/revoked membership or CLOSED company → empty token → fail closed (no cacheable Allow).
- Callers that re-read membership/company from Postgres after revocation obtain a new (or empty) token and miss on both instances.

Verified in `biz-authorization.test.ts`:

1. Actor authorized; both instance A and B cache under token T1.
2. Revoke via instance A path + local invalidate.
3. Instance B still holds T1 entry (proves invalidate-only gap).
4. DB-derived after-token is empty; lookup with current token misses on A and B.
5. Authoritative HTTP company read for revoked member → 404 Deny.

Sensitive mutations continue to use transaction-time membership locks (`lockCompanyMemberships` ORDER BY `membership_id` FOR UPDATE) rather than cache.

## Moment grants

Revoked moment grants denied on restricted evaluation (SEC-P16-ATC-009/010).

## Policy version

Stale `policyVersion` → Deny (`stale_policy_version`).
