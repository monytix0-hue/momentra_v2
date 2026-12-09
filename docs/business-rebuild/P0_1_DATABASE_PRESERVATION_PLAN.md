# P0.1 Database Preservation Plan

**Date:** 2026-12-09  
**Policy:** Preserve legacy Business data in place. Preserve applied migrations. **Do not execute V103.** Do not drop, truncate, or rename production tables.

---

## 1. Mandatory policy (confirmed)

| Rule | Status |
|---|---|
| Preserve `business.*` data | **Required** |
| Preserve applied migration history | **Required** |
| Execute `V103__drop_business_v4_teardown.sql` | **Forbidden** on non-throwaway DBs |
| Drop / truncate / rename production tables | **Forbidden** |
| Rewrite historical SQL under `frds/migrations/` | **Forbidden** |

---

## 2. Legacy Business surface (verified)

- ~37 `business.*` tables (V005–V105 + shared V054 closure) — see `P0_DATABASE_INVENTORY.md`
- Projection: `projection.business_*`, `user_company_access`, `business_pulse_history`
- Functions/triggers (examples):
  - `business.operating_master_parent_same_company` + trigger (V099)
  - `business.operating_event_parent_same_moment` + trigger (V097)
  - `security.can_access_moment` updated in V102
- Cross-schema FKs into `business` from `finance`, `projection`, `work`, `shared.poll`, V054 closure

Personal/Group data lives primarily in `personal.*`, `collaboration.*`, `finance.*` (shared), `core.*`. Finance FKs to `business.company` are **nullable/optional owner paths** for company-scoped rows — dropping `business` would require dropping those FKs first (exactly what V103 does).

---

## 3. V103 exact effects (inspect only — not run)

**File:** `frds/migrations/business/V103__drop_business_v4_teardown.sql` (64 lines)

**Gate:** `backend/typescript/scripts/migrate.ts` — skipped unless `ALLOW_DESTRUCTIVE_V103=1`.

**Exact effects:**

1. Dynamically `ALTER TABLE … DROP CONSTRAINT` for every FK from non-`business` schemas referencing `business.*`.
2. Explicitly drops known finance/poll FK names (`fk_financial_account__owner_company`, `fk_budget__company`, revenue/invoice business FKs, `fk_shared_poll__company`).
3. `DROP TABLE` projection Business tables: `business_finance_snapshot`, `business_memory`, `business_life`, `business_moments`, `business_pulse`, `user_company_access`.
4. `DROP SCHEMA business CASCADE` — destroys all `business.*` tables, functions, triggers.

**Dependencies / blast radius:**

- Finance company-scoped rows lose referential integrity constraints (and CASCADE drops schema data).
- Work assignments / polls referencing company break.
- Application code still querying `business.*` fails at runtime.
- **Personal/Group pure tables** are not dropped by name, but shared finance/poll constraints are altered — unacceptable on production.

**P0.1 decision:** Document only. **Never** schedule V103 as cleanup for this rebuild on production or shared staging with Personal/Group data.

---

## 4. Personal / Group DB dependencies

| Domain | Relies on `business.*`? | Preservation note |
|---|---|---|
| Personal | No required FKs into business for core personal moments | Safe if business schema left intact |
| Group | Collaboration/finance group paths; some access joins may touch `company_membership` in app SQL | Leaving schema in place avoids breakage |
| Shared finance | Optional FKs to company/vendor | **Must keep** constraints + parent rows |

---

## 5. Backup and restoration procedures

Source of truth for ops: [`docs/security/BACKUPS_CHECKLIST.md`](../security/BACKUPS_CHECKLIST.md).

| Control | Requirement before any future destructive experiment |
|---|---|
| Encryption at rest | Confirm Supabase defaults |
| PITR / scheduled backups | Confirm enabled; record retention |
| Restore drill | Non-production restore target; verify moments readable |
| Hard rule | Never wipe production user data for cleanup |

**P0.1:** No restore drill executed in this phase (readiness documentation only). Cleanup approval must not depend on V103.

---

## 6. Application-layer isolation without DDL

While schema remains:

1. Stop serving Business HTTP routes (or return stable 410) after APPROVE.
2. REVIEW stubs in moment/bootstrap/governance/projection must not require dropping tables.
3. Workers no-op Business topics (see `P0_1_LEGACY_WORKER_ISOLATION_PLAN.md`).
4. Future rebuild uses **additive** migrations (`V106+`), not V103, on environments that retain legacy rows (or dual-write/read strategies designed later in P1+).

---

## 7. Status

Database preservation plan **complete**. V103 **not executed**. Legacy Business data **preserved in place**.
