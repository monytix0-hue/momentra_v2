# P1.5 Intelligence Security Contract

Every metric, widget, drilldown, attention signal, Memory entry, and Story enforces:

- Company scope, Moment scope, membership, capability, role/grant.
- Financial visibility and restricted Moment policy.
- Source-level authorization.

## Permission map (8; first 80 listed)

| artifact | permission |
|---|---|
| metric | company,moment,capability,role,finance_visibility |
| widget | company,moment,capability,role,finance_visibility |
| drilldown | company,moment,capability,role,finance_visibility |
| attention | company,moment,capability,role,finance_visibility |
| memory | company,moment,capability,role,finance_visibility |
| story | company,moment,capability,role,finance_visibility |
| ai_insight | company,moment,capability,role,finance_visibility |
| export | company,moment,capability,role,finance_visibility |

## Leakage prevention

Block leakage via company totals, comparative metrics, hidden widget counts, drilldown pagination, error responses, caches, AI narratives, Stories, and exports.

P1.6 finalizes the full security/governance matrix — basic tenant and source authorization is **not** deferred.
