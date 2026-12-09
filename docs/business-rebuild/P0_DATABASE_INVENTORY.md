# P0 Database Inventory

**Audit date:** 2026-12-09T05:51:41Z  
**Inventory baseline:** HEAD `250f8d072d362b1d11cb3b1c419bd42db47d067a`  
**Branch:** `business-v4-clean`  
**Preservation stance:** Do not drop schemas, tables, or production records. Do not rewrite applied migrations. Do not run V103 during P0 or without explicit throwaway-DB approval.

---

## 1. Migration files (`frds/migrations/business/`)

| File | Role |
|---|---|
| `V005__business.sql` | Core company, membership, team, moment context, vendor, issue/risk/decision, updates/reviews |
| `V027__rls_business.sql` | RLS for business schema |
| `V031__company_location_custom_label.sql` | `business.company_location` |
| `V037__business_system_setup.sql` | `business.business_system_setup` |
| `V051__business_ops_improvement_capabilities.sql` | `business.operational_improvement` |
| `V052__company_invite.sql` | `company_invite`, `company_invite_claim` |
| `V055__business_life_api_parity.sql` | `projection.business_pulse_history`, `business.share_link` |
| `V075__business_expense_paid_by.sql` | Expense paid-by columns |
| `V081__business_expense_categories.sql` | Expense categories |
| `V091__business_khata.sql` | `business.khata_entry` |
| `V094__operating_moments.sql` | `business.operating_event` |
| `V095__business_moment_without_company.sql` | Company-optional moment context |
| `V096__participant_any_moment.sql` | Participant any-moment |
| `V097__operating_event_allocation.sql` | Allocation FK on operating events |
| `V098__operating_event_idempotency.sql` | Idempotency on operating events |
| `V099__operating_master.sql` | `operating_master`, price lists/lines |
| `V100__gst_state_codes.sql` | GST state codes |
| `V101__operating_moment_capabilities.sql` | Operating capabilities |
| `V102__business_authz_isolation.sql` | Authz isolation |
| `V104__business_v4_foundations.sql` | Obligations, settlements, inventory movements |
| `V105__business_v4_ledger_integrity.sql` | Ledger integrity |
| `V103__drop_business_v4_teardown.sql` | **Destructive** `DROP SCHEMA business CASCADE` (+ projection cleanup) |

**Related shared migrations (not under `business/`):**

| File | Path | Note |
|---|---|---|
| `V054__business_deployment_closure.sql` | `frds/migrations/shared/` | Closure tables in `business.*` + finance forecast tables |
| `V073__personal_business_moment_draft.sql` | `frds/migrations/shared/` | Personal draft naming only — **REVIEW**, not Business teardown target |
| `V007__finance.sql` | `frds/migrations/shared/` | FKs into `business.company` / context / vendor |
| `V006__work.sql` | `frds/migrations/shared/` | FKs into company membership / team |
| `V014__projection.sql` | `frds/migrations/shared/` | `projection.business_*`, `user_company_access` |
| `V015__integration_constraints.sql` | `frds/migrations/shared/` | Membership + domain_event links |
| `V032__shared_poll_kernel.sql` | `frds/migrations/shared/` | Poll → company FK |
| `V092__revenue_party_payment.sql` | `frds/migrations/shared/` | Vendor FK |

---

## 2. Manifest order (`frds/manifest/MIGRATION_ORDER.txt`)

Business-relevant order (line → entry). Physical files for bare `V###__business*.sql` names resolve under `frds/migrations/business/` unless noted.

| Order line | Entry |
|---|---|
| 5 | `V005__business.sql` |
| 27 | `V027__rls_business.sql` |
| 31 | `V031__company_location_custom_label.sql` |
| 37 | `V037__business_system_setup.sql` |
| 51 | `V051__business_ops_improvement_capabilities.sql` |
| 52 | `V052__company_invite.sql` |
| 54 | `V054__business_deployment_closure.sql` (shared/) |
| 55 | `V055__business_life_api_parity.sql` |
| 73 | `V073__personal_business_moment_draft.sql` (shared/) |
| 75 | `V075__business_expense_paid_by.sql` |
| 81 | `V081__business_expense_categories.sql` |
| 91 | `V091__business_khata.sql` |
| 94–102 | `V094` … `V102` |
| 103 | `V104__business_v4_foundations.sql` |
| 104 | `V105__business_v4_ledger_integrity.sql` |
| 105 | `V103__drop_business_v4_teardown.sql` (**last**) |

**Order anomaly:** V104 and V105 are listed **before** V103 so foundations can apply on a live schema; V103 teardown is order-last and env-gated.

---

## 3. `business.*` tables

### Core / legacy ops (V005)

| Table | Created in |
|---|---|
| `business.company` | V005:6 |
| `business.company_membership` | V005:27 |
| `business.team` | V005:58 |
| `business.team_membership` | V005:77 |
| `business.business_moment_context` | V005:101 |
| `business.team_operations_context` | V005:131 |
| `business.business_runway_context` | V005:147 |
| `business.business_operations_context` | V005:165 |
| `business.events_operations_context` | V005:181 |
| `business.vendor_operations_context` | V005:200 |
| `business.vendor` | V005:215 |
| `business.vendor_contract` | V005:239 |
| `business.sla_definition` | V005:265 |
| `business.sla_check` | V005:295 |
| `business.issue` | V005:312 |
| `business.risk` | V005:350 |
| `business.decision` | V005:390 |
| `business.business_update` | V005:424 |
| `business.business_review` | V005:454 |

### Setup / invite / life

| Table | Created in |
|---|---|
| `business.company_location` | V031:8 |
| `business.business_system_setup` | V037:4 |
| `business.operational_improvement` | V051:6 |
| `business.company_invite` | V052:3 |
| `business.company_invite_claim` | V052:39 |
| `business.share_link` | V055:25 |

### Operating / V4 ledger

| Table | Created in |
|---|---|
| `business.khata_entry` | V091:4 |
| `business.operating_event` | V094:95 |
| `business.operating_master` | V099:15 |
| `business.operating_price_list` | V099:130 |
| `business.operating_price_list_line` | V099:170 |
| `business.business_obligation` | V104:10 |
| `business.business_settlement_allocation` | V104:43 |
| `business.business_inventory_movement` | V104:58 |

### Closure (shared V054)

| Table | Created in |
|---|---|
| `business.investor_update` | shared/V054:104 |
| `business.budget_alert` | shared/V054:138 |
| `business.recognition` | shared/V054:174 |
| `business.meeting_record` | shared/V054:203 |
| `business.retrospective` | shared/V054:234 |
| `business.activity_log_entry` | shared/V054:262 |

**Count:** ~37 `business.*` tables (plus ledger_backfill_run if present in V105 — treat V105 as integrity/additive).

---

## 4. Projection business surfaces

| Table | Created in |
|---|---|
| `projection.business_pulse` | shared/V014:242 |
| `projection.business_moments` | shared/V014:264 |
| `projection.business_life` | shared/V014:287 |
| `projection.business_memory` | shared/V014:303 |
| `projection.business_finance_snapshot` | shared/V014:322 |
| `projection.user_company_access` | shared/V014:428 |
| `projection.business_pulse_history` | business/V055:4 |

Hint codes (code, not tables): `business.moments`, `business.pulse`, `business.operating`, `business.finance` in `backend/typescript/src/platform/projections/hints.ts`.

---

## 5. Cross-schema foreign keys

### Into `business` (selected)

| From | To | Evidence |
|---|---|---|
| `finance.*` (accounts, budgets, revenue, invoice, expense links) | `company`, `business_moment_context`, `vendor`, `vendor_contract` | `frds/migrations/shared/V007__finance.sql` |
| `finance` party payment | `vendor` | `V092__revenue_party_payment.sql` |
| `projection.business_*` | `company` / context / team / membership | `V014__projection.sql` |
| `work.assignment` | `company_membership`, `team` | `V006__work.sql` |
| `shared.poll` | `company` | `V032__shared_poll_kernel.sql` |
| V054 closure tables | `company`, `business_moment_context` | `V054__business_deployment_closure.sql` |

### From `business` outbound

Primarily to `core.user_profile` and `core.moment` (V005 / V094). No FKs from `business.*` to `media`. Projection business rows may reference `events.domain_event` via integration constraints (`V015`).

**Implication:** Dropping `business` without first dropping/rewriting finance, projection, work, and poll FKs is unsafe. V103 attempts that cascade path only under explicit opt-in.

---

## 6. V103 destructive gate

| Item | Detail |
|---|---|
| File | `frds/migrations/business/V103__drop_business_v4_teardown.sql` |
| Gate | `backend/typescript/scripts/migrate.ts` — `isV103TeardownBlocked`; requires `ALLOW_DESTRUCTIVE_V103=1` |
| Policy | Never via normal migrator; throwaway V4/dev DB only (`CLAUDE.md`) |
| P0/P1 | **Do not run.** Preservation strategy = keep applied schema intact |

---

## 7. Seed / backfill scripts (HEAD)

| Path | Role |
|---|---|
| `backend/typescript/scripts/business-v104-backfill.ts` | V104 backfill; comments say never runs V103 |
| `backend/typescript/scripts/qa/seed-distribution-operating.ts` | QA DISTRIBUTION seed |
| `backend/typescript/scripts/qa/seed-manufacturing-operating.ts` | QA manufacturing seed |
| `backend/typescript/scripts/qa/seed-maestro-fixtures.ts` | Maestro fixtures |
| `backend/typescript/scripts/qa/reset-maestro-fixtures.ts` | Archives QA companies (not schema drop) |
| `backend/typescript/scripts/migrate.ts` | Migrator + V103 block |

---

## 8. Preservation strategy (approved for P0)

1. **Leave all applied migrations and tables in place** on every non-throwaway database.
2. **Do not rewrite** historical SQL under `frds/migrations/`.
3. **Do not schedule V103** as part of Business rebuild cleanup. Future greenfield schemas must be additive (`V106+`) or use an explicitly approved throwaway DB with `ALLOW_DESTRUCTIVE_V103=1`.
4. Application-layer isolation (route/module removal) must tolerate existing `business.*` rows via REVIEW stubs in shared modules — not via DROP.
5. Pending outbox / projection rows referencing Business aggregates: drain or no-op in workers; do not truncate `events.outbox_event` globally.

---

## 9. P0 status

Database inventory **complete**. Destructive cleanup **not executed**.
