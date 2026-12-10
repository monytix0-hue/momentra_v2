# WP-P2.3-C Security Review

## Invitation security

| Control | Verification |
|---|---|
| CSPRNG | `crypto.randomBytes(18)` → base64url (~144 bits entropy) |
| Unpredictable | Independent of company/membership IDs |
| At-rest storage | SHA-256 hex only in `biz.company_invite.code` |
| List exposure | Membership/company list queries never return invite codes |
| Mint response | Raw code returned once to authorized inviter only |
| Audit snapshot | Omits raw code |
| Log exposure | Narrow fix: `redactRequestPath` + `inviteCode` key redaction; errorHandler uses redacted paths |
| Expiration | `expires_at` enforced on redeem |
| Single-use | Invite row `FOR UPDATE` then status → `ACCEPTED` |
| Concurrent redeem | Second acceptor fails (`Invitation is not open`) |
| Privileged invite | Only OWNER may invite OWNER |
| Email/phone binding | Deferred — not in V107 columns (documented) |

## Revocation

| After revoke | Behavior |
|---|---|
| getCompany / context | 404 mask |
| listCompanies | Excludes REVOKED (`status = 'ACTIVE'` filter) |
| Soft delete | `status = REVOKED` preserved |

## Last Owner

| Mechanism | Present |
|---|---|
| Ordered `FOR UPDATE` on all company memberships | Yes |
| Recount ACTIVE OWNER under lock | Yes |
| Concurrent dual-Owner revoke | ≤1 success; ≥1 Owner remains |

## Tenant / API

| Control | Present |
|---|---|
| Server-derived actor | Yes |
| Client owner/actor/companyId spoof on create | Rejected |
| Feature flag ≠ authorization | `isAuthorization: false` |
| AssignRole / finance | Fail-closed 501 |
| Legacy quarantine | Intact |

## Narrow corrections applied in WP-P2.3-C

1. Redact company invite codes from request path logs (`sensitive-redaction.ts`, `errors.ts`, `logging.ts`).
2. Reject client-supplied `companyId` on CreateCompany.
3. Hygiene + acceptance coverage for the above.
4. Idempotent invite replay persists redacted payload (`inviteCode`/`invitePath` null) via `runCommand.persistResult`.
5. Revalidate actor manage/settings authority under `FOR UPDATE` membership locks before invite/settings/revoke side effects.
6. Redeem rejects non-`ACTIVE` companies (including `SUSPENDED`).
