# TRADING_SCHEMA_COMMAND_APPROVAL_PACKAGE — NXT-B04.3

**Status:** AWAITING APPROVAL — do not migrate  
**Scope:** Targets / budgets, Change a plan, Share update  
**Date:** 2026-12-18  

**Superseded for shared carry-forward:** consolidate under  
`docs/implementation/nxt-b08/CONSOLIDATED_SCHEMA_COMMAND_APPROVAL_PACKAGE.md`  
(+ `OUTSTANDING_DEPENDENCY_REGISTER.csv`). Do not open a competing registry.

## 1. Functional requirements (Trading V5.0 + functional V5.1)

| Feature | Source intent | Current native | Current backend |
|---|---|---|---|
| Sales / spend targets & budgets | Pulse “Target & budget” widget; Moments planning | UI shell + gated chrome | No `biz.target*` / `biz.budget*` tables; pulse reports `unavailable` |
| Change a plan | Hub utility under Keep business moving | `CHANGE_PLAN` gated; Save disabled | No command |
| Share an update | Hub utility | `SHARE_UPDATE` gated; Save disabled | No command |
| Review requests | Approvals & reimbursements | Live — approval-queue + Approve/Reject | Verified permission lifecycle |

## 2. Existing schema

- No tables for business sales targets, spend budgets, or plan revisions.
- No tables for company/moment team “share update” announcements beyond domain events / Activity fan-out.
- Approval queue + `ApproveRequest` / `RejectRequest` already exist (reuse for Review requests).

## 3. Proposed minimum additive change (NOT EXECUTED)

### 3.1 Targets / budgets

```sql
-- PROPOSAL ONLY — do not apply without approval
CREATE TABLE biz.commercial_target (
  target_id UUID PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES biz.company(company_id),
  moment_id UUID NOT NULL,
  metric_code TEXT NOT NULL CHECK (metric_code IN ('SALES_REVENUE','GROSS_MARGIN','EXPENSE_CAP')),
  period_kind TEXT NOT NULL CHECK (period_kind IN ('MONTH','QUARTER','YEAR')),
  period_start DATE NOT NULL,
  currency_code CHAR(3) NOT NULL,
  target_amount NUMERIC(19,4) NOT NULL CHECK (target_amount >= 0),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','SUPERSEDED','VOID')),
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL
);
```

### 3.2 Commands

| Command | Purpose | Permissions |
|---|---|---|
| `UpsertCommercialTarget` | Create/supersede a target for a moment+metric+period | `PERM-FIN-PLAN` (new) or Owner/Admin |
| `VoidCommercialTarget` | Void active target | same |
| `PostBusinessUpdate` | Append non-financial Activity announcement | `PERM-BIZ-ANNOUNCE` (new) or membership ACTIVE |

### 3.3 Queries

- Extend `trading-pulse` target slot from `unavailable` → `live|zero` when rows exist.
- Moments planning list: active targets for moment.

## 4. Migration safety

- Additive only; no destructive DDL.
- Fail-closed production Business unchanged until feature flag + runtime enablement.
- No backfill of invented historical targets.

## 5. Acceptance tests (to implement after approval)

1. Upsert target → pulse target slot live with expected amount.
2. Competing upserts same key → one ACTIVE.
3. Cross-company denied.
4. Revoked membership denied.
5. PostBusinessUpdate → Activity row; no journal/inventory side effects.
6. Change-a-plan / Share-update Save remain disabled until commands ship (no simulated success).

## 6. Impact on other Business verticals

- Retail (B05) and Manufacturing may reuse `commercial_target` metric codes — keep metric enum extensible.
- Campaign moments: optional; not required for Trading Gate A.

## 7. Decision required

Approve / defer / redesign before any migration or command registration.
