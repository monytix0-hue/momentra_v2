# WP-P2.3 Concurrency Evidence

| Scenario | Mechanism | Result |
|---|---|---|
| Duplicate CreateCompany | `runCommand` idempotency | Same `companyId` replayed |
| Settings optimistic concurrency | `expectedVersion` + `version = version + 1` WHERE | 409 on stale |
| Membership uniqueness | UNIQUE(company_id, user_id) | DB reject / guarded redeem |
| Last Owner race | Membership `FOR UPDATE` + recount | Cannot zero Owners |
| Invite single-use | Invite row `FOR UPDATE` then status ACCEPTED | Second accept fails |
