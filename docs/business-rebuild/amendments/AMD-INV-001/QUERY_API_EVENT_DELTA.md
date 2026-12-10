# Query / API / Event Delta

## API

Preserve `/v1/biz` and `/api/v1/biz`. Typed command gateway only. No unrestricted inventory or journal write APIs. No revived legacy Business routes.

## Queries

Read projections for stock, reservations, orders, cost layers, financial completeness — subject to financial visibility and tenant isolation. Cost/valuation fields must not leak to unauthorized actors via inventory queries, aggregates, drilldowns, audit, events, exports, AI, or Memory.

## Events

Register only approved events. Preserve `biz.v1.*` identifiers, PascalCase DB bridge, shared momentra-outbox. Inventory/finance integrated commands emit canonical events atomically with domain commit.

## Extension / security audit events

Continue AMD-FIN-002 / AMD-D12 patterns; inventory risk/approval evidence versions included where applicable.