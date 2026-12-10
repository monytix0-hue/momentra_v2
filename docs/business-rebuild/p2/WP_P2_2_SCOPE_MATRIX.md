# WP-P2.2 Scope Matrix

**Canonical WP:** `WP-P2.2` — Additive database foundation  
**Depends on:** `WP-P2.1` (`business-v1-p2-1-complete` → `55ed12340239cba42dcb6c9800b4739c92cf10f0`)  
**Authoritative contracts:** `registries/p13/migration-dependencies.json` stages **M1–M2**; `registries/p13/tables.json` (+ relationships/constraints/indexes); design DDL reference only.

## Classification

| Object | Classification | Rationale |
|---|---|---|
| `SCHEMA biz` | **IMPLEMENT_NOW** | Migration stage M1; WP-P2.2 title |
| Extensions `pgcrypto`, `uuid-ossp` | **EXISTING_REUSE** | Present on disposable baseline; `CREATE EXTENSION IF NOT EXISTS` only |
| `biz.company` | **IMPLEMENT_NOW** | M2 tenant root; required for tenant integrity |
| `biz.company_membership` | **IMPLEMENT_NOW** | M2; DB foundation for WP-P2.3 APIs (APIs not in scope) |
| `biz.company_invite` | **IMPLEMENT_NOW** | M2 |
| `biz.business_moment` | **IMPLEMENT_NOW** | M2; `UNIQUE(company_id,moment_id)` enables composite tenant FKs |
| `biz.moment_capability` | **IMPLEMENT_NOW** | M2; composite FK demo |
| `biz.moment_grant` | **IMPLEMENT_NOW** | M2 |
| `biz.approval_threshold_rule` | **IMPLEMENT_NOW** | M2 list; config table only (approval workflow → WP-P2.8) |
| M3–M13 tables (masters, finance, inventory, …) | **DEFERRED_TO_LATER_PACKAGE** | WP-P2.6 / P3 / P4 / … |
| RLS on `biz` | **DEFERRED_TO_LATER_PACKAGE** | SEC-P16-03; application-layer-first |
| Company/membership/moment HTTP APIs | **NOT_APPLICABLE** | WP-P2.3–P2.5; forbidden in WP-P2.2 |
| V103 / legacy `business.*` mutation | **NOT_APPLICABLE** | Forbidden |
| Workers / schedulers / emergency | **NOT_APPLICABLE** | Remain disabled |

## Assigned counts (IMPLEMENT_NOW)

| Kind | Count |
|---|---|
| Schemas | 1 (`biz`) |
| Tables | 7 |
| Columns | per `tables.json` for those 7 |
| Relationships (FKs) | 8 (incl. 2 composite) |
| Check constraints | status / moment_type / lifecycle as registered |
| Unique constraints | membership `(company_id,user_id)`; invite `code`; moment `(company_id,moment_id)`; capability `(moment_id,capability_code)`; grant `(moment_id,user_id)` |
| Indexes | as registered on those 7 tables |

## Applicable acceptance (execute under WP-P2.2)

| ID | Title | Expectation |
|---|---|---|
| DB-ATC-001 | Tenant-aware composite FK rejects cross-company child insert | PASS |
| DB-ATC-003 | Money columns reject float (NUMERIC only) — foundation tables | PASS (no float on M2; threshold NUMERIC) |
| DB-ATC-020 / DB-ATC-LEG-001 | Legacy `business.*` present; V103 not applied | PASS |
| WP-P2.2 local | Schema/table/constraint/index conformance vs assigned set | PASS |
| WP-P2.2 local | Migration ledger + repeatability + controlled failure recovery | PASS |
| Remaining DB-ATC-* (finance/inventory/…) | Future packages | **NOT_EXECUTED** |

## Invariants / release gates

Nine release gates remain binding. Offline WP-OFF-02/03 blocked. Emergency activation disabled.
