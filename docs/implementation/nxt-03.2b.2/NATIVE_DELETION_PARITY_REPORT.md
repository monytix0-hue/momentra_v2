# NATIVE_DELETION_PARITY_REPORT

**Package:** NXT-03.2B.2  
**Native code changed:** no  
**Android rebuild:** not required  
**iOS Mac verification:** `NOT_EXECUTED`  
**UI redesign:** none

Live connected deletion is on `Mobile apps/apk` and `Mobile apps/momentra`. NXT Global V4.5 hosts remain preview-only.

## Approved prototype

Global App States V1.4 `deleteAccountPreview()`:

- Sheet: Delete account preview
- Warning: Account deletion is irreversible in production
- Cancel
- Preview confirmation
- Toast: Deletion preview only / No account was deleted

Master Unified V1.7 embeds that Global V1.4 library. The Master V1.7 handbook has no separate Delete account string.

NXT Android `GlobalV11Screens.kt` and NXT iOS `GlobalV11Screens.swift` keep the preview contract: Cancel / Request deletion → toast Deletion not completed / No account was deleted.

This package did not change those preview sheets.

## Live Android — `AccountHubSheet.kt`

Inspected, not edited.

| Contract item | Live behavior |
|---|---|
| Entry | `Delete account…` |
| Preflight | `GET /v1/me/erasure-preflight` before confirm |
| Warnings | Principal-owned erase copy; shared Group/Business stays for others |
| Blockers | Deletion stays disabled until `canErase` |
| Confirmation | `Confirm delete account` |
| Loading | `Deleting…` while the request is in flight |
| Failure | `Delete failed` / server message; no sign-out |
| Success gate | Firebase delete and `onAccountDeleted()` run only after `softDeleteMe()` success |
| Secure logout | Clears API token, age/consent prefs, PIN, retail parks; `onAccountDeleted` calls `onSignOut()` |
| Navigation | Shell closes the account sheet and signs out to the auth entry |

## Live iOS — `AccountHubView.swift` `AccountDeleteView`

Inspected, not edited. Mac run was not executed.

| Contract item | Live behavior |
|---|---|
| Entry | Account → Delete account |
| Checking | `Checking your account…` |
| Warnings | Profile anonymised, devices revoked, personal moments/media removed, consents withdrawn; shared content stays |
| Blockers | Confirm control hidden until blockers are empty |
| Confirmation sheet | `Delete your account?` / `This cannot be undone. Shared content stays for other members.` |
| Loading | `Deleting…` |
| Failure | `errorMessage`; no `onAccountDeleted()` |
| Success gate | Firebase `currentUser?.delete()` and `onAccountDeleted()` run only after `softDeleteMe()` succeeds |
| Secure logout | Clears age/consent prefs, PIN, retail parks; `onAccountDeleted` calls `onSignOut()` |
| Navigation | Shell closes Account and signs out |

## Reauthentication

Global V1.4, Master V1.7, and live Android/iOS do not require a second password, PIN, or OTP. Confirmation is the authenticated session plus the destructive confirm control. This package did not add a new challenge.

## Success timing

Neither live client displays a completed deletion until `DELETE /v1/me` succeeds. A backend 500 or 400 stays on the failure path.

## Gaps

- iOS Mac verification remains `NOT_EXECUTED`.
- Device/emulator UI was not re-run because native source and configuration were unchanged.
- If Firebase user delete fails after API success, the API tombstone remains and later API access is 401. Native retry of the Firebase delete is a client concern; live code currently proceeds to local sign-out after a best-effort Firebase delete.
