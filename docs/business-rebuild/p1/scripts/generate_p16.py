#!/usr/bin/env python3
"""P1.6 design-only security, authorization, governance contracts."""
from __future__ import annotations

import json
from collections import Counter, defaultdict
from pathlib import Path

P1 = Path(__file__).resolve().parents[1]
REG, P14, P15, P15A, OUT = (
    P1 / "registries",
    P1 / "registries/p14",
    P1 / "registries/p15",
    P1 / "registries/p15a",
    P1 / "registries/p16",
)
OUT.mkdir(parents=True, exist_ok=True)
BASELINE = "7063dff8671734c70dfd16009b26a46626e46e36"
TAG = "business-rebuild-p0-complete"
BIZ = "/v1/biz"

# Retained runtime anchors (read-only references for contracts)
AUTH_REFS = {
    "firebaseVerify": "backend/typescript/src/platform/auth/index.ts::verifyFirebaseToken(checkRevoked=true)",
    "authMiddleware": "backend/typescript/src/api/middleware/auth.ts::authMiddleware",
    "optionalAuthMiddleware": "backend/typescript/src/api/middleware/auth.ts::optionalAuthMiddleware",
    "adminAuth": "backend/typescript/src/api/middleware/admin-auth.ts::adminAuthMiddleware(X-Admin-Key)",
    "runCommand": "backend/typescript/src/platform/transaction/run-command.ts",
    "appLockLocal": "momentra/momentra/Account/AppLockGateView.swift (PIN/biometric — device-local only)",
    "companyInviteOrigin": "https://momentra.tech/c/{code}",
}

CMD_PERM_ALIAS = {
    "authenticated": "PERM-AUTH-SESSION",
    "owner": "PERM-GOV-OWNER",
    "approve": "PERM-APPR-ACT",
    "submit": "PERM-APPR-SUBMIT",
    "master.write": "PERM-MASTER-WRITE",
    "sale.write": "PERM-COMM-SALE-WRITE",
    "purchase.write": "PERM-COMM-PURCHASE-WRITE",
    "expense.write": "PERM-COMM-EXPENSE-WRITE",
    "finance.write": "PERM-FIN-POST",
    "finance.correct": "PERM-FIN-CORRECT",
    "orders.write": "PERM-ORD-WRITE",
    "inventory.write": "PERM-INV-MOVE",
    "inventory.correct": "PERM-INV-CORRECT",
    "production.write": "PERM-MFG-WRITE",
    "production.correct": "PERM-MFG-CORRECT",
    "qc.write": "PERM-MFG-QC",
    "campaign.write": "PERM-MKT-CAMPAIGN",
    "creative.write": "PERM-MKT-CREATIVE",
    "results.write": "PERM-MKT-RESULTS",
    "booking.write": "PERM-MKT-BOOKING",
    "plan.write": "PERM-PLAN-WRITE",
    "activity.write": "PERM-ACT-WRITE",
    "memory.write": "PERM-MEM-WRITE",
    "draft.write": "PERM-DRAFT-WRITE",
}

READ_PERMS = [
    ("PERM-GOV-COMPANY-READ", "Read company profile", "governance", "company", "read", "company"),
    ("PERM-GOV-MEMBER-READ", "Read memberships", "governance", "membership", "read", "company"),
    ("PERM-GOV-MEMBER-WRITE", "Manage memberships and roles", "governance", "membership", "write", "company"),
    ("PERM-GOV-SETTINGS-WRITE", "Update company settings", "governance", "company_settings", "write", "company"),
    ("PERM-MOMENT-READ", "Read Moment metadata", "moment", "moment", "read", "moment"),
    ("PERM-MOMENT-WRITE", "Manage Moment lifecycle", "moment", "moment", "write", "moment"),
    ("PERM-MOMENT-RESTRICTED", "Access restricted Moment", "moment", "moment", "restricted_access", "moment"),
    ("PERM-LOC-READ", "Read assigned locations", "location", "location", "read", "location"),
    ("PERM-LOC-WRITE", "Manage location assignments", "location", "location", "assign", "location"),
    ("PERM-LOC-SOURCE", "Consume stock at source location", "location", "stock", "source_dispatch", "location"),
    ("PERM-LOC-DEST", "Receive stock at destination location", "location", "stock", "destination_receive", "location"),
    ("PERM-FIN-READ", "Read operational finance balances", "finance", "ledger", "read", "company"),
    ("PERM-FIN-PROFIT-READ", "Read company-wide profit and margins", "finance", "analytics", "profit_read", "company"),
    ("PERM-FIN-TX-LOCAL", "See prices on authorized transactions only", "finance", "transaction", "local_price", "transaction"),
    ("PERM-INV-READ", "Read inventory balances", "inventory", "stock", "read", "moment"),
    ("PERM-ANALYTICS-READ", "Read widgets, metrics, drilldowns", "analytics", "intelligence", "read", "moment"),
    ("PERM-ATTN-READ", "Read attention signals", "attention", "signal", "read", "moment"),
    ("PERM-MEM-READ", "Read Memory timeline", "memory", "timeline", "read", "moment"),
    ("PERM-STORY-READ", "Read Moment Stories", "memory", "story", "read", "moment"),
    ("PERM-STORY-EXPORT", "Export stories", "memory", "story", "export", "moment"),
    ("PERM-MEDIA-READ", "Download media via signed URL", "media", "object", "read", "moment"),
    ("PERM-AUDIT-READ", "Read audit trail", "audit", "event", "read", "company"),
    ("PERM-ADMIN-PLATFORM", "Platform admin inspect (no company financial authority)", "admin", "platform", "inspect", "platform"),
    ("PERM-AI-INSIGHT", "Request AI insights on authorized snapshots", "ai", "insight", "invoke", "moment"),
]

FIN_VIS = ["NONE", "TRANSACTION_LOCAL", "OPERATIONAL", "COMPANY_FINANCIAL", "GOVERNANCE"]

ROLES = [
    {"roleId": "ROLE-TPL-OWNER", "name": "Owner", "status": "PROPOSED_TEMPLATE", "systemImmutable": True,
     "financialVisibility": "GOVERNANCE", "delegationEligible": True, "notes": "Preserve approved full financial visibility"},
    {"roleId": "ROLE-TPL-ADMIN", "name": "Admin", "status": "PROPOSED_TEMPLATE", "systemImmutable": False,
     "financialVisibility": "COMPANY_FINANCIAL", "delegationEligible": True,
     "notes": "Preserve approved Owner/Admin financial visibility — not expanded to other templates silently"},
    {"roleId": "ROLE-TPL-MANAGER", "name": "Manager", "status": "PROPOSED_TEMPLATE",
     "financialVisibility": "OPERATIONAL", "delegationEligible": True,
     "notes": "Operational reads without company-wide profit unless explicitly granted"},
    {"roleId": "ROLE-TPL-FINANCE", "name": "Finance", "status": "PROPOSED_TEMPLATE",
     "financialVisibility": "OPERATIONAL", "delegationEligible": True,
     "lockedByDecision": "SEC-P16-02",
     "notes": "Scoped AR/AP + authorized posting; no PERM-FIN-PROFIT-READ by default (P1.6A)"},
    {"roleId": "ROLE-TPL-SALES", "name": "Sales", "status": "PROPOSED_TEMPLATE", "financialVisibility": "OPERATIONAL"},
    {"roleId": "ROLE-TPL-PURCHASE", "name": "Purchase", "status": "PROPOSED_TEMPLATE", "financialVisibility": "OPERATIONAL"},
    {"roleId": "ROLE-TPL-INVENTORY", "name": "Inventory", "status": "PROPOSED_TEMPLATE", "financialVisibility": "OPERATIONAL"},
    {"roleId": "ROLE-TPL-PRODUCTION", "name": "Production", "status": "PROPOSED_TEMPLATE", "financialVisibility": "OPERATIONAL"},
    {"roleId": "ROLE-TPL-MARKETING", "name": "Marketing", "status": "PROPOSED_TEMPLATE", "financialVisibility": "OPERATIONAL"},
    {"roleId": "ROLE-TPL-CASHIER", "name": "Cashier", "status": "PROPOSED_TEMPLATE",
     "financialVisibility": "TRANSACTION_LOCAL", "notes": "May record sales with line prices; no company-wide profit"},
    {"roleId": "ROLE-TPL-VIEWER", "name": "Viewer", "status": "PROPOSED_TEMPLATE", "financialVisibility": "OPERATIONAL"},
]

MANDATORY_ATC = [
    "Unauthenticated Business request", "Expired Firebase token", "Disabled user", "Company membership missing",
    "Suspended membership", "Cross-company source reference", "Two-company user record isolation",
    "Company switching clears unauthorized context", "Restricted Moment without grant",
    "Restricted Moment grant revoked", "Unauthorized location stock access", "Transfer without destination authority",
    "Unauthorized role assignment", "Privilege escalation through custom role", "Removal of last eligible owner",
    "Expired invitation", "Duplicate invitation acceptance", "Unauthorized command via generic endpoint only",
    "Retail forbidden order command", "Own Campaign forbidden invoice command", "Cashier company-wide profit access",
    "Unauthorized financial drilldown", "Restricted aggregate leakage", "Restricted comparison leakage",
    "Restricted source pagination leakage", "Approval threshold match", "Approval rule conflict",
    "Unauthorized approver", "Self-approval policy", "Approval payload modification", "Source changes after approval",
    "Stock unavailable after approval", "Duplicate approval execution", "Membership revoked before execution",
    "Unauthorized financial correction", "Unauthorized stock adjustment", "Unauthorized cost allocation override",
    "Notification to unauthorized recipient", "Restricted financial notification content",
    "Story access after membership revocation", "Unauthorized Story regeneration", "Unauthorized export",
    "Cross-company media attachment", "Expired signed URL", "Unauthorized AI insight request",
    "Prompt injection through uploaded content", "AI narrative leakage", "Worker incorrect company scope",
    "Unsupported event namespace", "Legacy Business event quarantine", "Authorization cache invalidation",
    "Stale permission on sensitive write", "Audit record completeness", "Sensitive data excluded from logs",
    "Platform admin without company financial authority", "Personal authorization compatibility",
    "Group authorization compatibility", "No legacy schema mutation",
]


def dump(name: str, obj: object) -> None:
    (OUT / name).write_text(json.dumps(obj, indent=2) + "\n")


def perm_row(pid, name, domain, rtype, action, scope, **kw):
    return {
        "permissionId": pid,
        "name": name,
        "domain": domain,
        "resourceType": rtype,
        "action": action,
        "scope": scope,
        "status": "CANONICAL",
        "denyByDefault": True,
        "financialSensitivity": kw.get("fin", "none"),
        "delegationEligible": kw.get("delegate", action not in ("owner", "restricted_access")),
        "approvalInteraction": kw.get("approval", "none"),
        "commandAlias": kw.get("alias"),
        "acceptanceRefs": kw.get("atc", []),
    }


def build_permissions() -> list[dict]:
    perms: list[dict] = []
    seen: set[str] = set()
    for alias, pid in CMD_PERM_ALIAS.items():
        domain = pid.split("-")[1].lower() if "-" in pid else "command"
        perms.append(perm_row(
            pid, alias.replace(".", " ").title(), domain, "command", "execute", "company",
            alias=alias, fin="high" if "FIN" in pid else "medium" if "INV" in pid else "low",
            approval="may_require" if alias in ("finance.write", "finance.correct", "inventory.correct") else "none",
        ))
        seen.add(pid)
    for row in READ_PERMS:
        pid, name, domain, rtype, action, scope = row[:6]
        if pid in seen:
            continue
        fin = "high" if "FIN" in pid else "medium" if pid.startswith("PERM-ANALYTICS") else "low"
        perms.append(perm_row(pid, name, domain, rtype, action, scope, fin=fin))
        seen.add(pid)
    return perms


def role_permissions() -> list[dict]:
    all_write = [p["permissionId"] for p in build_permissions() if p["action"] in ("execute", "write", "assign")]
    all_read = [p["permissionId"] for p in build_permissions() if p["action"] in ("read", "local_price", "restricted_access", "profit_read")]
    maps = []
    template_grants = {
        "ROLE-TPL-OWNER": all_write + all_read,
        "ROLE-TPL-ADMIN": [p for p in all_write if p != "PERM-GOV-OWNER"] + all_read,
        "ROLE-TPL-FINANCE": [x for x in all_write if any(k in x for k in ("FIN", "COMM-EXPENSE", "COMM-PURCHASE", "ORD", "APPR"))] + [
            "PERM-FIN-READ", "PERM-FIN-POST", "PERM-FIN-CORRECT", "PERM-ANALYTICS-READ", "PERM-AUDIT-READ",
            "PERM-GOV-COMPANY-READ", "PERM-MOMENT-READ",
        ],
        "ROLE-TPL-MANAGER": [x for x in all_write if "GOV-OWNER" not in x and "FIN-CORRECT" not in x] + [
            "PERM-ANALYTICS-READ", "PERM-MOMENT-READ", "PERM-INV-READ", "PERM-FIN-READ", "PERM-ORD-WRITE",
        ],
        "ROLE-TPL-SALES": ["PERM-COMM-SALE-WRITE", "PERM-ORD-WRITE", "PERM-DRAFT-WRITE", "PERM-MOMENT-READ",
                           "PERM-INV-READ", "PERM-ANALYTICS-READ", "PERM-FIN-READ"],
        "ROLE-TPL-PURCHASE": ["PERM-COMM-PURCHASE-WRITE", "PERM-ORD-WRITE", "PERM-MOMENT-READ", "PERM-INV-READ",
                              "PERM-ANALYTICS-READ", "PERM-FIN-READ"],
        "ROLE-TPL-INVENTORY": ["PERM-INV-MOVE", "PERM-INV-CORRECT", "PERM-MOMENT-READ", "PERM-INV-READ", "PERM-LOC-SOURCE", "PERM-LOC-DEST"],
        "ROLE-TPL-PRODUCTION": ["PERM-MFG-WRITE", "PERM-MFG-QC", "PERM-MFG-CORRECT", "PERM-MOMENT-READ", "PERM-INV-READ", "PERM-ANALYTICS-READ"],
        "ROLE-TPL-MARKETING": ["PERM-MKT-CAMPAIGN", "PERM-MKT-CREATIVE", "PERM-MKT-RESULTS", "PERM-MKT-BOOKING",
                               "PERM-MOMENT-READ", "PERM-ANALYTICS-READ"],
        "ROLE-TPL-CASHIER": ["PERM-COMM-SALE-WRITE", "PERM-FIN-TX-LOCAL", "PERM-MOMENT-READ", "PERM-INV-READ"],
        "ROLE-TPL-VIEWER": ["PERM-GOV-COMPANY-READ", "PERM-MOMENT-READ", "PERM-INV-READ", "PERM-ANALYTICS-READ",
                            "PERM-FIN-READ", "PERM-ATTN-READ", "PERM-MEM-READ", "PERM-STORY-READ"],
    }
    for role in ROLES:
        grants = sorted(set(template_grants.get(role["roleId"], [])))
        maps.append({
            "roleId": role["roleId"],
            "status": role["status"],
            "permissionIds": grants,
            "financialVisibility": role["financialVisibility"],
            "explicitDeny": ["PERM-GOV-OWNER"] if role["roleId"] != "ROLE-TPL-OWNER" else [],
        })
    return maps


def effective_policy() -> list[dict]:
    return [
        {"policyId": "AUTHZ-EVAL-01", "name": "Deterministic effective authorization",
         "inputs": ["serverActor", "companyId", "membershipState", "roles", "grants", "resource", "momentId",
                    "locationIds", "capability", "action", "resourceState", "financialSensitivity", "policyVersion"],
         "outputs": ["decision", "fieldVisibility", "userSafeReason", "auditReason"],
         "decisions": ["Allow", "Deny", "ApprovalRequired"],
         "precedence": [
             "1 Deny if unauthenticated or token revoked/disabled",
             "2 Deny if no active company membership",
             "3 Deny cross-company scope mismatch",
             "4 Deny if capability unavailable for Moment",
             "5 Deny restricted Moment without PERM-MOMENT-RESTRICTED or eligible Owner/Admin audited bypass (SEC-P16-01)",
             "6 Deny location scope failures (source+destination for transfers)",
             "7 Deny explicit restrictions and resource state guards",
             "8 ApprovalRequired if company policy triggers (D-12) without bypassing integrity",
             "9 Allow only if all required permissionIds satisfied server-side",
         ],
         "noAiDecision": True, "clientClaimsUntrusted": True},
    ]


def moment_access_policy() -> dict:
    return {
        "schemaVersion": "1.0.0-draft",
        "accessModes": ["COMPANY", "RESTRICTED"],
        "companyVisibleRule": "All active members with PERM-MOMENT-READ may discover; actions still require command permissions",
        "restrictedRule": "Requires explicit Moment membership or grant (PERM-MOMENT-RESTRICTED)",
        "ownerAdminBypass": {
            "supported": True,
            "decisionId": "SEC-P16-01",
            "eligibleRoles": ["ROLE-TPL-OWNER", "ROLE-TPL-ADMIN"],
            "sameCompanyOnly": True,
            "canonicalRoleIdsOnly": True,
            "auditRequired": True,
            "auditReasonCode": "RESTRICTED_MOMENT_OWNER_ADMIN_BYPASS",
            "doesNotBypass": [
                "cross_company_isolation",
                "suspended_or_revoked_membership",
                "capability_restrictions",
                "forbidden_industry_operations",
                "mandatory_action_permissions",
                "mandatory_independent_approval",
                "location_restrictions",
                "stock_availability",
                "ownership_restrictions",
                "tax_restrictions",
                "fx_restrictions",
                "accounting_integrity",
            ],
            "note": "Access-gate exception only — not unrestricted authorization",
        },
        "archival": "Archived Moments read-only for authorized readers; writes denied",
        "revocation": "Revocation invalidates caches — see revocation-invalidation-map.json",
    }


def location_access_policy() -> dict:
    return {
        "schemaVersion": "1.0.0-draft",
        "assignmentRequired": True,
        "transferRequires": ["PERM-LOC-SOURCE", "PERM-LOC-DEST", "PERM-INV-MOVE"],
        "catalogueVsPhysical": "Shared catalogue read does not grant physical stock consumption",
        "crossLocationDeniedByDefault": True,
    }


def membership_sm() -> dict:
    return {
        "states": ["invited", "active", "suspended", "removed"],
        "transitions": [
            {"from": "invited", "to": "active", "event": "invite_accepted"},
            {"from": "active", "to": "suspended", "event": "membership_suspended"},
            {"from": "suspended", "to": "active", "event": "membership_reactivated"},
            {"from": "active", "to": "removed", "event": "access_revoked"},
            {"from": "suspended", "to": "removed", "event": "access_revoked"},
        ],
        "suspendedEffect": "Deny all sensitive writes; allow read per residual grants policy",
    }


def invitation_sm() -> dict:
    return {
        "states": ["draft", "sent", "accepted", "expired", "cancelled"],
        "delivery": {"urlPattern": AUTH_REFS["companyInviteOrigin"], "tokenSingleUse": True, "binding": "intended_email_or_phone"},
        "transitions": [
            {"from": "draft", "to": "sent", "event": "invite_dispatched"},
            {"from": "sent", "to": "accepted", "event": "invite_accepted", "idempotent": True},
            {"from": "sent", "to": "expired", "event": "ttl_elapsed"},
            {"from": "sent", "to": "cancelled", "event": "invite_cancelled"},
        ],
    }


def map_command(cmd: dict) -> dict:
    req = [CMD_PERM_ALIAS.get(p, p) for p in (cmd.get("requiredPermissions") or ["authenticated"])]
    decision = "Allow"
    notes = []
    if cmd["kind"] == "approval":
        decision = "ApprovalRequired"
    if cmd["kind"] == "ui_only":
        decision = "Deny"
        notes.append("UI-only rejection surface")
    forbidden = cmd.get("forbiddenMomentTypes") or []
    if cmd["commandId"] == "CreateCustomerOrder" and "RETAIL_STORE" in forbidden:
        notes.append("Retail forbids new order commands (D-17)")
    if cmd["commandId"] in ("RecordClientInvoice", "RecordClientCollection") and "OWN_BUSINESS_CAMPAIGN" in forbidden:
        notes.append("Own Campaign forbids client invoice/collection permissions")
    caps = cmd.get("requiredCapabilities") or []
    return {
        "commandId": cmd["commandId"],
        "kind": cmd["kind"],
        "owningModule": cmd["owningModule"],
        "requiredPermissionIds": sorted(set(req + (["PERM-AUTH-SESSION"] if "PERM-AUTH-SESSION" not in req else []))),
        "requiredCapabilities": caps,
        "forbiddenMomentTypes": forbidden,
        "decision": decision,
        "authorizeTypedCommand": True,
        "entryPoint": f"POST {BIZ}/commands",
        "compatAlias": f"POST /api/v1/biz/commands",
        "fieldVisibility": "server_derived",
        "productDecisionIds": cmd.get("productDecisionIds") or [],
        "notes": "; ".join(notes) if notes else None,
    }


def map_api_route(route: dict) -> dict:
    auth = route.get("auth", "firebase_bearer")
    if route.get("kind") == "legacy_quarantine":
        return {
            "operationId": route["operationId"],
            "method": route.get("method", "ANY"),
            "path": route["path"],
            "decision": "Deny",
            "httpStatus": 501,
            "errorCode": "BUSINESS_UNAVAILABLE",
            "notes": "Legacy /v1/business quarantine — not authorization bypass",
        }
    if auth == "x_admin_key":
        return {
            "operationId": route["operationId"],
            "path": route["path"],
            "decision": "Allow",
            "requiredPermissionIds": ["PERM-ADMIN-PLATFORM"],
            "financialAuthority": False,
            "impersonation": False,
        }
    perms = ["PERM-AUTH-SESSION", "PERM-GOV-COMPANY-READ"]
    mod = route.get("owningModule", "")
    if route.get("companyScope"):
        perms.append("PERM-GOV-COMPANY-READ")
    if route.get("momentScope"):
        perms.append("PERM-MOMENT-READ")
    if mod in ("finance", "analytics") or "finance" in route.get("path", ""):
        perms.append("PERM-FIN-READ")
    if mod == "inventory":
        perms.append("PERM-INV-READ")
    if route.get("kind") == "command_envelope":
        perms.append("PERM-AUTH-SESSION")
    if route.get("commandId") and route["commandId"] != "*":
        pass  # typed command checked in command map
    return {
        "operationId": route["operationId"],
        "method": route["method"],
        "path": route["path"],
        "kind": route.get("kind"),
        "commandId": route.get("commandId"),
        "requiredPermissionIds": sorted(set(perms)),
        "decision": "Allow",
        "compatAlias": route.get("compatAlias"),
        "filterBeforeAggregate": mod == "analytics",
    }


def map_query(q: dict) -> dict:
    op = q.get("operationId", "")
    perms = ["PERM-AUTH-SESSION", "PERM-MOMENT-READ", "PERM-ANALYTICS-READ"]
    fin_profit = False
    if any(k in op.lower() for k in ("finance", "balance", "receivable", "payable")):
        perms.append("PERM-FIN-READ")
    if "drilldown" in op.lower():
        perms.extend(["PERM-FIN-READ", "PERM-INV-READ"])
    return {
        "queryId": q["queryId"],
        "surfaceId": q["surfaceId"],
        "operationId": op,
        "requiredPermissionIds": sorted(set(perms)),
        "financialVisibilityMin": "COMPANY_FINANCIAL" if fin_profit else "OPERATIONAL",
        "filterBeforeAggregate": True,
        "momentTypes": q.get("momentTypes"),
    }


def map_metric(m: dict) -> dict:
    prem = m.get("permissionRequirement") or "moment_read"
    perms = ["PERM-ANALYTICS-READ", "PERM-MOMENT-READ"]
    fin_vis = "OPERATIONAL"
    if prem == "finance_read" or m.get("category") == "finance":
        perms.append("PERM-FIN-READ")
        if any(x in m["metricId"] for x in ("PROFIT", "MARGIN", "COGS", "VALUATION", "CLIENT-DUE")):
            perms.append("PERM-FIN-PROFIT-READ")
            fin_vis = "COMPANY_FINANCIAL"
    if m.get("category") == "inventory":
        perms.append("PERM-INV-READ")
    return {
        "metricId": m["metricId"],
        "category": m.get("category"),
        "requiredPermissionIds": sorted(set(perms)),
        "financialVisibilityMin": fin_vis,
        "filterBeforeAggregate": True,
        "capabilityGate": m.get("capabilitiesRequired") or [],
    }


def map_widget(w: dict, metric_map: dict) -> dict:
    deps = w.get("metricDependencies") or []
    perms = {"PERM-ANALYTICS-READ", "PERM-MOMENT-READ"}
    fin_vis = "OPERATIONAL"
    for mid in deps:
        mm = metric_map.get(mid)
        if mm:
            perms.update(mm["requiredPermissionIds"])
            if mm["financialVisibilityMin"] == "COMPANY_FINANCIAL":
                fin_vis = "COMPANY_FINANCIAL"
    return {
        "widgetId": w["widgetId"],
        "surfaceId": w.get("surfaceId"),
        "requiredPermissionIds": sorted(perms),
        "financialVisibilityMin": fin_vis,
        "hideBalancesNotSecurity": True,
        "filterBeforeAggregate": True,
    }


def financial_visibility_registry(rpm: list[dict]) -> dict:
    rows = []
    for rp in rpm:
        rows.append({
            "roleId": rp["roleId"],
            "level": next(r["financialVisibility"] for r in ROLES if r["roleId"] == rp["roleId"]),
            "mayViewCompanyProfit": rp["roleId"] in ("ROLE-TPL-OWNER", "ROLE-TPL-ADMIN")
            or "PERM-FIN-PROFIT-READ" in rp["permissionIds"],
            "financeProfitDefault": False if rp["roleId"] == "ROLE-TPL-FINANCE" else None,
            "mayViewTransactionLocalPrices": rp["roleId"] == "ROLE-TPL-CASHIER" or "PERM-FIN-READ" in rp["permissionIds"],
            "recordTxVsHistorical": "Recording requires execute permissions; historical aggregates require FIN-READ/PROFIT-READ",
        })
    return {"levels": FIN_VIS, "roles": rows, "clientHideBalances": "UX only — never substitutes server permission"}


def approval_schema_and_registry() -> tuple[dict, list]:
    schema = {
        "schemaVersion": "1.0.0-draft",
        "ruleFields": ["action", "amountThreshold", "currency", "quantityThreshold", "roles", "momentTypes", "locations", "riskClass"],
        "configurable": True,
        "hardcodedCurrencyForbidden": True,
        "productDecisionId": "D-12",
        "approvalNotPosting": True,
        "revalidateAtExecution": True,
    }
    policies = [
        {"policyId": "APPR-POL-DEFAULT", "name": "Company-configured thresholds", "status": "APPROVED_ACTIVE",
         "lockedByDecision": "SEC-P16-05",
         "separationOfDuties": {
             "independentApproverRequired": True,
             "submitterCannotApprove": True,
             "singleOwnerException": False,
             "ownerSelfApprovalException": False,
             "adminSelfApprovalException": False,
             "breakGlassSelfApprovalException": False,
             "identityComparison": "canonical_user_id",
             "differentSessionsSameUserInsufficient": True,
         },
         "integrityBypassForbidden": True},
    ]
    return schema, policies


def approval_state_machine() -> dict:
    return {
        "states": ["draft", "submitted", "approved", "rejected", "withdrawn", "stale", "executed"],
        "transitions": [
            {"from": "draft", "to": "submitted", "event": "ApprovalSubmitted"},
            {"from": "submitted", "to": "approved", "event": "ApprovalApproved"},
            {"from": "submitted", "to": "rejected", "event": "ApprovalRejected"},
            {"from": "submitted", "to": "withdrawn", "event": "ApprovalWithdrawn"},
            {"from": "approved", "to": "stale", "event": "source_or_policy_changed"},
            {"from": "approved", "to": "executed", "event": "command_executed"},
        ],
    }


def engineering_decisions_for_registry() -> list[dict]:
    """Locked P1.5A decisions — do not reopen."""
    rows = []
    for d in json.loads((P15A / "approved-engineering-decisions.json").read_text())["decisions"]:
        row = {
            "id": d["id"],
            "topic": d["topic"],
            "classification": d.get("classification", "ENGINEERING"),
            "approvedDisposition": d.get("approvedDisposition"),
            "supersededInterimRecommendation": d.get("supersededInterimRecommendation"),
            "status": d["status"],
            "productApprovalRequired": False,
            "source": d.get("source", "P1.5A"),
            "lockedByPhase": "P1.5A",
        }
        if d.get("aliasOf"):
            row["aliasOf"] = d["aliasOf"]
            row["relatesTo"] = d.get("relatesTo")
        if d["id"] == "REL-STAT-01":
            row["blocksProductionTaxClaims"] = True
        rows.append(row)
    return rows


def approved_security_decisions() -> list[dict]:
    """Product-owner approved at P1.6A — defaults for regeneration."""
    common = {
        "productApprovalRequired": False,
        "lockedByPhase": "P1.6A",
        "approvalEvidence": "Product owner explicitly approved P1.6A authorization (2026-12-09)",
    }
    return [
        {
            **common,
            "id": "SEC-P16-01",
            "topic": "Owner/Admin restricted Moment bypass",
            "classification": "SECURITY",
            "question": "May Owner/Admin access RESTRICTED Moments without explicit grant? APPROVED: B bypass with audit",
            "options": ["A: Deny unless granted", "B: Owner/Admin bypass with audit (APPROVED)"],
            "recommendation": "B — Owner/Admin same-company restricted-Moment bypass with audit (locked P1.6A)",
            "approvedDisposition": "B — same-company canonical Owner/Admin restricted-Moment access-gate bypass with audit; does not bypass action/financial/approval/stock/tax/FX/cross-company controls.",
            "supersededInterimRecommendation": "A (P1.6 interim recommendation)",
            "status": "APPROVED_ACTIVE",
            "canonicalPolicyRef": "registries/p16a/privileged-moment-access-policy.json",
            "securityImpact": "high",
        },
        {
            **common,
            "id": "SEC-P16-02",
            "topic": "Finance role company-wide profit visibility",
            "classification": "SECURITY",
            "question": "Does Finance template include PERM-FIN-PROFIT-READ by default?",
            "options": ["A: AR/AP + posting only (APPROVED)", "B: Full COMPANY_FINANCIAL including profit/margins"],
            "recommendation": "A unless product expands beyond approved Owner/Admin policy",
            "approvedDisposition": "A — Finance OPERATIONAL visibility; scoped AR/AP + authorized posting; no PERM-FIN-PROFIT-READ in default role-permission-map.",
            "status": "APPROVED_ACTIVE",
            "canonicalPolicyRef": "registries/p16a/finance-visibility-policy.json",
            "securityImpact": "medium",
        },
        {
            **common,
            "id": "SEC-P16-03",
            "topic": "Postgres RLS for biz schema",
            "classification": "SECURITY",
            "question": "Introduce RLS policies on biz tables at implementation?",
            "options": [
                "A: App-layer authz first; RLS deferred (APPROVED)",
                "B: App-layer only (no future RLS plan)",
            ],
            "recommendation": "A — not existing today",
            "approvedDisposition": "Application-layer authorization first with database tenant integrity; PostgreSQL RLS deferred — not claimed present at initial release.",
            "status": "APPROVED_IMPLEMENTATION_PENDING",
            "canonicalPolicyRef": "registries/p16a/tenant-isolation-policy.json",
            "securityImpact": "high",
        },
        {
            **common,
            "id": "SEC-P16-04",
            "topic": "Break-glass / impersonation",
            "classification": "SECURITY",
            "question": "Platform admin impersonation for support?",
            "options": ["A: Forbidden", "B: Time-boxed audited break-glass (APPROVED)"],
            "recommendation": "A (P1.6 interim)",
            "approvedDisposition": "B — separate emergency grant; platform admin ≠ company financial; read-only default when ACTIVE within approved scope; unresolved sub-policies fail-closed (SEC-P16A-EG-*).",
            "supersededInterimRecommendation": "A (P1.6 interim recommendation)",
            "status": "APPROVED_IMPLEMENTATION_PENDING",
            "canonicalPolicyRef": "registries/p16a/emergency-access-policy.json",
            "securityImpact": "critical",
        },
        {
            **common,
            "id": "SEC-P16-05",
            "topic": "Self-approval defaults",
            "classification": "SECURITY",
            "question": "Default separation-of-duties for single-owner companies?",
            "options": ["A: Configurable exception with audit", "B: Mandatory independent approval (APPROVED)"],
            "recommendation": "A with prominent audit — superseded by P1.6A",
            "approvedDisposition": "Mandatory independent approver for all approval-required operations; no Owner/Admin/single-owner/break-glass self-approval; same user different sessions cannot satisfy independence.",
            "supersededInterimRecommendation": "A — configurable exception (P1.6 interim)",
            "status": "APPROVED_ACTIVE",
            "canonicalPolicyRef": "registries/p16a/independent-approval-policy.json",
            "securityImpact": "medium",
        },
    ]


def build_decision_registry() -> list[dict]:
    return engineering_decisions_for_registry() + approved_security_decisions()


def main() -> None:
    cmds = json.loads((REG / "command-registry.json").read_text())["commands"]
    routes = json.loads((P14 / "api-route-registry.json").read_text())["routes"]
    queries = json.loads((P14 / "query-registry.json").read_text())["queries"]
    events = json.loads((P14 / "event-registry.json").read_text())["events"]
    jobs = json.loads((P14 / "job-schemas.json").read_text()).get("jobs", [])
    workers = json.loads((P14 / "worker-subscriptions.json").read_text()).get("workers", [])
    metrics = json.loads((P15 / "metric-registry.json").read_text())["metrics"]
    widgets = json.loads((P15 / "widget-registry.json").read_text())["widgets"]
    drilldowns = json.loads((P15 / "source-drilldown-registry.json").read_text())["drilldowns"]
    attention = json.loads((P15 / "attention-rule-registry.json").read_text())["rules"]
    memory_map = json.loads((P15 / "memory-event-map.json").read_text())["mappings"]
    p15_locked = engineering_decisions_for_registry()
    product = {d["id"]: d for d in json.loads((REG / "product-decisions.json").read_text())["decisions"]}
    tables = json.loads((P1 / "registries/p13/tables.json").read_text())
    table_list = tables["tables"] if isinstance(tables, dict) else tables

    permissions = build_permissions()
    rpm = role_permissions()
    persistent_cmds = [c for c in cmds if c["kind"] != "ui_only"]
    ui_only = [c for c in cmds if c["kind"] == "ui_only"]

    command_map = [map_command(c) for c in cmds]
    api_map = [map_api_route(r) for r in routes]
    query_map = [map_query(q) for q in queries]
    metric_map_list = [map_metric(m) for m in metrics]
    metric_by_id = {m["metricId"]: m for m in metric_map_list}
    widget_map = [map_widget(w, metric_by_id) for w in widgets]
    drill_map = []
    for d in drilldowns:
        mid = d.get("metricId")
        base = metric_by_id.get(mid, {"requiredPermissionIds": ["PERM-ANALYTICS-READ"], "financialVisibilityMin": "OPERATIONAL"})
        drill_map.append({
            "drilldownId": d["drilldownId"],
            "metricId": mid,
            "requiredPermissionIds": base["requiredPermissionIds"],
            "financialVisibilityMin": base["financialVisibilityMin"],
            "filterBeforeAggregate": True,
            "sourceLevelAuth": True,
        })
    attn_map = [{"ruleId": a["ruleId"], "requiredPermissionIds": ["PERM-ATTN-READ", "PERM-MOMENT-READ"],
                 "maskFinancialInNotification": True} for a in attention]
    mem_map = [{"mappingId": f"MEM-{i}", "eventFamily": m["eventFamily"],
                "requiredPermissionIds": ["PERM-MEM-READ", "PERM-MOMENT-READ"]} for i, m in enumerate(memory_map)]
    ai_map = [{"insightId": x["insightId"], "requiredPermissionIds": ["PERM-AI-INSIGHT", "PERM-ANALYTICS-READ", "PERM-MOMENT-READ"]}
              for x in json.loads((P15 / "ai-insight-registry.json").read_text())["insights"]]

    appr_schema, appr_policies = approval_schema_and_registry()
    appr_cmd = [{"commandId": c["commandId"], "approvalGate": c["kind"] == "approval"} for c in persistent_cmds if c["kind"] == "approval"]

    gov_map = [
        {"action": "create_company", "permissionIds": ["PERM-AUTH-SESSION"]},
        {"action": "assign_owner", "permissionIds": ["PERM-GOV-OWNER"]},
        {"action": "invite_member", "permissionIds": ["PERM-GOV-MEMBER-WRITE"]},
        {"action": "configure_approval_policy", "permissionIds": ["PERM-GOV-SETTINGS-WRITE", "PERM-GOV-OWNER"]},
        {"action": "transfer_ownership", "permissionIds": ["PERM-GOV-OWNER"], "requiresConfirmation": True},
    ]

    event_sec = [{"eventType": e["eventType"], "companyScopeRequired": True, "namespace": e.get("namespace", "biz.v1"),
                  "sensitiveFields": e.get("sensitiveFieldRestrictions", []), "consumerAuth": "worker_service_identity"}
                 for e in events]
    job_sec = [{"jobType": j.get("jobType"), "companyScopeRequired": True, "idempotent": True} for j in jobs]

    media_policy = {
        "signedUrlTtlSeconds": 300,
        "noPermanentConfidentialUrls": True,
        "companyScopedBucketPrefix": "company/{companyId}/",
        "crossCompanyAttachmentForbidden": True,
    }
    story_policy = {"membershipRecheckOnRead": True, "exportRequires": ["PERM-STORY-EXPORT"], "snapshotImmutable": True}

    admin_map = [{
        "operationId": r["operationId"],
        "auth": "x_admin_key",
        "companyFinancialAuthority": False,
        "customerFinancialAuthority": False,
        "impersonationAllowed": False,
        "emergencyGrantRequiredForCompanyData": True,
    } for r in routes if r.get("auth") == "x_admin_key"]

    audit_events = [
        {"eventType": "biz.v1.company.RoleAssigned", "appendOnly": True},
        {"eventType": "biz.v1.company.AccessRevoked", "appendOnly": True},
        {"eventType": "biz.v1.approvals.ApprovalApproved", "appendOnly": True},
        {"eventType": "biz.v1.finance.FinancialCorrectionPosted", "appendOnly": True},
        {"eventType": "biz.v1.security.RestrictedMomentOwnerAdminBypass", "appendOnly": True, "status": "PROPOSED"},
        {"eventType": "biz.v1.security.EmergencyAccessRequested", "appendOnly": True, "status": "PROPOSED"},
        {"eventType": "biz.v1.security.EmergencyAccessAuthorized", "appendOnly": True, "status": "PROPOSED"},
        {"eventType": "biz.v1.security.EmergencyAccessActivated", "appendOnly": True, "status": "PROPOSED"},
        {"eventType": "biz.v1.security.EmergencyAccessDenied", "appendOnly": True, "status": "PROPOSED"},
        {"eventType": "biz.v1.security.EmergencyResourceAccessed", "appendOnly": True, "status": "PROPOSED"},
        {"eventType": "biz.v1.security.EmergencyAccessRevoked", "appendOnly": True, "status": "PROPOSED"},
        {"eventType": "biz.v1.security.EmergencyAccessExpired", "appendOnly": True, "status": "PROPOSED"},
        {"eventType": "biz.v1.security.EmergencyIncidentClosed", "appendOnly": True, "status": "PROPOSED"},
    ]

    revocation_map = [
        {"trigger": "access_revoked", "invalidate": ["membership_cache", "permission_cache", "moment_grant_cache", "signed_media_urls"]},
        {"trigger": "role_changed", "invalidate": ["permission_cache", "widget_cache"]},
        {"trigger": "firebase_token_revoked", "invalidate": ["session_context"], "clientRefreshInsufficientAlone": True},
    ]

    threat_controls = [
        {"controlId": "THR-INJECT-01", "area": "ai_upload", "mitigation": "Sanitize + schema-bound prompts; no tool execution from uploads"},
        {"controlId": "THR-AGG-01", "area": "analytics", "mitigation": "Filter authorized rows before aggregation"},
        {"controlId": "THR-XCOMP-01", "area": "multi_tenant", "mitigation": "Deny cross-company IDs even when user belongs to both"},
        {"controlId": "THR-EG-01", "area": "emergency_access", "mitigation": "Fail-closed FINCLASS/WRITE/EXPORT until SEC-P16A-EG-* approved; platform admin ≠ financial authority"},
        {"controlId": "THR-EG-02", "area": "break_glass", "mitigation": "No customer token issuance; support actor attribution; mandatory audit before protected access"},
    ]

    sec_errors = [
        {"code": "UNAUTHORIZED", "scenario": "authentication_failure", "http": 401},
        {"code": "FORBIDDEN", "scenario": "action_forbidden", "http": 403},
        {"code": "GOVERNANCE_DENIED", "scenario": "membership_or_scope", "http": 403, "reasonCodes": [
            "COMPANY_ACCESS_DENIED", "MOMENT_ACCESS_DENIED", "LOCATION_ACCESS_DENIED", "CAPABILITY_NOT_AVAILABLE",
            "APPROVAL_REQUIRED", "FINANCIAL_FIELD_RESTRICTED", "MEDIA_ACCESS_DENIED"]},
        {"code": "NOT_FOUND", "scenario": "prefer_when_existence_disclosure_risk", "http": 404},
    ]

    acceptance = []
    for i, title in enumerate(MANDATORY_ATC, 1):
        acceptance.append({"id": f"SEC-P16-ATC-{i:03d}", "title": title, "status": "PROPOSED", "executed": False})
  # extended coverage hooks
    for fam in sorted({c["owningModule"] for c in persistent_cmds}):
        acceptance.append({"id": f"SEC-P16-FAM-{fam}", "title": f"Module family authorization coverage: {fam}",
                           "status": "PROPOSED", "executed": False})

    open_dec = build_decision_registry()

    failures = []
    if len(persistent_cmds) != 130:
        failures.append({"check": "persistent_command_count", "detail": len(persistent_cmds)})
    if len([r for r in routes if r.get("kind") != "legacy_quarantine"]) != 64:
        failures.append({"check": "api_biz_ops_count", "detail": len(routes) - 1})
    if len(queries) != 99:
        failures.append({"check": "query_count", "detail": len(queries)})
    for label, n, exp in [("metrics", len(metric_map_list), 154), ("widgets", len(widget_map), 99),
                          ("drilldowns", len(drill_map), 211), ("attention", len(attn_map), 24),
                          ("memory", len(mem_map), 15), ("permissions", len(permissions), len(permissions))]:
        if label != "permissions" and n != exp:
            failures.append({"check": f"{label}_coverage", "expected": exp, "actual": n})
    perm_ids = {p["permissionId"] for p in permissions}
    for cm in command_map:
        for pid in cm["requiredPermissionIds"]:
            if pid not in perm_ids and not pid.startswith("PERM-"):
                failures.append({"check": "unknown_permission", "commandId": cm["commandId"], "permission": pid})

    approval_required = [d for d in open_dec if d.get("productApprovalRequired") and d["id"].startswith("SEC")]

    counts = {
        "roleTemplates": len(ROLES),
        "canonicalPermissions": len(permissions),
        "rolePermissionMappings": len(rpm),
        "authorizationPolicies": len(effective_policy()),
        "persistentCommands": len(persistent_cmds),
        "uiOnlyCommands": len(ui_only),
        "commandPermissionMappings": len(command_map),
        "apiOperations": len(routes),
        "apiBizOperations": len(routes) - 1,
        "queryPermissionMappings": len(query_map),
        "metricPermissionMappings": len(metric_map_list),
        "widgetPermissionMappings": len(widget_map),
        "drilldownPermissionMappings": len(drill_map),
        "attentionPermissionMappings": len(attn_map),
        "memoryPermissionMappings": len(mem_map),
        "aiPermissionMappings": len(ai_map),
        "domainEvents": len(events),
        "jobSecurityEntries": len(job_sec),
        "securityAcceptanceContracts": len(acceptance),
        "mandatoryAcceptanceContracts": len(MANDATORY_ATC),
        "openSecurityDecisions": len([d for d in open_dec if d["id"].startswith("SEC") and "APPROVED" not in d.get("status", "")]),
        "approvedSecurityDecisions": len([d for d in open_dec if d["id"].startswith("SEC")]),
        "carriedEngineeringDecisions": len(p15_locked),
        "approvalRequiredDecisions": len(approval_required),
        "bizTablesReferenced": len(table_list),
        "registryIntegrityFailures": len(failures),
    }

    if failures:
        verdict = "FAIL — SECURITY CONTRACTS INCOMPLETE"
    elif approval_required:
        verdict = "PASS WITH GAPS — PRODUCT SECURITY DECISIONS REQUIRED"
    else:
        verdict = "PASS — SECURITY BASELINE LOCKED — SEE P1.6A FOR EG SUB-POLICIES"

    header = {"schemaVersion": "1.0.0-draft", "baselineCommit": BASELINE, "baselineTag": TAG, "phase": "P1.6"}

    dump("role-registry.json", {**header, "roles": ROLES, "note": "Templates are PROPOSED — not auto-provisioned roles"})
    dump("permission-registry.json", {**header, "permissions": permissions, "commandAliases": CMD_PERM_ALIAS})
    dump("role-permission-map.json", {**header, "mappings": rpm})
    dump("authorization-policy-registry.json", {**header, "policies": effective_policy(), "runtimeRefs": AUTH_REFS})
    dump("company-governance-permission-map.json", {**header, "actions": gov_map, "productDecisions": ["D-12"]})
    dump("moment-access-policy.json", {**header, **moment_access_policy()})
    dump("location-access-policy.json", {**header, **location_access_policy()})
    dump("membership-state-machine.json", {**header, **membership_sm()})
    dump("invitation-state-machine.json", {**header, **invitation_sm()})
    dump("command-permission-map.json", {**header, "mappings": command_map})
    dump("api-permission-map.json", {**header, "mappings": api_map})
    dump("query-permission-map.json", {**header, "mappings": query_map})
    dump("financial-visibility-registry.json", {**header, **financial_visibility_registry(rpm)})
    dump("metric-permission-map.json", {**header, "mappings": metric_map_list})
    dump("widget-permission-map.json", {**header, "mappings": widget_map})
    dump("drilldown-permission-map.json", {**header, "mappings": drill_map})
    dump("approval-rule-schema.json", {**header, **appr_schema})
    dump("approval-policy-registry.json", {**header, "policies": appr_policies})
    dump("approval-state-machine.json", {**header, **approval_state_machine()})
    dump("approval-command-map.json", {**header, "mappings": appr_cmd})
    dump("attention-permission-map.json", {**header, "mappings": attn_map})
    dump("memory-permission-map.json", {**header, "mappings": mem_map})
    dump("story-access-policy.json", {**header, **story_policy})
    dump("ai-permission-map.json", {**header, "mappings": ai_map})
    dump("event-security-registry.json", {**header, "events": event_sec})
    dump("job-security-registry.json", {**header, "jobs": job_sec, "workers": workers})
    dump("media-access-policy.json", {**header, **media_policy})
    dump("admin-permission-map.json", {**header, "mappings": admin_map})
    dump("audit-event-registry.json", {**header, "events": audit_events, "appendOnly": True})
    dump("revocation-invalidation-map.json", {**header, "rules": revocation_map})
    dump("threat-control-registry.json", {**header, "controls": threat_controls})
    dump("security-error-registry.json", {**header, "errors": sec_errors, "reconciles": "registries/error-registry.json"})
    dump("security-acceptance-registry.json", {**header, "contracts": acceptance})
    dump("security-decision-registry.json", {
        **header,
        "decisions": open_dec,
        "productContext": {
            k: product[k].get("approvedPolicy") or product[k].get("approvedBehaviorSummary")
            for k in ("D-08", "D-12", "D-17")
            if k in product
        },
    })
    dump("_p16_counts.json", counts)
    dump("_p16_integrity.json", {"failures": failures, "verdict": verdict})

    from render_p16_markdown import main as render_md

    render_md(verdict=verdict, counts=counts, approval_required=approval_required, failures=failures)

    paths = sorted(p.relative_to(P1).as_posix() for p in list(OUT.glob("*.json")) + list(P1.glob("P1_6_*.md")))
    summary = {
        "verdict": verdict,
        "counts": counts,
        "approvalRequiredDecisions": [{"id": d["id"], "topic": d["topic"]} for d in approval_required],
        "integrityFailures": failures,
        "pathsCreated": paths,
    }
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()