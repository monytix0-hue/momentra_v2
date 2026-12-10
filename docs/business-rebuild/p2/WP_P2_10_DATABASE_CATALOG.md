# WP-P2.10 Database Catalog

**Biz BASE TABLE count: 17** (architecture-wide proposed 76 not required for P2)

| Table |
|---|
| approval_request |
| approval_threshold_rule |
| business_moment |
| category |
| channel |
| command_idempotency_extension |
| company |
| company_invite |
| company_membership |
| location |
| moment_capability |
| moment_grant |
| party |
| party_relationship |
| product |
| unit_conversion |
| unit_of_measure |

Platform reuse: `events.domain_event`, `events.outbox_event`, `events.event_consumer_state`, `events.dead_letter_event`, `platform.idempotency_record` (and related).

| Check | Result |
|---|---|
| PUBLIC revoke on biz tables | preserved |
| RLS | deferred |
| Tenant-aware FKs | company_id / moment where assigned |
| V103 executions | **0** |
| New P2.10 migrations | none |
