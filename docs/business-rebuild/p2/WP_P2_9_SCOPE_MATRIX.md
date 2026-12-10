# WP-P2.9 Implementation Scope Matrix

**Package:** WP-P2.9 — Shared Events, Outbox and Worker Infrastructure  
**Entry:** PASS — WP-P2.8 checkpoint `business-v1-p2-8-complete` @ `2f856a49cc33df5d76dbe880c71324e43b9bbeb4`  
**Freeze:** `c85b4cda437971cfebe43bf0b93b78fe56e97af2` / `business-v1-architecture-freeze`  
**Branch:** `business-v4-clean` (implement-only; **not** committed)

## Classification legend
IMPLEMENT_NOW · EXISTING_REUSE · DEFERRED · BLOCKED · NOT_APPLICABLE

## Assigned scope

| Item | Class | Notes |
|---|---|---|
| Shared `momentra-outbox` (ENG-P14-04) | EXISTING_REUSE + IMPLEMENT_NOW wiring | No dedicated `biz-*` queues |
| Platform outbox claim/dispatch/retry/DLQ | EXISTING_REUSE | `outbox-dispatch.ts`, V011 tables |
| Envelope fields on `domain_event` (aggregate_version, metadata, causation) | IMPLEMENT_NOW | Backward-compatible INSERT extensions |
| Biz foundation event registry (PascalCase ↔ `biz.v1.*`) | IMPLEMENT_NOW | No silent rename |
| Producer integration for 29 executable commands | IMPLEMENT_NOW | via `recordBizCommandSideEffects` |
| Approval lifecycle + policy invalidation evidence | IMPLEMENT_NOW / EXISTING_REUSE | `ApprovalRequestsStaled` = EXTENSION_EVIDENCE |
| Durable consumer dedupe (`event_consumer_state`) | EXISTING_REUSE + IMPLEMENT_NOW helpers | DB-backed; not Redis-only |
| Aggregate ordering classifier | IMPLEMENT_NOW | process / skip / defer / quarantine |
| Failure classification + consumer DLQ helpers | IMPLEMENT_NOW | Permanent vs retryable |
| Bounded biz consumer (test-gated) | IMPLEMENT_NOW | `BIZ_OUTBOX_TEST_CONSUMER=1` only |
| Production biz workers / schedulers | DEFERRED | Disabled; REL-PROD-HOLD-01 OPEN |
| Optional `biz-projection|analytics|story|media` queues | DEFERRED | ENG-P14-04 option B not taken |
| Full 121 event producers | DEFERRED | Finance/inventory/mfg/marketing DEFINED-only |
| 24 projections / 154 metrics / 99 widgets | DEFERRED | WP-P2.10+ / intel packages |
| ENG-P14-03 full OpenAPI merge of all future ops | DEFERRED | No new routes in P2.9; do not advertise unimplemented |
| D-12 qty/role/location/risk columns | DEFERRED | Carry-forward from P2.8; no impl |
| Approved→executed domain engines | DEFERRED | Four fail-closed handlers preserved |
| New biz migrations (V112+) | NOT_APPLICABLE | No new tables assigned; reuse V011 events.* |
| Client UI / offline / emergency | NOT_APPLICABLE | Out of package |

## Architecture inventory (freeze totals vs assigned)

| Registry | Freeze total | WP-P2.9 assigned |
|---|---|---|
| Events | 121 | Foundation bridge ~26 REGISTERED + 2 extension/security |
| Queue families | 5 | 1 reused (`momentra-outbox`); 4 optional unprovisioned |
| Job types | 20 | OUTBOX_DISPATCH executable locally; others DEFINED |
| Worker subscriptions | 6 | Defined; production **not** enabled |
| Schedulers | 10 | All inactive (`activatedInP14=false`) |
| Projections | 24 | Shared invalidation contracts only; none built |
