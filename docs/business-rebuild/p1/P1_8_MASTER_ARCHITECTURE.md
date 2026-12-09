# P1.8 Master Architecture

**Architecture version:** `momentra-business-v1-architecture`  
**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.8 design-only architecture freeze — `runtimeTestsExecuted=0`.  
**Design snapshot:** uncommitted working tree on branch `business-v4-clean`.  
**Exit posture:** PASS — ARCHITECTURE FROZEN — P2 IMPLEMENTATION READY

> Canonical machine-readable contracts: `registries/p18-freeze/`. Historical phase registries preserved under `registries/p17*`, `p16a`, `p15a`, etc.

## Scope

Momentra Business V1 architecture freeze consolidates approved product, command, persistence, API, event, intelligence, security, offline, and governance contracts into `momentra-business-v1-architecture`.

## Nine layers (frozen by reference)

1. Product — `registries/requirement-registry.json`, capabilities, surfaces
2. Commands — `registries/command-registry.json` + offline eligibility in `p17a-closure/`
3. Persistence — `registries/p13/` proposed DDL (not active migration)
4. API — `registries/p14/api-route-registry.json` (65 routes incl. 1 legacy quarantine)
5. Events/workers — `registries/p14/event-registry.json`, job types, scheduler
6. Intelligence — metrics/widgets/drilldowns in `registries/p15/`
7. Security — `registries/p16a/` + authorization maps in `p17af/`
8. Offline — `p17a-closure/offline-*` + `p17af` authz TTL maps
9. Verification — traceability `p17/`, acceptance `p17af/unified-acceptance-inventory.json`

## Canonical five Moment types

TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN — no separate Restaurant/Consumer Service types; Retail order creation remains prohibited.

```mermaid
flowchart TB
  subgraph clients [Clients]
    AND[Android]
    IOS[iOS]
    WEB[Web invite shell]
  end
  subgraph api [API]
    BIZ["/v1/biz canonical"]
    LEG["/v1/business legacy quarantine"]
  end
  subgraph data [Postgres]
    BIZSCH["biz schema proposed"]
    OUTBOX[transactional outbox]
  end
  subgraph async [Workers]
    DISPATCH[outbox dispatcher]
    PROJ[projection workers]
  end
  clients --> BIZ
  BIZ --> BIZSCH
  BIZ --> OUTBOX
  OUTBOX --> DISPATCH
  DISPATCH --> PROJ
```
*DERIVED TECHNICAL — not an approved visual substitute.*
