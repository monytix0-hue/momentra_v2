# P1.7A Implementation Package Audit

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7A read-only pre-closure diagnostic — no policy changes, no runtime, no migrations, `runtimeTestsExecuted=0`.

## Classification

`PHASE_ALIGNED_WORK_PACKAGES_NOT_FINE_GRAINED_ENGINEERING_TICKETS`

The 10 packages are **phase-aligned implementation work packages**, not fine-grained engineering tickets.

## Packages

### `WP-P2-FOUNDATION` — Business foundation, company governance, security and shared command infrastructure

| Field | Value |
|---|---|
| Phase | P2 |
| Objective | Isolate biz schema/module, tenant persistence, authz, audit, idempotency, runCommand |
| Dependencies | — |
| Security inline | True |
| Subdivision required | True |
| Exit gate | Phase P2 design+impl exit |
| Recovery | Forward-fix additive migrations; feature flags; keep legacy 501 until cutover |

### `WP-P3-FINANCE` — Shared finance, obligations, taxation, FX and financial corrections

| Field | Value |
|---|---|
| Phase | P3 |
| Objective | Journal posting, tax/FX snapshots, obligations, settlements, reversals |
| Dependencies | WP-P2-FOUNDATION |
| Security inline | True |
| Subdivision required | True |
| Exit gate | Phase P3 design+impl exit |
| Recovery | Forward-fix additive migrations; feature flags; keep legacy 501 until cutover |

### `WP-P4-INVENTORY` — Shared inventory, FIFO, reservations, orders, fulfilment and transfers

| Field | Value |
|---|---|
| Phase | P4 |
| Objective | Stock ledger, ownership/custody, FIFO, reservations, connected-moment transfers |
| Dependencies | WP-P2-FOUNDATION, WP-P3-FINANCE |
| Security inline | True |
| Subdivision required | True |
| Exit gate | Phase P4 design+impl exit |
| Recovery | Forward-fix additive migrations; feature flags; keep legacy 501 until cutover |

### `WP-P5-TRADING` — Trading and Distribution industry pack

| Field | Value |
|---|---|
| Phase | P5 |
| Objective | Trading and Distribution industry pack |
| Dependencies | WP-P3-FINANCE, WP-P4-INVENTORY |
| Security inline | with owning capability |
| Subdivision required | False |
| Exit gate | Phase P5 design+impl exit |
| Recovery | Forward-fix additive migrations; feature flags; keep legacy 501 until cutover |

### `WP-P6-RETAIL` — Retail Store industry pack (no new Retail order creation)

| Field | Value |
|---|---|
| Phase | P6 |
| Objective | Retail Store industry pack (no new Retail order creation) |
| Dependencies | WP-P3-FINANCE, WP-P4-INVENTORY |
| Security inline | with owning capability |
| Subdivision required | False |
| Exit gate | Phase P6 design+impl exit |
| Recovery | Forward-fix additive migrations; feature flags; keep legacy 501 until cutover |

### `WP-P7-MFG` — Manufacturing and MTO/job-work industry pack

| Field | Value |
|---|---|
| Phase | P7 |
| Objective | Manufacturing and MTO/job-work industry pack |
| Dependencies | WP-P3-FINANCE, WP-P4-INVENTORY |
| Security inline | with owning capability |
| Subdivision required | False |
| Exit gate | Phase P7 design+impl exit |
| Recovery | Forward-fix additive migrations; feature flags; keep legacy 501 until cutover |

### `WP-P8-CAMPAIGN` — Marketing and Campaigns (Client + Own Business)

| Field | Value |
|---|---|
| Phase | P8 |
| Objective | Marketing and Campaigns (Client + Own Business) |
| Dependencies | WP-P3-FINANCE |
| Security inline | with owning capability |
| Subdivision required | False |
| Exit gate | Phase P8 design+impl exit |
| Recovery | Forward-fix additive migrations; feature flags; keep legacy 501 until cutover |

### `WP-P9-INTEL` — Analytics, widgets, projections and Memory

| Field | Value |
|---|---|
| Phase | P9 |
| Objective | Analytics, widgets, projections and Memory |
| Dependencies | WP-P5-TRADING, WP-P6-RETAIL, WP-P7-MFG, WP-P8-CAMPAIGN |
| Security inline | with owning capability |
| Subdivision required | False |
| Exit gate | Phase P9 design+impl exit |
| Recovery | Forward-fix additive migrations; feature flags; keep legacy 501 until cutover |

### `WP-P10-AI` — AI, Stories, attention and notifications

| Field | Value |
|---|---|
| Phase | P10 |
| Objective | AI, Stories, attention and notifications |
| Dependencies | WP-P9-INTEL |
| Security inline | with owning capability |
| Subdivision required | False |
| Exit gate | Phase P10 design+impl exit |
| Recovery | Forward-fix additive migrations; feature flags; keep legacy 501 until cutover |

### `WP-P11-RELEASE` — Cross-platform integration, verification and release readiness

| Field | Value |
|---|---|
| Phase | P11 |
| Objective | Cross-platform integration, verification and release readiness |
| Dependencies | WP-P10-AI, WP-P2-FOUNDATION |
| Security inline | with owning capability |
| Subdivision required | True |
| Exit gate | Phase P11 design+impl exit |
| Recovery | Forward-fix additive migrations; feature flags; keep legacy 501 until cutover |

## Recommendation

Subdivide P2 into schema/authz/command/outbox tickets; subdivide P3/P4 into ledger primitives before industry packs; keep P11 verification separate from feature build.

Do not start implementation.

Machine-readable: `registries/p17a/implementation-package-audit.json`.
