# WP-P3.4 Entry Dependency Matrix

Frozen title: **Collections, payments and allocations** (Batch F3).

## Assigned scope (from freeze registries)

| Area | Content |
|---|---|
| Commands | CollectMoney, PaySomeone, AllocateAdvance (+ related client collection where mapped) |
| Tables | `biz.settlement`, `biz.settlement_allocation`, obligation updates, journal_entry/line, fx_snapshot (as mapped) |
| Templates | JT_COLLECTION, JT_PAYMENT, JT_ADVANCE_IN; JT_FX_DIFFERENCE_BLOCKED |
| Events | Settlement/collection finance events per p15/p16 registries |
| Permissions | Finance post/read (existing maps) |
| Acceptance | AT-CMD-CollectMoney / PaySomeone / Allocate* (+ DB-MAP counterparts) |

## Entry classification

| Operation / dependency | Status |
|---|---|
| Journal foundation (P3.1) | READY |
| Financial accounts (P3.2) | READY |
| Obligation infrastructure (P3.3) | READY |
| Opening journal completeness | **BLOCKED** for settling opening-sourced obligations until AMD-FIN-001 |
| Settlement eligibility gate | READY_WITH_CONDITIONS — design: fail-closed unless JOURNAL_BACKED |
| JT_COLLECTION / JT_PAYMENT templates | READY (frozen) |
| Settlement tables V-migration | DEFERRED until P3.4 implementation auth |
| Approval execution integration | READY_WITH_CONDITIONS (AMD-D12 present; domain wiring per command) |
| Risk classification | DEFERRED / UNAVAILABLE |
| Currency exact match | READY (D-10); FX differences BLOCKED by JT_FX_DIFFERENCE_BLOCKED |
| Tax | BLOCKED extras → P3.5; collections must not invent GST |
| Inventory | NOT_APPLICABLE for pure cash allocation |
| Corrections/reversals | DEFERRED → P3.7 |

## Unconditional P3.4 readiness

**No.** Entry may begin for settlement **engine scaffolding** only after obligation foundation checkpoint; **activation** of settlements against opening obligations remains blocked until opening journals approved **or** product explicitly allows settlement of ACCOUNTING_INCOMPLETE (not recommended).
