# HISTORICAL_ACTIVITY_GAP_REPORT

**Package:** NXT-03.2D.1  
**Repair executed:** no  
**Original backlog processed:** no

Eight historical Personal events lack the Activity outcome required by verify-then-ACK. They are classified `MISSING_AUTHORITATIVE_ACTIVITY`. SQL: `evidence/sql/02_missing_activity_sql.txt`. Inventory: `evidence/classification/01_missing_activity_events.txt`.

## Identified gaps

| Outbox event | Topic | Domain event | Source expense | Owner | Existing Activity | Expense status |
|---|---|---|---|---|---|---|
| `d097e8b1-15e8-4821-aa76-5b1e043542c8` | PERSONALEXPENSECONTEXTCHANGED | `46da5ac6-773e-4225-b1cd-257c4b6bec91` | `0787cdaa-3f72-464f-afc5-7e63dfc35191` | `897467b1-e9d3-510b-88b0-5267b0bd590d` | Expense Activity exists; `correctionEventId` does not match this event | VOIDED |
| `b07f4f8e-b19b-4ae1-b26a-65a880d60f49` | PERSONALEXPENSECREATED | `7c6064e5-2204-49f6-9d91-73495463cdd1` | refund `08c394d2-78f4-4e76-92e9-396cb705e136` | same owner | none for source event or expenseId | VOIDED refund |
| `661cd52c-0648-44a3-8ef9-93311d52eac8` | PERSONALEXPENSECREATED | `462ed34c-d838-49a7-a430-259771ce3186` | `3e6a6333-f8b2-45ec-998c-54a3ee532cef` | `5dca226f-6b98-5b0d-919a-9cb2aa7306f7` | none | POSTED |
| `7b724a87-968b-483d-b725-dc9ab0b4990a` | PERSONALEXPENSECONTEXTCHANGED | `82dbd11e-0806-41d1-bc10-d5d6e73f8aa2` | `3e6a6333-f8b2-45ec-998c-54a3ee532cef` | same owner | none | POSTED |
| `7d1f7bbf-2c69-4eea-b5ac-767071e0ffe8` | PERSONALEXPENSECREATED | `75059b10-f499-404c-b128-909b4f650055` | `50f52e17-7cbc-4600-a544-b11064b94105` | same owner | none | POSTED |
| `7add7cc7-b278-42a7-b2aa-c535bc2e6c50` | PERSONALEXPENSECREATED | `c0fec0ea-0527-46cc-85a8-f6eb9b587b24` | refund `1c1fe2d8-d394-4900-98eb-a6aeb35c0716` | same owner | none | POSTED refund |
| `07234351-3e9e-4aa1-897c-b7e90bbb6204` | PERSONALEXPENSECREATED | `fa5873e1-cefd-48c1-a6d4-9e0f663184ac` | `12728515-467a-4fc1-b4e1-0d9fe0619f2c` | same owner | none | VOIDED |
| `0cbdc3a6-4d82-43e6-9e62-a181b42889dd` | PERSONALEXPENSEVOIDED | `daa953dc-2c75-405d-a274-a8180409f677` | `12728515-467a-4fc1-b4e1-0d9fe0619f2c` | same owner | no VOIDED Activity for that expenseId | VOIDED |

These events predate the NXT-03.2 command-side Activity writes. Rehearsal confirmed the worker refused consumer success for all eight. Redis failed set after drain contained exactly those eight outbox ids.

## What this package did not do

- No Activity rows were fabricated.
- No projection records were inserted or updated by the worker or by hand.
- No financial commands were re-executed.
- No expenses or refunds were recreated.
- Verify-then-ACK was not bypassed.
- Consumer completion was not forced.
- Original 498 PENDING rows were not processed.

## Minimum-scope repair proposal, not executed

A later approved repair, if authorized, would be command-history reconstruction of the missing Activity representations only:

1. For each of the 5 `PERSONALEXPENSECREATED` gaps, reconstruct one `recent_activity` row keyed by `(actor_user_id, domain_event_id)` from the existing expense/refund fact. Use `EXPENSE_RECORDED` or `REFUND_RECORDED` according to `reversed_expense_id`. Preserve existing `financialAccountId`. Do not insert a second expense or refund.
2. For correction `46da5ac6-...`, set `correctionEventId` on the existing expense Activity only if a later approved correction contract says that historical correction is still the current representation. The expense is already VOIDED.
3. For correction `82dbd11e-...`, first reconstruct the missing create Activity, then apply the correction representation.
4. For void `daa953dc-...`, reconstruct the create Activity first, then set payload `status=VOIDED`. Do not void the financial row again; it is already VOIDED.
5. After repair, re-run verify-then-ACK on the clone. Do not mark consumer success by hand.
6. Do not apply the repair to the original database in the same step.

This proposal is not approved and was not executed.

## Stop

Do not execute historical Activity repairs without separate approval.
