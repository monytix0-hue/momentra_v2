# BACKEND_WRITE_ALLOWLIST

**Package:** NXT-03.2B.2  
**Rule:** Only the files listed here may be written for this package. Implementation is not committed until review.

## Source

| File | Allowed change |
|---|---|
| `backend/api/src/modules/account/service.ts` | Stop writing `push_token = NULL`. Delete the principal's device rows so token bytes are removed under V033 NOT NULL. Keep principal-owned erasure otherwise unchanged. Forget the warm profile cache after tombstone. |
| `backend/api/src/api/v1/router.ts` | Run `DELETE /v1/me` inside `withTransaction` so a required-write failure rolls back and cannot return success. |
| `backend/api/src/api/middleware/auth.ts` | Reject authenticated `/v1` access when `core.user_profile.status = 'DELETED'`. |

## Tests

| File | Allowed change |
|---|---|
| `backend/api/tests/nxt-03.2b.2-account-deletion.test.ts` | New isolated acceptance suite. Does not weaken S7 assertions. |

## Documentation and evidence

| Path | Allowed change |
|---|---|
| `docs/implementation/nxt-03.2b.2/**` | Package reports and evidence only. |

## Explicitly not writable

- `frds/migrations/shared/V033__forward_rls_grants_devices_media.sql`
- Any new migration
- `frds/migrations/shared/V129__user_profile_account_fields.sql`
- `frds/migrations/personal/V130__personal_money_goal_target_and_bill.sql`
- Business modules, Business routers, Business isolation helpers
- Android / iOS native UI
- Original protected Postgres volume / 498-event backlog
- Projection worker Activity writes
- S7 / Personal / Group historical assertions
