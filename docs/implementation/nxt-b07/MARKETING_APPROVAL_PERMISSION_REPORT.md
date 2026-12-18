# Marketing approval & permission report

## Moment-type governance

| Control | Client Campaign | Own Business Campaign |
|---|---|---|
| `MKT_CLIENT_INVOICE` capability | Eligible when configured | **Forbidden** (capability PUT rejected) |
| `RecordSale` | Role + PERM commercial | **GOVERNANCE_DENIED** |
| `CollectMoney` | Role + PERM-FIN-POST | **GOVERNANCE_DENIED** |
| `RecordExpense` / `PaySomeone` | Allowed under finance perms | Allowed under finance perms |
| Tenant isolation | Cross-company 404/deny | Same (Journey M pattern) |

## Setup-captured policy notes
Guided setup stages include `approvalPolicyNote` for both types. These persist in setupConfig draft notes — they do not invent new approval engine commands.

## Shared approval foundation
Existing Business approval queue utilities remain available where the actor has grants. Campaign-specific mandatory creative/budget/spend approval workflows are **not** assumed for every campaign — apply only when policy configuration requires them.

## Client visibility
Client-facing access must not expose internal costs or vendor records. Native hosts do not add a client portal in B07; when such access is added later, restrict cost/vendor widgets.

## Verdict
Server-side Own commercial denials **PASS**. Full campaign role matrix (owner / finance / creative / read-only / client boundary) device proof **PARTIAL**.
