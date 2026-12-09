# P1.7A Count Reconciliation Report

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7A read-only pre-closure diagnostic — no policy changes, no runtime, no migrations, `runtimeTestsExecuted=0`.

## Category findings

### requirements

- Previous / claimed: `201`
- Latest: `230`
- Functionality lost: **False**
- Explanation: P1.1A added 29 rows: 14 policy seeds (REQ-P11A-D-*) plus linked surface/requirement expansions. Evidence: P1_1A_REGISTRY_RECONCILIATION.md / P1_1A_REQUIREMENT_CHANGE_LOG.md.
- Added IDs (29): `REQ-P11A-D-01`, `REQ-P11A-D-02`, `REQ-P11A-D-03`, `REQ-P11A-D-04`, `REQ-P11A-D-05`, `REQ-P11A-D-06`, `REQ-P11A-D-08`, `REQ-P11A-D-09`, `REQ-P11A-D-10`, `REQ-P11A-D-12`, `REQ-P11A-D-15`, `REQ-P11A-D-17`, `REQ-P11A-D-24`, `REQ-P11A-D-25`, `REQ-P11A-D01-TAX-STATE`, `REQ-P11A-D02-OWNERSHIP`, `REQ-P11A-D03-RECOVERY`, `REQ-P11A-D04-DEFER`, `REQ-P11A-D04-PENDING`, `REQ-P11A-D05-OVERHEAD` …

### capabilities

- Previous / claimed: `64`
- Latest: `76`
- Functionality lost: **False**
- Explanation: P1.1A added 12 decision-enforcement capabilities (TAX_AMOUNT_ONLY_STATES … TAX_INDIA_FIRST_ENGINE).
- Added IDs (12): `TAX_AMOUNT_ONLY_STATES`, `INV_OWNERSHIP_TAGS`, `RTL_SOURCE_RECOVERY`, `RTL_DEFERRED_HANDOVER`, `MFG_MANUAL_OVERHEAD`, `MFG_OWNERSHIP_MATRIX`, `INV_NEGATIVE_HARD_BLOCK`, `FX_MANUAL_SNAPSHOT`, `APPROVAL_CONFIG_THRESHOLDS`, `METRICS_INDEPENDENT_FULFIL`, `MFG_PLAN_OVERCOMMIT_WARN`, `TAX_INDIA_FIRST_ENGINE`

### ui_surfaces

- Previous / claimed: `183`
- Latest: `198`
- Functionality lost: **False**
- Explanation: P1.1A +15 surfaces for Fast Sell/CM/quick sale/plan/quote updates; forbidden surfaces retained (3).

### proposed_tables

- Previous / claimed: `73`
- Latest: `76`
- Functionality lost: **False**
- Explanation: P1.3A ENG-P13-02 added cost allocation tables.
- Added IDs (3): `biz.cost_allocation_template`, `biz.cost_allocation_template_line`, `biz.production_allocation_override`

### api_operations

- Previous / claimed: `64`
- Latest: `65`
- Functionality lost: **False**
- Explanation: Canonical /v1/biz design operations remain 64 (apiBizOperations). routesTotal=65 includes legacyBusinessUnavailable quarantine route for /v1/business/* (501). P1.7 reported 65 without distinguishing. 65th is proposed/quarantine design route — not an active Business runtime mount.
- **65th API operation:** `legacyBusinessUnavailable` `ANY /v1/business/*` — classification `legacy_quarantine_design`; active runtime `False`

### job_types_vs_scheduler_jobs

- Previous / claimed: `20`
- Latest: `20`
- Functionality lost: **False**
- **P1.7 reporting error:** yes
- Explanation: P1.7 conflated schedulerJobs (10) with jobTypes (20). job-security-registry retains 20 job types (10 workers/async + 10 SCHED_*). Scheduler jobs are the SCHED_* subset, activatedInP14=false. No job types removed.
- Job type IDs (20): `OUTBOX_DISPATCH, PROJECTION_APPLY, ANALYTICS_RECALC, ATTENTION_EVAL, NOTIFICATION_SEND, MEMORY_SUMMARY, STORY_GENERATE, STORY_EXPORT, AI_INSIGHT, MEDIA_SCAN, SCHED_DUE_DATES, SCHED_LOW_STOCK, SCHED_PENDING_HANDOVER, SCHED_TRANSFER_DELAY, SCHED_PRODUCTION, SCHED_CAMPAIGN, SCHED_APPROVAL_REMINDER, SCHED_PROJECTION_RECONCILE, SCHED_DRAFT_EXPIRE, SCHED_JOB_CLEANUP`
- Scheduler job IDs (10): `SCHED_DUE_DATES, SCHED_LOW_STOCK, SCHED_PENDING_HANDOVER, SCHED_TRANSFER_DELAY, SCHED_PRODUCTION, SCHED_CAMPAIGN, SCHED_APPROVAL_REMINDER, SCHED_PROJECTION_RECONCILE, SCHED_DRAFT_EXPIRE, SCHED_JOB_CLEANUP`

### audit_event_types

- Previous / claimed: `18`
- Latest: `13`
- Functionality lost: **False**
- **Unresolved:** Cannot locate prior registry snapshot with 18 audit event types; treat brief "18" as non-canonical until provenance found.
- Explanation: Repo never contained 18 distinct audit event types in p16/audit-event-registry.json. Current registry has 13 (4 core + 8 emergency PROPOSED + RestrictedMomentOwnerAdminBypass). The "18" figure in P1.7 brief historical baselines is unsubstantiated by registries — reporting-scope discrepancy, not a deletion.

### threat_scenarios

- Previous / claimed: `18`
- Latest: `5`
- Functionality lost: **False**
- **Unresolved:** No prior 18-threat registry found in docs/business-rebuild/p1.
- Explanation: P1.6 authored 3 threat controls (THR-INJECT-01, THR-AGG-01, THR-XCOMP-01); P1.6A added THR-EG-01/02 → 5. No registry evidence of 18 THR-* IDs. Brief historical "18" is unsubstantiated.

### security_acceptance_contracts

- Previous / claimed: `78`
- Latest: `64`
- Functionality lost: **False**
- Explanation: P1.6A did NOT replace P1.6. p16/security-acceptance-registry.json still has 78 (58 ATC + 20 FAM). p16a/security-acceptance-map.json adds 64 decision-closure ATCs. P1.7 unified aliases include both phases (P1.6:78 + P1.6A:64). Comparing 78→64 alone is a scope error.

Machine-readable: `registries/p17a/count-reconciliation.json`.
