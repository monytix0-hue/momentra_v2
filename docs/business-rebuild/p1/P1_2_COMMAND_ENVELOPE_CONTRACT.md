# P1.2 Command Envelope Contract

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36`  
**Reconciles with:** `runCommand` / `CommandOptions` / `commandEnvelope` / `RequestContext`

## Client body (logical)

Required: `commandType`, `schemaVersion`, `companyId`, `momentId`, `idempotencyKey`, `payload`.  
Optional: `expectedSourceVersion`, `businessEffectiveDate`.

**Forbidden in body:** `actorUserId`, role, membership claims, approval authority — derived from Firebase-authenticated `RequestContext` only.  
`companyId` / `momentId` must be independently authorized server-side.

## runCommand mapping

| Envelope | runCommand |
|---|---|
| `commandType` | `operationCode` |
| `idempotencyKey` | `idempotencyKey` |
| body hash | `hashRequest(body)` |
| execute | domain posting + `insertDomainEventAndOutbox` |
| result | `commandEnvelope(data, correlationId, resourceVersion, projectionHints)` |

## Money

Decimal strings or integer minor units in JSON Schema / Zod. PostgreSQL `numeric`. Never JS `number` for money.

See `registries/command-schemas.json`.
