# ACCOUNT_DELETION_ROOT_CAUSE_REPORT

**Package:** NXT-03.2B.2  
**Defect:** Historical S7 `DELETE /v1/me` HTTP 500  
**Isolated reproduction:** `evidence/api/s7-account-before-repair.log`

## 1. Endpoint and service

| Item | Value |
|---|---|
| Route | `DELETE /v1/me` |
| Router | `backend/api/src/api/v1/router.ts` |
| Service | `accountService.eraseMe` in `backend/api/src/modules/account/service.ts` |
| Alias | `softDeleteMe` calls `eraseMe` |
| Preflight | `GET /v1/me/erasure-preflight` |
| Governance | `ACCOUNT_SOFT_DELETE` |

At reproduction time, `eraseMe` autocommitted each statement through `withDb` → `withUserConnection`. That helper does not `BEGIN`. The 03.2B.2 repair later wrapped `DELETE /v1/me` in `withTransaction`.

## 2. Failure

S7 registers a device, then `DELETE /v1/me` expects 200.

Isolated 03.2B.2 run:

```
DELETE /me status 500
error: null value in column "push_token" of relation "user_device" violates not-null constraint
```

The failing statement is:

```
UPDATE platform.user_device
 SET revoked_at = COALESCE(revoked_at, now()),
     push_token = NULL,
     updated_at = now()
 WHERE user_id = $1
```

## 3. Schema

`frds/migrations/shared/V033__forward_rls_grants_devices_media.sql` defines:

```
push_token TEXT NOT NULL
```

Isolated schema dump: `evidence/sql/00_user_device_schema.txt`. The column remains NOT NULL. Historical V033 SQL is unchanged.

## 4. Partial writes after the 500

Because statements autocommit, the failed S7 user on the isolated database showed:

| Object | After 500 |
|---|---|
| `core.user_profile.status` | still `ACTIVE` |
| display name / birth year / location | still present |
| personal moments | `DELETED` |
| consents | `WITHDRAWN` |
| device row | token present, `revoked_at` null |

Evidence: `evidence/sql/01_partial_*_after_s7_500.txt`

The profile tombstone runs after the device update, so the 500 left personal moments and consents erased while identity remained active. That is a false partial deletion, not a completed erasure.

## 5. Why nullable `push_token` is not the repair

- V033 NOT NULL is the live schema.
- Existing `revokeDevice` already stops delivery by setting `revoked_at` without clearing the token.
- Placeholder tokens are forbidden.
- A nullable migration needs separate approval and is not required if deletion removes the device rows.

## 6. Repair choice

Delete the authenticated user's `platform.user_device` rows. That erases push-token bytes, satisfies the DPDP/privacy token-erasure list, and never writes NULL into a NOT NULL column.

Wrap `DELETE /v1/me` in `withTransaction` so a required failure rolls back.

Reject later authenticated access when profile status is `DELETED`.
