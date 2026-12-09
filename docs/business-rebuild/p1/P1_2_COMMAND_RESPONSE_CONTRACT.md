# P1.2 Authoritative Command Response

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36`  
**HTTP shape:** existing `commandEnvelope`

| Field | Required | Meaning |
|---|---|---|
| `commandId` | yes | Echo |
| `status` | yes | COMMITTED / DRAFT / PENDING_APPROVAL / REJECTED / CANCELLED |
| `committedRecordIds` | yes | Durable IDs (empty for pure draft/pending) |
| `sourceRelationships` | when applicable | Linked sources |
| `monetaryTotals` | when financial | Authoritative decimals |
| `quantities` | when inventory | Resulting / remaining |
| `remainingBalances` | when settlement | AR/AP/reservation remaining |
| `approvalStatus` | when approval flow | Client decode compatibility |
| `warnings` | yes (array) | Non-blocking |
| `eventIds` | when committed | Domain/outbox ids |
| `projectionHints` | on commit | Refresh guidance |

Success means durable commit or explicitly identified non-posted draft/approval — never fabricated Saved.
