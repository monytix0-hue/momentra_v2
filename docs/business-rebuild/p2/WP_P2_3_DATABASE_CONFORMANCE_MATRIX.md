# WP-P2.3 Database Conformance Matrix

| Object | Action | Result |
|---|---|---|
| `biz.company` | REUSE V107 | PASS |
| `biz.company_membership` | REUSE V107 | PASS |
| `biz.company_invite` | REUSE V107 | PASS |
| New tables | None | N/A |
| New migrations | None | N/A |
| V103 | Not executed | count **0** |
| Company FK → membership/invite | Preserved | PASS |
| UNIQUE(company_id, user_id) | Enforced | PASS |
| UNIQUE(invite code hash) | Enforced | PASS |
| Membership status check ACTIVE/INVITED/REVOKED | Enforced | PASS |
| Company status ACTIVE/SUSPENDED/CLOSED | Enforced | PASS |
| Legacy `business.*` | Untouched | PASS |
