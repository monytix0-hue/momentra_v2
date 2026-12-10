# WP-P2.3 Authorization Evidence

Minimum policy (not full WP-P2.4 engine):

| Operation | Authn | Authz rule |
|---|---|---|
| CreateCompany | Required | Any authenticated session (PERM-AUTH-SESSION) |
| List/Get/Context | Required | ACTIVE membership for target company |
| UpdateCompanySettings | Required | ACTIVE OWNER or ADMIN |
| InviteCompanyMember | Required | ACTIVE OWNER or ADMIN; Owner-only for Owner invites |
| RedeemCompanyInvite | Required | Authenticated; invite OPEN + unexpired |
| RevokeAccess | Required | ACTIVE OWNER or ADMIN; last-Owner invariant |

Rejected:

- Client `ownerUserId` / `actorUserId` spoof when ≠ server identity  
- Cross-company reads/writes without membership (404 mask)  
- Revoked membership subsequent access  
- Feature flag used as permission (explicitly `isAuthorization: false`)
