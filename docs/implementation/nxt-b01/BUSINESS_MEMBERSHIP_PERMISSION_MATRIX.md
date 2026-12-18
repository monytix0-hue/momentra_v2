# BUSINESS_MEMBERSHIP_PERMISSION_MATRIX

**Phase:** NXT-B01  
**Source:** `backend/api/src/modules/biz/authz/role-templates.ts`, `role-permissions.ts`, invite/membership commands.

## Canonical role templates (active)

| Role code | Class | NXT-B01 client treatment |
|---|---|---|
| `ROLE-TPL-OWNER` | Company owner | Full settings chrome; invite; profile OCC |
| `ROLE-TPL-ADMIN` | Authorized administrator | Treated as admin for settings visibility |
| `ROLE-TPL-MANAGER` | Operational | Overview + Moments; settings writes gated client-side, enforced server-side |
| `ROLE-TPL-FINANCE` | Finance-related | Same as operational for workspace shell |
| `ROLE-TPL-SALES` | Operational | Same |
| `ROLE-TPL-PURCHASE` | Operational | Same |
| `ROLE-TPL-INVENTORY` | Operational | Same |
| `ROLE-TPL-PRODUCTION` | Operational | Same |
| `ROLE-TPL-MARKETING` | Operational | Same |
| `ROLE-TPL-CASHIER` | Operational / restricted writer | Same |
| `ROLE-TPL-VIEWER` | Read-only / restricted | Settings writes hidden; API still rejects unauthorized |

Legacy aliases: `OWNER`→OWNER, `ADMIN`→ADMIN, `MEMBER`→VIEWER.

## Membership flows (supported)

| Flow | Endpoint | Client |
|---|---|---|
| Create company → owner membership | `POST /v1/biz/companies` | Android/iOS create sheet |
| Mint invite (code once) | `POST /v1/biz/companies/{id}/invites` | Settings invite CTA (admin/owner) |
| Accept invite code | `POST /v1/biz/company-invites/{code}/accept` | Join sheet |
| List memberships | `GET .../memberships` | Settings |
| Revoke access | `POST .../access/revoke` | API bound; UI revoke list deferred |
| Assign role | `POST .../roles` | API documented; UI role editor gated |

## Invitation edge states

| State | Expected |
|---|---|
| Expired / revoked | Server reject → recoverable/unauthorized UI — **not** empty company |
| Duplicate acceptance / already member | Conflict/structured error |
| QR / deep link `/c/{code}` | Backend + invite path supported; native QR camera **not** claimed in B01 (code entry is) |
| Client-chosen role on join | **Forbidden** — role comes from invite mint |

## Enforcement rule

UI hiding is advisory. Unauthorized direct API calls must fail server-side. Session revocation during active use is cleared on next refresh (generation-scoped loads).
