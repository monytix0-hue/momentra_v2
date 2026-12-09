#!/usr/bin/env python3
"""Render substantive P1.6 security markdown from registries/p16."""
from __future__ import annotations

import json
from collections import Counter, defaultdict
from pathlib import Path

P1 = Path(__file__).resolve().parents[1]
OUT = P1 / "registries" / "p16"
BASELINE = "7063dff8671734c70dfd16009b26a46626e46e36"
TAG = "business-rebuild-p0-complete"


def load(name: str):
    return json.loads((OUT / name).read_text())


def md(name: str, body: str) -> None:
    (P1 / name).write_text(body.rstrip() + "\n")


def table(headers, rows, limit=None):
    lines = [
        "| " + " | ".join(headers) + " |",
        "|" + "|".join(["---"] * len(headers)) + "|",
    ]
    for r in rows[: limit or len(rows)]:
        lines.append("| " + " | ".join(str(c).replace("|", "\\|") for c in r) + " |")
    return "\n".join(lines)


def hdr(title: str) -> str:
    return f"# {title}\n\n**Baseline:** `{BASELINE}` / `{TAG}`  \n**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.\n\n"


def main(
    verdict: str | None = None,
    counts: dict | None = None,
    approval_required: list | None = None,
    failures: list | None = None,
) -> None:
    counts = counts or load("_p16_counts.json")
    integrity = load("_p16_integrity.json")
    failures = failures if failures is not None else integrity.get("failures", [])
    verdict = verdict or integrity.get("verdict", "UNKNOWN")

    roles = load("role-registry.json")["roles"]
    perms = load("permission-registry.json")["permissions"]
    rpm = load("role-permission-map.json")["mappings"]
    authz = load("authorization-policy-registry.json")
    cmd_map = load("command-permission-map.json")["mappings"]
    api_map = load("api-permission-map.json")["mappings"]
    query_map = load("query-permission-map.json")["mappings"]
    fin_vis = load("financial-visibility-registry.json")
    metric_map = load("metric-permission-map.json")["mappings"]
    widget_map = load("widget-permission-map.json")["mappings"]
    drill_map = load("drilldown-permission-map.json")["mappings"]
    attn = load("attention-permission-map.json")["mappings"]
    acceptance = load("security-acceptance-registry.json")["contracts"]
    decisions = load("security-decision-registry.json")["decisions"]
    sec_errors = load("security-error-registry.json")["errors"]
    moment_pol = load("moment-access-policy.json")
    loc_pol = load("location-access-policy.json")
    media_pol = load("media-access-policy.json")
    appr_pol = load("approval-policy-registry.json")["policies"]

    approval_required = approval_required or [d for d in decisions if d.get("productApprovalRequired")]

    perm_rows = [[p["permissionId"], p["name"], p["domain"], p["action"], p.get("financialSensitivity", "—")] for p in perms]
    role_rows = [[r["roleId"], r["name"], r["status"], r["financialVisibility"], len(next(x for x in rpm if x["roleId"] == r["roleId"])["permissionIds"])] for r in roles]

    cmd_sample = [[c["commandId"], c["kind"], c["decision"], ",".join(c["requiredPermissionIds"][:3]) + ("…" if len(c["requiredPermissionIds"]) > 3 else "")] for c in cmd_map[:40]]
    api_rows = [[a["operationId"], a.get("method", "—"), a.get("path", ""), a["decision"], ",".join(a.get("requiredPermissionIds", [])[:2])] for a in api_map if a.get("kind") != "legacy_quarantine"][:35]
    legacy = [a for a in api_map if a.get("decision") == "Deny" and a.get("httpStatus") == 501]

    q_by_op = Counter(q["operationId"] for q in query_map)
    query_rows = [[q["queryId"], q["operationId"], q["financialVisibilityMin"], ",".join(q["requiredPermissionIds"][:3])] for q in query_map[:40]]

    fin_rows = [[r["roleId"], r["level"], r["mayViewCompanyProfit"], r.get("financeProfitPendingDecision") or "—"] for r in fin_vis["roles"]]

    atc_mand = [c for c in acceptance if str(c["id"]).startswith("SEC-P16-ATC")]
    atc_rows = [[c["id"], c["title"], c["status"]] for c in atc_mand]

    dec_rows = [[d["id"], d.get("topic", d.get("question", "—"))[:60], d.get("classification", "—"), "yes" if d.get("productApprovalRequired") else "no"] for d in decisions if str(d["id"]).startswith("SEC")]

    refs = authz.get("runtimeRefs", {})

    md("P1_6_SECURITY_ARCHITECTURE.md", hdr("P1.6 Security Architecture") + f"""## Principles

- **Company workspace** is the primary authorization boundary.
- **Deny-by-default** for every Business command, query, metric, widget, and export.
- **Firebase authentication only** — no second Business identity system; server derives actor identity.
- **Never trust client role or grant claims** — effective permissions computed server-side.
- **Frontend visibility ≠ security** (`hideBalances`, UI gating); **PIN/biometric** is device-local only.
- **No AI** in authorization decisions — deterministic policy evaluation (`AUTHZ-EVAL-01`).

## Runtime anchors (existing)

| Concern | Symbol |
|---|---|
| Token verify | `{refs.get("firebaseVerify", "—")}` |
| API auth | `{refs.get("authMiddleware", "—")}` |
| Admin | `{refs.get("adminAuth", "—")}` |
| Commands | `{refs.get("runCommand", "—")}` |
| App lock | `{refs.get("appLockLocal", "—")}` |

## Registry coverage

{table(["Artifact", "Count"], [[k, v] for k, v in counts.items() if not k.endswith("Failures")][:20])}

## Evaluation outputs

Allow · Deny · ApprovalRequired · field visibility · user-safe reason · internal audit reason.

See `authorization-policy-registry.json` for precedence (restricted Moments, location scope, D-12 approvals).
""")

    md("P1_6_AUTHENTICATION_CONTRACT.md", hdr("P1.6 Authentication Contract") + f"""## Firebase bearer authentication

| Requirement | Contract |
|---|---|
| Verifier | `verifyFirebaseToken` with **checkRevoked=true** |
| Identity | Server-derived `userId` from verified token — never client-supplied role claims |
| Optional routes | `optionalAuthMiddleware` for pre-auth discovery only |
| Admin separation | `X-Admin-Key` on `/admin/api/*` — distinct from company financial authority |
| Personal / Group | Unchanged — Business adds company scope after authentication |

## Session lifecycle

| Stage | Behavior |
|---|---|
| Expired / revoked token | 401 `UNAUTHORIZED` — no sensitive reads or writes |
| Disabled user | Fail closed on next verified request |
| Correlation | Propagate `correlationId` on all auth failures |

## Errors

{table(["Code", "Scenario", "HTTP"], [[e["code"], e["scenario"], e["http"]] for e in sec_errors if e["scenario"] == "authentication_failure" or e["code"] == "UNAUTHORIZED"])}
""")

    md("P1_6_COMPANY_GOVERNANCE_CONTRACT.md", hdr("P1.6 Company Governance Contract") + f"""## Governance actions

{table(["action", "permissionIds"], [[g["action"], ",".join(g["permissionIds"])] for g in load("company-governance-permission-map.json")["actions"]])}

## Owner protections

- Prevent removal of the **last eligible Owner** without a valid ownership transfer.
- **Ownership transfer** requires `PERM-GOV-OWNER` and confirmation.
- Company deletion must not cascade through financial/inventory history without an approved retention contract.

## Approval configuration

Company approval policies are configurable per **D-12** — see `approval-policy-registry.json`.
""")

    md("P1_6_MULTI_COMPANY_ISOLATION.md", hdr("P1.6 Multi-Company Isolation") + f"""## Rules

| Rule | Enforcement |
|---|---|
| Active company context | Every `/v1/biz` request validates membership for `companyId` |
| Permission reuse | **Never** reuse a permission decision across companies |
| Cross-company references | Reject even when the same user belongs to both (**D-08** same-company only for Connected Moments) |
| Cache keys | Include `companyId` in server caches and media prefixes |
| Notifications / workers | Jobs carry `companyId`; workers reject scope mismatch |

## Product context

{json.dumps(load("security-decision-registry.json").get("productContext", {}), indent=2)}
""")

    md("P1_6_ROLE_ARCHITECTURE.md", hdr("P1.6 Role Architecture") + f"""## Proposed role templates ({len(roles)})

{table(["roleId", "name", "status", "financialVisibility", "permissionCount"], role_rows)}

Templates are **PROPOSED** — not automatically provisioned system roles. Prefer granular permissions + scoped grants over duplicated industry roles.

## Escalation prevention

- Users cannot grant permissions they do not hold.
- Custom roles cannot exceed delegator authority.
""")

    md("P1_6_PERMISSION_REGISTRY.md", hdr("P1.6 Permission Registry") + f"""## Canonical permissions ({len(perms)})

{table(["permissionId", "name", "domain", "action", "financialSensitivity"], perm_rows[:45])}

*Full list:* `registries/p16/permission-registry.json`

## Command alias map

Command registry `requiredPermissions` map to canonical IDs via `commandAliases` (e.g. `finance.write` → `PERM-FIN-POST`).
""")

    md("P1_6_EFFECTIVE_AUTHORIZATION_POLICY.md", hdr("P1.6 Effective Authorization Policy") + "\n".join([
        "## Policy AUTHZ-EVAL-01",
        "",
        json.dumps(authz["policies"][0], indent=2),
        "",
        "## Precedence summary",
        "",
        "\n".join(f"- {p}" for p in authz["policies"][0]["precedence"]),
    ]))

    md("P1_6_MOMENT_ACCESS_CONTRACT.md", hdr("P1.6 Moment Access Contract") + f"""## Modes

| Mode | Rule |
|---|---|
| COMPANY | Discoverable by members with `PERM-MOMENT-READ`; actions still require command permissions |
| RESTRICTED | Requires `PERM-MOMENT-RESTRICTED` |

## Owner/Admin bypass

Supported: **{moment_pol.get("ownerAdminBypass", {}).get("supported")}** — pending `{moment_pol.get("ownerAdminBypass", {}).get("pendingDecisionId")}`.

{moment_pol.get("ownerAdminBypass", {}).get("note", "")}
""")

    md("P1_6_LOCATION_AND_RESOURCE_SCOPE.md", hdr("P1.6 Location and Resource Scope") + f"""## Transfer authority

{json.dumps(loc_pol, indent=2)}

Retail stores, warehouses, manufacturing facilities, and custody locations use **assignment + grants**. Transfers require **source and destination** permissions.
""")

    md("P1_6_MEMBERSHIP_AND_INVITATION_CONTRACT.md", hdr("P1.6 Membership and Invitation Contract") + f"""## Membership states

{json.dumps(load("membership-state-machine.json"), indent=2)}

## Invitation states

{json.dumps(load("invitation-state-machine.json"), indent=2)}

Invites use `{refs.get("companyInviteOrigin", "momentra.tech/c/{code}")}` — single-use, TTL, company-bound, audited.
""")

    mod_counts = Counter(c["owningModule"] for c in cmd_map if c["kind"] != "ui_only")
    md("P1_6_COMMAND_AUTHORIZATION_MATRIX.md", hdr("P1.6 Command Authorization Matrix") + f"""## Coverage

| Metric | Value |
|---|---|
| Persistent commands | {counts["persistentCommands"]} |
| UI-only | {counts["uiOnlyCommands"]} |
| Typed envelope | `POST /v1/biz/commands` (+ `/api/v1/biz` alias) |

## By owning module

{table(["owningModule", "commands"], mod_counts.most_common())}

## Sample mappings (40 of {len(cmd_map)})

{table(["commandId", "kind", "decision", "permissions (prefix)"], cmd_sample)}

*Full matrix:* `registries/p16/command-permission-map.json`
""")

    md("P1_6_API_AUTHORIZATION_MATRIX.md", hdr("P1.6 API Authorization Matrix") + f"""## Business API operations

| Total routes | {counts["apiOperations"]} |
| Biz operations | {counts["apiBizOperations"]} |
| Legacy quarantine | {len(legacy)} (`501 BUSINESS_UNAVAILABLE`) |

### Legacy

{table(["operationId", "path", "decision", "httpStatus"], [[x["operationId"], x["path"], x["decision"], x.get("httpStatus")] for x in legacy])}

### Sample biz routes

{table(["operationId", "method", "path", "decision", "permissions"], api_rows)}
""")

    md("P1_6_QUERY_AUTHORIZATION_MATRIX.md", hdr("P1.6 Query Authorization Matrix") + f"""## Coverage: {len(query_map)} queries

Operation distribution: {dict(q_by_op.most_common(8))}

## Sample (40 rows)

{table(["queryId", "operationId", "finVisMin", "permissions"], query_rows)}

**Filter before aggregation** is mandatory on analytics/finance/inventory reads.
""")

    md("P1_6_FINANCIAL_VISIBILITY_CONTRACT.md", hdr("P1.6 Financial Visibility Contract") + f"""## Levels

{", ".join(fin_vis["levels"])}

## Role mapping

{table(["roleId", "level", "mayViewCompanyProfit", "financeProfitPending"], fin_rows)}

## Record vs view

- **Record transaction** requires execute permissions (`PERM-FIN-POST`, `PERM-COMM-SALE-WRITE`, etc.).
- **View historical** aggregates requires `PERM-FIN-READ`; **profit/margins** require `PERM-FIN-PROFIT-READ` (Owner/Admin approved; Finance pending SEC-P16-02).
- **Cashier** (`TRANSACTION_LOCAL`): line prices on authorized sales without company-wide profit.

{fin_vis.get("clientHideBalances", "")}
""")

    intel_rows = [
        ["metrics", counts["metricPermissionMappings"], "PERM-ANALYTICS-READ + category gates"],
        ["widgets", counts["widgetPermissionMappings"], "Derived from metric dependencies"],
        ["drilldowns", counts["drilldownPermissionMappings"], "Same predicates as parent metric + source auth"],
        ["attention", counts["attentionPermissionMappings"], "PERM-ATTN-READ"],
        ["memory", counts["memoryPermissionMappings"], "PERM-MEM-READ"],
        ["ai insights", counts["aiPermissionMappings"], "PERM-AI-INSIGHT"],
    ]
    md("P1_6_INTELLIGENCE_PERMISSION_MATRIX.md", hdr("P1.6 Intelligence Permission Matrix") + f"""## Artifact coverage

{table(["artifact", "mapped", "notes"], intel_rows)}

## Metric sample

{table(["metricId", "category", "finVisMin", "permissions"], [[m["metricId"], m["category"], m["financialVisibilityMin"], ",".join(m["requiredPermissionIds"][:3])] for m in metric_map[:25]])}

## Widget sample

{table(["widgetId", "finVisMin", "permissions"], [[w["widgetId"], w["financialVisibilityMin"], len(w["requiredPermissionIds"])] for w in widget_map[:25]])}
""")

    md("P1_6_CONNECTED_MOMENTS_SECURITY.md", hdr("P1.6 Connected Moments Security") + """## D-08 same-company only

- Catalogue share, stock request, and transfer commands require same `companyId` on both Moments.
- Reject cross-company references even if the user is a member of both companies.
- Tax/statutory gates apply when jurisdictions differ (operational snapshots — **REL-STAT-01**).

## Commands

Connected Moments module commands use standard permission + location scope checks plus company match validation.
""")

    md("P1_6_APPROVAL_POLICY_ENGINE.md", hdr("P1.6 Approval Policy Engine") + f"""## Schema

{json.dumps(load("approval-rule-schema.json"), indent=2)}

## Policies

{table(["policyId", "name", "status"], [[p["policyId"], p["name"], p["status"]] for p in appr_pol])}

Configurable thresholds — **no hardcoded INR** (**D-12**). Approval ≠ posting.
""")

    md("P1_6_APPROVAL_LIFECYCLE_CONTRACT.md", hdr("P1.6 Approval Lifecycle Contract") + f"""## State machine

{json.dumps(load("approval-state-machine.json"), indent=2)}

Events align with `biz.v1.approvals.*` domain events (P1.4).
""")

    md("P1_6_APPROVAL_EXECUTION_INTEGRITY.md", hdr("P1.6 Approval Execution Integrity") + """## Execution-time revalidation

1. Membership still active.
2. Approval record **not stale** (source, stock, policy version unchanged).
3. Approver still holds `PERM-APPR-ACT`.
4. Submitter separation-of-duties per company policy (**SEC-P16-05**).
5. Stock/nonnegative constraints (**D-09**) — approval cannot bypass.

Duplicate execution rejected via idempotency + aggregate versioning.
""")

    md("P1_6_SEPARATION_OF_DUTIES.md", hdr("P1.6 Separation of Duties") + """## Defaults

| Control | Contract |
|---|---|
| Submitter vs approver | Configurable per company; default deny self-approval unless policy allows |
| Single-owner company | Exception **configurable** — must emit audit, not silent weaken |
| Finance correction | Requires `PERM-FIN-CORRECT` + approval when policy triggers |
| Role assignment | Cannot grant higher authority than delegator |
""")

    md("P1_6_INDUSTRY_SECURITY_MATRIX.md", hdr("P1.6 Industry Security Matrix") + f"""## Moment-type guards (from command registry)

| Guard | Commands |
|---|---|
| Retail forbids orders | `CreateCustomerOrder`, `CreateSupplierOrder` forbidden on `RETAIL_STORE` |
| Own Campaign forbids client AR | `RecordClientInvoice`, `RecordClientCollection`, `CollectMoney`, `RecordClientFunding` forbidden on `OWN_BUSINESS_CAMPAIGN` |
| UI-only retail rejection | `RejectRetailOrderCreation` — deny server execution |

## Capability gates

Commands declare `requiredCapabilities`; authorization fails with `CAPABILITY_NOT_AVAILABLE` when Moment setup disables capability.
""")

    md("P1_6_ATTENTION_AND_NOTIFICATION_SECURITY.md", hdr("P1.6 Attention and Notification Security") + f"""## Attention rules ({len(attn)})

{table(["ruleId", "permissions", "maskFinancial"], [[a["ruleId"], ",".join(a["requiredPermissionIds"]), a.get("maskFinancialInNotification")] for a in attn[:24]])}

Notifications must not deliver financial fields to principals lacking `PERM-FIN-READ` / profit visibility.
""")

    md("P1_6_MEMORY_STORY_AND_EXPORT_SECURITY.md", hdr("P1.6 Memory, Story, and Export Security") + f"""## Story access policy

{json.dumps(load("story-access-policy.json"), indent=2)}

Memory mappings ({counts["memoryPermissionMappings"]}) require active membership recheck on read.
""")

    ai_map = load("ai-permission-map.json")["mappings"]
    md("P1_6_AI_SECURITY_CONTRACT.md", hdr("P1.6 AI Security Contract") + f"""## Rules

- AI receives **authorized snapshots only** — never raw unauthorized rows.
- Narrative cannot invent metrics or amounts.
- Uploads treated as untrusted input (**THR-INJECT-01**).
- AI unavailability falls back to deterministic widgets/metrics.

## Insight permissions

{table(["insightId", "requiredPermissionIds"], [[a["insightId"], ",".join(a["requiredPermissionIds"])] for a in ai_map])}
""")

    md("P1_6_EVENT_AND_WORKER_SECURITY.md", hdr("P1.6 Event and Worker Security") + f"""## Events ({counts["domainEvents"]})

Workers consume `biz.v1.*` only; legacy Business namespace remains quarantined.

| Worker | Company scope | Notes |
|---|---|---|
| projection-worker | required | Idempotent consumers |
| analytics-worker | required | No cross-company aggregation |
| notification-worker | required | Mask financial content |
| memory-worker | required | Story/memory isolation |

See `event-security-registry.json` and `job-security-registry.json`.
""")

    md("P1_6_MEDIA_AND_STORAGE_SECURITY.md", hdr("P1.6 Media and Storage Security") + f"""## Media policy

{json.dumps(media_pol, indent=2)}

Downloads via short-lived signed URLs; no permanent unrestricted confidential URLs.
""")

    md("P1_6_ADMINISTRATIVE_ACCESS_CONTRACT.md", hdr("P1.6 Administrative Access Contract") + f"""## Platform admin

{table(["operationId", "financialAuthority", "impersonation"], [[m["operationId"], m.get("companyFinancialAuthority"), m.get("impersonationAllowed")] for m in load("admin-permission-map.json")["mappings"]])}

`X-Admin-Key` ≠ company Owner. No automatic impersonation / break-glass (**SEC-P16-04**).
""")

    audit_ev = load("audit-event-registry.json")["events"]
    md("P1_6_AUDIT_ARCHITECTURE.md", hdr("P1.6 Audit Architecture") + f"""## Append-only audit families

Membership, role, approval, financial correction, and admin inspect actions append immutable audit events.

{table(["eventType", "appendOnly"], [[e["eventType"], e.get("appendOnly")] for e in audit_ev])}

Aligns with P1.3 outbox contract — sensitive fields never logged in plaintext.
""")

    tables_n = counts.get("bizTablesReferenced", "—")
    md("P1_6_DATABASE_SECURITY_CONTRACT.md", hdr("P1.6 Database Security Contract") + f"""## biz schema ({tables_n} tables in P1.3 registry)

- All business rows carry `companyId` FK semantics per P1.3.
- **RLS not present today** — **SEC-P16-03** proposes defense-in-depth RLS at implementation.
- Workers use least-privilege DB roles (see FRDS VAL-SEC-* validation intent).
- No client direct DML on canonical schemas.
""")

    md("P1_6_CACHE_AND_REVOCATION_CONTRACT.md", hdr("P1.6 Cache and Revocation Contract") + f"""## Invalidation rules

{table(["trigger", "invalidate"], [[r["trigger"], ",".join(r["invalidate"])] for r in load("revocation-invalidation-map.json")["rules"]])}

Revocation must not rely solely on client refresh — stale auth must not allow sensitive writes.
""")

    md("P1_6_CLIENT_SECURITY_CONTRACT.md", hdr("P1.6 Client Security Contract") + """## Client obligations

| Topic | Rule |
|---|---|
| Token storage | Platform secure storage; refresh handled by Firebase SDK |
| Company switch | Drop cached widgets, drilldowns, and media URLs for prior company |
| hideBalances | UX-only |
| App lock | Local PIN/biometric — does not satisfy server permission |
| Role display | Informational; server revalidates every write |

Parity expected between iOS and Android shells when implemented.
""")

    md("P1_6_THREAT_MODEL.md", hdr("P1.6 Threat Model") + f"""## Controls

{table(["controlId", "area", "mitigation"], [[c["controlId"], c["area"], c["mitigation"]] for c in load("threat-control-registry.json")["controls"]])}

Architecture diagrams: **NOT_SUPPLIED**.
""")

    md("P1_6_RATE_LIMIT_AND_REQUEST_PROTECTION.md", hdr("P1.6 Rate Limit and Request Protection") + """## Request protection (carried from P1.4)

| Class | Applies to |
|---|---|
| standard | `/v1/biz` reads and commands |
| admin | `/admin/api/biz/*` |

Payload size limits and idempotency keys on mutating commands. Generic `POST /v1/biz/commands` still requires typed command authorization.
""")

    md("P1_6_SECURITY_ERROR_CONTRACT.md", hdr("P1.6 Security Error Contract") + f"""## Canonical security errors

{table(["code", "scenario", "http"], [[e["code"], e["scenario"], e["http"]] for e in sec_errors])}

Prefer `NOT_FOUND` when exposing existence of restricted resources would leak intelligence. User-safe messages vs internal audit reasons.
""")

    md("P1_6_SECURITY_ACCEPTANCE_CONTRACTS.md", hdr("P1.6 Security Acceptance Contracts") + f"""## Mandatory scenarios ({len(atc_mand)})

{table(["id", "title", "status"], atc_rows)}

Extended module-family contracts: {len(acceptance) - len(atc_mand)} additional rows in `security-acceptance-registry.json`.

All contracts **PROPOSED** until executed in implementation QA.
""")

    md("P1_6_OPEN_SECURITY_DECISIONS.md", hdr("P1.6 Open Security Decisions") + f"""## Engineering decisions (P1.5A locked)

{counts["carriedEngineeringDecisions"]} engineering IDs — **locked** at P1.5A (`P1_5A_APPROVED_ENGINEERING_DECISIONS.md`). SEC-P16-* below are separate security product decisions.

## Carried registry entries

## New SEC-P16 decisions

{table(["id", "topic", "classification", "productApproval"], dec_rows)}

## Approval-required

{json.dumps([{"id": d["id"], "topic": d.get("topic")} for d in approval_required], indent=2) if approval_required else "None"}
""")

    md("P1_6_P1_7_HANDOVER.md", f"""# P1.6 → P1.7 Handover

## Verdict entering P1.7

`{verdict}`

## Delivered

- Full permission, role template, and effective authorization registries.
- Command / API / query / intelligence permission matrices ({counts["commandPermissionMappings"]} / {counts["apiOperations"]} / {counts["queryPermissionMappings"]} / {counts["metricPermissionMappings"]}+ artifacts).
- Financial visibility, approval, audit, revocation, and acceptance contracts ({counts["mandatoryAcceptanceContracts"]} mandatory scenarios).
- Open SEC decisions including product approval items: {len(approval_required)}.

## P1.7 focus (when authorized)

Implementation planning only — do not auto-start runtime Business services.

Resolve **SEC-P16-01** / **SEC-P16-02** / **SEC-P16-04** before expanding privileged financial or support flows.
""")

    md("P1_6_EXIT_GATE.md", hdr("P1.6 Exit Gate") + f"""## Verdict

# {verdict}

## Counts

{table(["metric", "value"], sorted(counts.items()))}

## Integrity failures

{json.dumps(failures, indent=2) if failures else "None (0)"}

## Approval-required decisions

{json.dumps([{"id": d["id"], "topic": d.get("topic")} for d in approval_required], indent=2) if approval_required else "None"}

## Registries

`docs/business-rebuild/p1/registries/p16/` — {len(list(OUT.glob('*.json')))} JSON files.

Do **not** start P1.7 implementation automatically.
""")


if __name__ == "__main__":
    main()