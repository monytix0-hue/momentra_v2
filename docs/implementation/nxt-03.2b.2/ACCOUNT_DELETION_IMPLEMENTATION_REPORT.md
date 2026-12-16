# ACCOUNT_DELETION_IMPLEMENTATION_REPORT

**Package:** NXT-03.2B.2  
**Commit:** none. Implementation remains uncommitted pending review.  
**Migration:** none. Historical V033 SQL is unchanged.  
**Business:** unchanged.

## Files written

Allowlist: `BACKEND_WRITE_ALLOWLIST.md`.

| File | Change |
|---|---|
| `backend/api/src/modules/account/service.ts` | Replaced `push_token = NULL` with `DELETE FROM platform.user_device WHERE user_id = $1`. Forgot the warm profile cache after tombstone. |
| `backend/api/src/api/v1/router.ts` | `DELETE /v1/me` now runs `eraseMe` inside `withTransaction(..., ctx.userId)`. |
| `backend/api/src/api/middleware/auth.ts` | Authenticated requests for `status = 'DELETED'` return 401 `Account deleted.` `optionalAuthMiddleware` now forwards `AppError` instead of swallowing it. |
| `backend/api/tests/nxt-03.2b.2-account-deletion.test.ts` | New isolated acceptance suite. S7 assertions were not edited. |
| `docs/implementation/nxt-03.2b.2/**` | Package reports and evidence. |

## Push-token repair

V033 keeps `platform.user_device.push_token TEXT NOT NULL`.

The live repair deletes the authenticated user's device rows. That removes token bytes without:

- writing `NULL`
- writing a placeholder token
- altering V033
- adding a nullable-column migration
- suppressing the database error

`revokeDevice` remains the live per-device sign-out path and still keeps the token while setting `revoked_at`. Account deletion uses the stronger principal-owned removal required by the DPDP erased list.

## Transaction and false-success protection

A required write failure now rolls back the whole `DELETE /v1/me` transaction. The API returns 200 only after tombstone, audit, and `AccountErased` outbox insert succeed together.

After a successful deletion, later authenticated calls are rejected because the profile is `DELETED`. `ensureUserProfile` uses `INSERT ... ON CONFLICT DO NOTHING`, so it does not resurrect a DELETED row.

## Not done in this package

- Schema migration
- Native UI edits
- Real Firebase identity deletion
- Original 498-event processing
- Historical Activity repair
- Business feature work
- Commit or push of the deletion repair
