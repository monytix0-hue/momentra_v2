# WP-P2.6 Audit and Event Conformance

Mutations call `recordCommandSideEffects` inside the same DB transaction as the write (via `runCommand`).

## Events (outbox PascalCase)
| Command | eventName |
|---|---|
| CreateProduct / UpdateProduct / CreateMaterial | ProductUpserted |
| CreateCategory / CreateSubcategory | CategoryUpserted |
| CreateCustomer / CreateSupplier | PartyUpserted |
| CreateLocation | LocationUpserted |
| CreateChannel | ChannelUpserted |
| CreateUnitConversion | UnitConversionConfigured |

## Evidence persisted
- company / resource id / actor / correlation id / version / before-after snapshot fields (no secrets)
- `events.domain_event` + `events.outbox_event` + `audit.audit_record`
- Workers not activated; no legacy event replay

Verified in acceptance: ProductUpserted + outbox + audit_record for CreateMaterial/CreateProduct path.
