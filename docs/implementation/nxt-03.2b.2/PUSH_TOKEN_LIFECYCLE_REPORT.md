# PUSH_TOKEN_LIFECYCLE_REPORT

**Package:** NXT-03.2B.2

## Ownership

`platform.user_device` rows belong to one `core.user_profile.user_id`. RLS policy `user_device_own` restricts `momentra_app` to `user_id = security.current_user_id()`. Registration writes only the authenticated user.

## Lifecycle

| Step | Mechanism | Token bytes |
|---|---|---|
| Register | `POST /v1/me/devices` → `registerDevice` | Stored. Empty re-register keeps the existing token. |
| Duplicate token | Same FCM token on another device row | Duplicate row `revoked_at` set. Token kept. |
| User revoke | `revokeDevice` | `revoked_at` set. Token kept. |
| Stale worker revoke | Notification worker, unused > 30 days | `revoked_at` set. Token kept. |
| Delivery | Worker selects `revoked_at IS NULL` and non-empty token | Uses live tokens only. |
| Account deletion (before repair) | `eraseMe` writes `push_token = NULL` | Fails V033 NOT NULL. |
| Account deletion (repair) | Delete principal device rows | Token bytes removed with the row. |

## Why deletion removes rows

Locked launch language is “revoke devices.” DPDP note and DRAFT privacy also require devices/push tokens to be erased. `revokeDevice` is the supported live removal for an active session and keeps the token. Account deletion needs token erasure. V033 forbids NULL. Deleting the principal's device rows is the compatible removal.

## Not used

- Nullable column migration
- Placeholder tokens
- Historical V033 edit
- Suppressed constraint errors
