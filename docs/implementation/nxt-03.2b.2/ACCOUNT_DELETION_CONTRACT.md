# ACCOUNT_DELETION_CONTRACT

**Package:** NXT-03.2B.2  
**Status:** Determined from locked launch decisions, shipped DPDP erasure semantics, live `eraseMe` / preflight, S7, native live deletion copy, and Global App States V1.4.  
**Master V1.7:** `Momentra_Master_Unified_V1_7_Complete.html` embeds Global App States V1.4. The Master V1.7 handbook has no separate Delete account string.  
**Ambiguity stop:** Not required. Destructive personal operations, shared ownership, and retained financial records are specified below.

This contract is the repair target. Privacy and Terms remain DRAFT pending counsel. Locked engineering language is `docs/legal/LAUNCH_DECISIONS.md` plus `docs/legal/DPDP_COMPLIANCE_NOTE.md`.

## 1. Source hierarchy

| Source | Role |
|---|---|
| `docs/legal/LAUNCH_DECISIONS.md` | Locked deletion policy |
| `docs/legal/DPDP_COMPLIANCE_NOTE.md` | Shipped erasure / left-shared / retained lists |
| `docs/legal/DPDP_ERASURE_RUNBOOK.md` | Self-serve path and shared-graph retention |
| `web/legal/privacy.html` | DRAFT public wording; aligned with the locked lists |
| `GET /v1/me/erasure-preflight` + `DELETE /v1/me` | Live command contract |
| S7 `DELETE /me performs principal-owned erasure` | Original API acceptance |
| Global App States V1.4 `deleteAccountPreview()` | Approved settings prototype |
| Live Android/iOS Account hubs | Connected deletion UX already shipped outside NXT preview |

## 2. Confirmation

Live connected flow:

1. User opens Account → Delete account.
2. Client calls `GET /v1/me/erasure-preflight`.
3. If blockers exist, deletion stays disabled until organizer/owner transfer.
4. Client shows what will be erased and that shared Group/Business content stays for others.
5. User confirms with a destructive confirmation control.

Global V1.4 / NXT preview flow:

- Sheet title: Delete account preview.
- Warning: account deletion is irreversible in production.
- Prototype confirmation does not delete an account.
- Toast: Deletion preview only / No account was deleted.

NXT preview remains preview-only in this package. Connected deletion lives on the existing Account hubs. This package does not redesign either UI.

## 3. Reauthentication

Global V1.4 and Master V1.7 do not require a second password, PIN, or OTP before deletion confirmation.

Live Android and iOS deletion also do not require a separate reauthentication step beyond the already authenticated session and the confirmation control.

This package does not add a new reauthentication challenge.

## 4. Active session invalidation

After a successful `DELETE /v1/me`:

- The profile status is `DELETED`.
- Authenticated `/v1` requests for that identity are rejected.
- The client then signs out locally and returns to the authentication entry point.

Backend Firebase refresh-token revocation is not part of the current API. Session invalidation on the API is fail-closed profile status. Client local logout remains required.

## 5. Device and push-token removal

Locked launch language: **revoke devices**.

DPDP note and DRAFT privacy: **devices/push tokens** are erased.

Compatible implementation under V033 `push_token TEXT NOT NULL`:

- Delete the principal's `platform.user_device` rows.
- Do not write `push_token = NULL`.
- Do not write placeholder tokens.
- Do not alter historical V033 SQL.
- Do not make the column nullable without a separately approved migration.

Existing `revokeDevice` remains the live per-device sign-out mechanism: it sets `revoked_at` and keeps the token. Account deletion uses a stronger principal-owned removal: the device rows and token bytes are deleted. Notification delivery already ignores missing or revoked devices.

## 6. Personal profile

Erased / anonymized:

- `status = DELETED`
- `display_name`, `birth_year`, `location_text` cleared
- `location_consent_granted = false`
- `push_notifications_enabled = false`
- email replaced with `erased-<id>@deleted.momentra.local`
- tombstone `user_id` retained

`ensureUserProfile` must not resurrect a DELETED row. Authenticated access after deletion is rejected.

## 7. Financial accounts and transactions

Financial accounts, expenses, refunds, settlements on Personal ledgers, and related finance rows are **not** on the erased list.

They remain attached to the tombstone UUID. They are not reassigned. Other users' accounts and transactions are untouched.

S7 does not require finance row deletion. This package preserves the NXT-03.2A selected-account and refund-association contract.

## 8. Personal Activity

Personal Activity rows in `projection.recent_activity` are command-side authoritative and are **not** on the erased list. They remain on the tombstone UUID. Workers still do not write Activity.

## 9. Personal budgets, bills, and goals

Personal budgets, bills, and goals are **not** on the erased list. They remain on the tombstone UUID. Shared Group goals stay with the Group.

## 10. Group ownership and membership

Preflight blockers:

- `GROUP_ORGANIZER_TRANSFER_REQUIRED` when the user is organizer/co-organizer/`organizer_user_id` and other active members remain.
- Sole-member Groups: the Group moment is marked `DELETED` and the user's membership is `LEFT`.

Non-leader memberships: membership `LEFT`. Shared Group records stay for remaining members.

## 11. Shared expenses, settlements, memories, contributions

Shared Group expenses, settlements, memories, and contributions remain for other participants. Account deletion does not DROP/TRUNCATE shared graphs and does not delete another user's personal data.

The deleting user's membership ends. Organizer transfer is required before deletion when others remain.

## 12. Business

Business remains fail-closed on live Business HTTP surfaces (501). This package does not modify Business modules.

Existing `eraseMe` company-membership leave and `COMPANY_OWNER_TRANSFER_REQUIRED` preflight stay as implemented. No Business feature work.

## 13. Firebase identity

Live clients delete the Firebase user after `DELETE /v1/me` succeeds:

- Android `AccountHubSheet`: `FirebaseAuth.currentUser.delete()` after `softDeleteMe()` success.
- iOS `AccountDeleteView`: `Auth.auth().currentUser?.delete()` after `softDeleteMe()` success.

The API does not delete Firebase identities. Isolated tests use `X-Dev-Firebase-Uid` and do not delete real Firebase users.

If Firebase deletion fails after API success, the API tombstone remains. Subsequent API access is rejected because the profile is `DELETED`. Native retry of Firebase delete is a client concern and is recorded in the parity report.

## 14. Retry and interrupted deletion

- `DELETE /v1/me` runs in one database transaction.
- A required write failure rolls back. The API does not return success.
- After rollback, the profile stays `ACTIVE` and a later retry can complete.
- After success, a repeated deletion request is rejected because the account is `DELETED`.
- A 200 response is returned only after the tombstone update, audit, and `AccountErased` outbox insert succeed in the same transaction.

## 15. Erase vs retain

| Class | Action |
|---|---|
| Profile PII | Anonymize tombstone |
| Devices / push tokens | Delete principal device rows |
| Consents | Withdraw |
| Notification inbox | Delete principal rows |
| Personal-only moments | Mark `DELETED`; drop personal projection rows |
| Sole-member Groups | Mark moment `DELETED`; membership `LEFT` |
| USER-scoped media | Mark `EXPIRED`; best-effort storage delete |
| Shared Group/Business content | Leave membership; retain for others |
| Organizer/owner with other members | Block until transfer |
| Financial accounts, expenses, refunds | Retain on tombstone UUID |
| Personal Activity | Retain on tombstone UUID |
| Personal budgets, bills, goals | Retain on tombstone UUID |
| Audit / security events | Retain |
| Shared MOMENT/COMPANY media still referenced | Retain |

## 16. Out of contract for this package

- Nullable `push_token` migration
- Historical V033 rewrite
- Original 498-event backlog processing
- Historical Activity repair
- NXT-03.2E / NXT-04
- Native UI redesign
- Real Firebase identity deletion
- Business functionality changes
