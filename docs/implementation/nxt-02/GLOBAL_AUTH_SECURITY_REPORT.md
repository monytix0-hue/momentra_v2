# GLOBAL_AUTH_SECURITY_REPORT

## Wired to production contracts
- Firebase email/password sign-in
- Firebase Google sign-in
- Firebase createUser + sendEmailVerification
- Firebase sendPasswordResetEmail (UI always generic — no account enumeration)
- Bootstrap via existing MeRepository / APIClient

## Local device security (not server authz)
- App lock PIN stored in `LocalSecurityPreferences.localPin`
- Hide balances preference
- Auto-lock minutes field reserved

## Gated / honest
- Biometric unlock: UI present; Android does not fake OS success
- Password reset oobCode deep link: preview path only
- Connected services / data export-deletion: gated until contracts exist
- Business: fail-closed

## Identifiers
Application IDs unchanged (`com.example.momentra` / Momentra_next bundle).
