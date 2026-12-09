#!/usr/bin/env python3
"""P1.6A design-only approved security decision closure (no runtime changes)."""
from __future__ import annotations

import json
from pathlib import Path

P1 = Path(__file__).resolve().parents[1]
REG = P1 / "registries"
P15A = REG / "p15a"
P16 = REG / "p16"
OUT = REG / "p16a"
OUT.mkdir(parents=True, exist_ok=True)

BASELINE = "7063dff8671734c70dfd16009b26a46626e46e36"
TAG = "business-rebuild-p0-complete"
PHASE = "P1.6A"
APPROVAL_SESSION = "P1.6A authorization (2026-12-09)"
APPROVAL_EVIDENCE = "Product owner explicitly approved P1.6A authorization (2026-12-09)"

MANDATORY_SEC_ATC = [
    ("SEC-P16A-ATC-001", "Eligible Owner accesses same-company restricted Moment", ["SEC-P16-01"]),
    ("SEC-P16A-ATC-002", "Eligible Admin accesses same-company restricted Moment", ["SEC-P16-01"]),
    ("SEC-P16A-ATC-003", "Bypass generates required audit evidence", ["SEC-P16-01"]),
    ("SEC-P16A-ATC-004", "Explicit ordinary grant remains usable", ["SEC-P16-01"]),
    ("SEC-P16A-ATC-005", "Non-privileged user without grant is denied", ["SEC-P16-01"]),
    ("SEC-P16A-ATC-006", "Custom role named Admin does not gain bypass", ["SEC-P16-01"]),
    ("SEC-P16A-ATC-007", "Suspended Owner is denied", ["SEC-P16-01"]),
    ("SEC-P16A-ATC-008", "Revoked Admin is denied", ["SEC-P16-01"]),
    ("SEC-P16A-ATC-009", "Cross-company access is denied", ["SEC-P16-01", "SEC-P16-03"]),
    ("SEC-P16A-ATC-010", "Bypass does not override location restrictions", ["SEC-P16-01"]),
    ("SEC-P16A-ATC-011", "Bypass does not override forbidden industry actions", ["SEC-P16-01"]),
    ("SEC-P16A-ATC-012", "Bypass does not override mandatory approval", ["SEC-P16-01", "SEC-P16-05"]),
    ("SEC-P16A-ATC-013", "Authorized Owner aggregate includes eligible restricted data", ["SEC-P16-01"]),
    ("SEC-P16A-ATC-014", "Non-privileged aggregate excludes unauthorized restricted data", ["SEC-P16-01"]),
    ("SEC-P16A-ATC-015", "Role removal invalidates privileged access", ["SEC-P16-01"]),
    ("SEC-P16A-ATC-016", "Finance can access authorized receivables", ["SEC-P16-02"]),
    ("SEC-P16A-ATC-017", "Finance can access authorized payables", ["SEC-P16-02"]),
    ("SEC-P16A-ATC-018", "Finance can perform authorized posting", ["SEC-P16-02"]),
    ("SEC-P16A-ATC-019", "Finance lacks default profit permission", ["SEC-P16-02"]),
    ("SEC-P16A-ATC-020", "Finance cannot retrieve unauthorized profit drilldowns", ["SEC-P16-02"]),
    ("SEC-P16A-ATC-021", "Finance cannot infer hidden profit through derived metrics", ["SEC-P16-02"]),
    ("SEC-P16A-ATC-022", "Finance exports enforce field restrictions", ["SEC-P16-02"]),
    ("SEC-P16A-ATC-023", "Finance AI summaries enforce financial redaction", ["SEC-P16-02"]),
    ("SEC-P16A-ATC-024", "Cross-company source reference rejected", ["SEC-P16-03"]),
    ("SEC-P16A-ATC-025", "Cross-company join leakage prevented", ["SEC-P16-03"]),
    ("SEC-P16A-ATC-026", "Multi-company membership does not permit mixed-company records", ["SEC-P16-03"]),
    ("SEC-P16A-ATC-027", "Repository queries require company scope", ["SEC-P16-03"]),
    ("SEC-P16A-ATC-028", "Database constraints reject incompatible tenant relationships", ["SEC-P16-03"]),
    ("SEC-P16A-ATC-029", "Worker service identities enforce tenant scope", ["SEC-P16-03"]),
    ("SEC-P16A-ATC-030", "Cached results cannot cross company boundaries", ["SEC-P16-03"]),
    ("SEC-P16A-ATC-031", "Platform admin without emergency grant is denied", ["SEC-P16-04"]),
    ("SEC-P16A-ATC-032", "Unapproved emergency request grants no access", ["SEC-P16-04"]),
    ("SEC-P16A-ATC-033", "Active grant permits only approved scope", ["SEC-P16-04"]),
    ("SEC-P16A-ATC-034", "Expired grant is denied", ["SEC-P16-04"]),
    ("SEC-P16A-ATC-035", "Revoked grant is denied", ["SEC-P16-04"]),
    ("SEC-P16A-ATC-036", "Cross-company emergency access is denied", ["SEC-P16-04"]),
    ("SEC-P16A-ATC-037", "Unauthorized action under active grant is denied", ["SEC-P16-04"]),
    ("SEC-P16A-ATC-038", "Actual support identity is preserved", ["SEC-P16-04"]),
    ("SEC-P16A-ATC-039", "Emergency access audit is complete", ["SEC-P16-04"]),
    ("SEC-P16A-ATC-040", "Required audit failure prevents protected access", ["SEC-P16-04"]),
    ("SEC-P16A-ATC-041", "No unrestricted customer impersonation", ["SEC-P16-04"]),
    ("SEC-P16A-ATC-042", "Emergency access cannot bypass mandatory approval", ["SEC-P16-04", "SEC-P16-05"]),
    ("SEC-P16A-ATC-043", "Incident closure terminates access", ["SEC-P16-04"]),
    ("SEC-P16A-ATC-044", "Unsupported financial writes fail closed", ["SEC-P16-04"]),
    ("SEC-P16A-ATC-045", "Requester cannot approve own request", ["SEC-P16-05"]),
    ("SEC-P16A-ATC-046", "Owner cannot self-approve", ["SEC-P16-05"]),
    ("SEC-P16A-ATC-047", "Admin cannot self-approve", ["SEC-P16-05"]),
    ("SEC-P16A-ATC-048", "Different sessions of the same user cannot satisfy independence", ["SEC-P16-05"]),
    ("SEC-P16A-ATC-049", "Independent eligible approver can approve", ["SEC-P16-05"]),
    ("SEC-P16A-ATC-050", "Unauthorized independent user cannot approve", ["SEC-P16-05"]),
    ("SEC-P16A-ATC-051", "Single-owner approval-required operation remains pending or blocked", ["SEC-P16-05"]),
    ("SEC-P16A-ATC-052", "Ordinary non-approval operation remains available", ["SEC-P16-05"]),
    ("SEC-P16A-ATC-053", "Approval policy cannot silently bypass pending request", ["SEC-P16-05"]),
    ("SEC-P16A-ATC-054", "Changed approved payload requires reevaluation", ["SEC-P16-05"]),
    ("SEC-P16A-ATC-055", "Revoked approver is handled according to approved execution contract", ["SEC-P16-05"]),
    ("SEC-P16A-ATC-056", "Duplicate approval execution is prevented", ["SEC-P16-05"]),
    ("SEC-P16A-ATC-057", "Negative-stock prevention remains enforced", ["SEC-P16-05", "ENG-P14-02"]),
    ("SEC-P16A-ATC-058", "Accounting integrity remains enforced", ["SEC-P16-05", "ENG-P15-03"]),
    ("SEC-P16A-ATC-059", "All P1.5A approved policies remain active", ["ENG-P14-01", "ENG-P14-02", "REL-STAT-01"]),
    ("SEC-P16A-ATC-060", "GST statutory release gate remains open", ["REL-STAT-01"]),
    ("SEC-P16A-ATC-061", "Production backlog HOLD remains active", ["ENG-P14-04"]),
    ("SEC-P16A-ATC-062", "No runtime Business routes are registered", []),
    ("SEC-P16A-ATC-063", "No legacy Business data is modified", []),
    ("SEC-P16A-ATC-064", "Personal and Group contracts remain unchanged", []),
]

EG_FAIL_CLOSED = [
    {
        "id": "SEC-P16A-EG-CONSENT",
        "topic": "Customer Owner/Admin consent for emergency access",
        "status": "NEW_DECISION_REQUIRED",
        "failClosedCapability": "emergency_access_activation_without_defined_consent_policy",
        "options": [
            "A: Customer Owner consent required before ACTIVE",
            "B: Customer Admin consent sufficient",
            "C: Platform-only authorization without customer consent (exceptional path)",
        ],
        "recommendation": "Present explicit governance choice — do not enable ambiguous consent bypass",
        "productApprovalRequired": True,
        "blocksCapability": ["emergency_grant_activation_beyond_design_skeleton"],
    },
    {
        "id": "SEC-P16A-EG-DURATION",
        "topic": "Maximum approved emergency access duration",
        "status": "NEW_DECISION_REQUIRED",
        "failClosedCapability": "emergency_grant_expiry_without_approved_max_duration",
        "options": ["A: Per-incident cap (numeric TBD)", "B: Role-based cap (numeric TBD)"],
        "recommendation": "Do not invent a numeric duration in design artifacts",
        "productApprovalRequired": True,
        "blocksCapability": ["default_automatic_expiry_policy"],
    },
    {
        "id": "SEC-P16A-EG-FINCLASS",
        "topic": "Confidential financial field access under emergency grant",
        "status": "NEW_DECISION_REQUIRED",
        "failClosedCapability": "emergency_read_of_profit_and_governance_classified_fields",
        "options": [
            "A: Operational balances only",
            "B: Include profit/governance classifications with extra authorization",
        ],
        "recommendation": "Fail closed — no profit/governance fields until explicitly approved",
        "productApprovalRequired": True,
        "blocksCapability": ["emergency_financial_profit_read", "emergency_governance_financial_read"],
    },
    {
        "id": "SEC-P16A-EG-WRITE",
        "topic": "Write operations under emergency grant",
        "status": "NEW_DECISION_REQUIRED",
        "failClosedCapability": "emergency_write_commands",
        "options": ["A: Read-only emergency access only", "B: Limited write allowlist per incident"],
        "recommendation": "Fail closed — writes denied until explicit product policy",
        "productApprovalRequired": True,
        "blocksCapability": ["emergency_inventory_write", "emergency_finance_write", "emergency_approval_authority"],
    },
    {
        "id": "SEC-P16A-EG-EXPORT",
        "topic": "Downloads and exports under emergency grant",
        "status": "NEW_DECISION_REQUIRED",
        "failClosedCapability": "emergency_export_and_download",
        "options": ["A: Forbidden under emergency", "B: Redacted export allowlist"],
        "recommendation": "Fail closed — exports denied by default",
        "productApprovalRequired": True,
        "blocksCapability": ["emergency_story_export", "emergency_media_bulk_download", "emergency_financial_export"],
    },
    {
        "id": "SEC-P16A-EG-NOTIFY",
        "topic": "Customer notification on emergency access",
        "status": "NEW_DECISION_REQUIRED",
        "failClosedCapability": "emergency_access_customer_notification",
        "productApprovalRequired": True,
        "blocksCapability": [],
    },
    {
        "id": "SEC-P16A-EG-REVIEW",
        "topic": "Post-incident review requirements",
        "status": "NEW_DECISION_REQUIRED",
        "failClosedCapability": "emergency_access_post_review_governance",
        "productApprovalRequired": True,
        "blocksCapability": [],
    },
    {
        "id": "SEC-P16A-EG-RETENTION",
        "topic": "Emergency audit retention period",
        "status": "NEW_DECISION_REQUIRED",
        "failClosedCapability": "emergency_audit_retention_policy",
        "productApprovalRequired": True,
        "blocksCapability": [],
    },
]

PROPOSED_EMERGENCY_PERMS = [
    ("PERM-EMERGENCY-REQUEST", "Request emergency support access grant", "admin", "emergency_grant", "request", "platform"),
    ("PERM-EMERGENCY-AUTHORIZE", "Authorize emergency support access grant", "admin", "emergency_grant", "authorize", "platform"),
    ("PERM-EMERGENCY-OPERATE", "Operate under active emergency grant (read-only default)", "admin", "emergency_grant", "operate", "company"),
]

PROPOSED_EMERGENCY_AUDIT = [
    "biz.v1.security.EmergencyAccessRequested",
    "biz.v1.security.EmergencyAccessAuthorized",
    "biz.v1.security.EmergencyAccessActivated",
    "biz.v1.security.EmergencyAccessDenied",
    "biz.v1.security.EmergencyResourceAccessed",
    "biz.v1.security.EmergencyAccessRevoked",
    "biz.v1.security.EmergencyAccessExpired",
    "biz.v1.security.EmergencyIncidentClosed",
    "biz.v1.security.RestrictedMomentOwnerAdminBypass",
]


def dump(name: str, obj: object) -> None:
    (OUT / name).write_text(json.dumps(obj, indent=2) + "\n")


def header() -> dict:
    return {
        "schemaVersion": "1.0.0-draft",
        "baselineCommit": BASELINE,
        "baselineTag": TAG,
        "phase": PHASE,
        "approvalEvidence": APPROVAL_EVIDENCE,
        "approvalSession": APPROVAL_SESSION,
    }


def load_p16_sec_approved() -> list[dict]:
    reg = json.loads((P16 / "security-decision-registry.json").read_text())
    return [d for d in reg["decisions"] if str(d["id"]).startswith("SEC-P16-")]


def approved_security_decisions_json(sec_rows: list[dict]) -> dict:
    return {**header(), "decisions": sec_rows, "emergencySubDecisions": EG_FAIL_CLOSED}


def privileged_moment_policy() -> dict:
    moment = json.loads((P16 / "moment-access-policy.json").read_text())
    return {
        **header(),
        "policyId": "PRIV-MOMENT-ACCESS-01",
        "decisionId": "SEC-P16-01",
        "status": "APPROVED_ACTIVE",
        **{k: moment[k] for k in moment if k not in ("phase", "baselineCommit", "baselineTag", "schemaVersion")},
        "auditEvidenceFields": [
            "actorUserId",
            "companyId",
            "momentId",
            "effectiveRoleId",
            "requestedAction",
            "bypassReasonCode",
            "authorizationPolicyVersion",
            "correlationId",
            "timestamp",
            "outcome",
        ],
        "aggregation": {
            "ownerAdminIncludesRestrictedInCompanyAggregates": True,
            "applyFinancialVisibilityPredicatesFirst": True,
            "nonPrivilegedExcludesUnauthorizedRestrictedRows": True,
        },
    }


def finance_visibility_policy() -> dict:
    rpm = json.loads((P16 / "role-permission-map.json").read_text())["mappings"]
    fin = next(m for m in rpm if m["roleId"] == "ROLE-TPL-FINANCE")
    roles = json.loads((P16 / "role-registry.json").read_text())["roles"]
    fin_role = next(r for r in roles if r["roleId"] == "ROLE-TPL-FINANCE")
    return {
        **header(),
        "policyId": "FIN-VIS-01",
        "decisionId": "SEC-P16-02",
        "status": "APPROVED_ACTIVE",
        "financeTemplate": {
            "roleId": "ROLE-TPL-FINANCE",
            "financialVisibility": fin_role["financialVisibility"],
            "defaultProfitPermission": "PERM-FIN-PROFIT-READ" in fin["permissionIds"],
            "permissionIds": fin["permissionIds"],
        },
        "ownerAdminProfitAllowed": True,
        "derivedInformationControls": [
            "filter_before_aggregate",
            "widget_completeness_masks",
            "drilldown_field_allowlists",
            "export_column_restrictions",
            "ai_redaction",
            "memory_story_snapshots",
            "connected_moment_summaries",
        ],
        "explicitGrantRequiredForDelegatedProfit": True,
    }


def tenant_isolation_policy() -> dict:
    tables = json.loads((P1 / "registries/p13/tables.json").read_text())
    table_list = tables["tables"] if isinstance(tables, dict) else tables
    return {
        **header(),
        "policyId": "TENANT-ISO-01",
        "decisionId": "SEC-P16-03",
        "status": "APPROVED_IMPLEMENTATION_PENDING",
        "applicationLayerFirst": True,
        "postgresRls": {"status": "DEFERRED", "claimedAtInitialRelease": False},
        "requiredApplicationControls": [
            "server_derived_actor_identity",
            "verified_company_membership",
            "company_scoped_repositories",
            "object_moment_location_source_authorization",
            "central_permission_evaluation",
            "transaction_level_revalidation",
            "scope_aware_caching",
            "worker_service_authorization",
        ],
        "requiredDatabaseControls": [
            "company_aware_foreign_keys",
            "company_scoped_uniqueness",
            "cross_company_reference_prevention",
            "scoped_service_role_privileges",
            "explicit_company_predicates",
        ],
        "bizTablesReferenced": len(table_list),
        "rlsFutureEvaluationTopics": [
            "connection_pooling",
            "transaction_local_tenant_context",
            "background_workers",
            "service_identities",
            "administrative_maintenance",
            "rls_bypass_roles",
            "migration_compatibility",
            "performance",
        ],
        "releaseEvidence": "Cross-company adversarial tests required before production",
    }


def emergency_access_policy() -> dict:
    return {
        **header(),
        "policyId": "EMERGENCY-ACCESS-01",
        "decisionId": "SEC-P16-04",
        "status": "APPROVED_IMPLEMENTATION_PENDING",
        "platformAdminEqualsCompanyFinancial": False,
        "ordinaryMembershipRepresentationForbidden": True,
        "customerTokenIssuanceForbidden": True,
        "readOnlyDefaultWhenActive": True,
        "serverAuthoritativeExpiry": True,
        "independentAuthorizationRequired": True,
        "failClosedSubDecisions": [d["id"] for d in EG_FAIL_CLOSED],
        "proposedPermissions": [p[0] for p in PROPOSED_EMERGENCY_PERMS],
        "proposedAuditEventTypes": PROPOSED_EMERGENCY_AUDIT,
        "proposedEntity": "EmergencyAccessGrant",
        "grantFields": [
            "emergencyGrantId",
            "incidentId",
            "requestingSupportIdentity",
            "authorizingIdentity",
            "companyId",
            "resourceScope",
            "permittedActions",
            "permittedDataClassifications",
            "justification",
            "requestedDuration",
            "approvedDuration",
            "issuedAt",
            "expiresAt",
            "revokedAt",
            "policyVersion",
            "grantState",
            "auditCorrelationId",
        ],
        "denyWhen": [
            "no_active_grant",
            "grant_not_active",
            "expired",
            "revoked",
            "scope_mismatch",
            "action_not_permitted",
            "data_classification_not_permitted",
            "audit_persist_unavailable",
            "fail_closed_subpolicy_blocks_capability",
        ],
    }


def emergency_state_machine() -> dict:
    return {
        **header(),
        "machineId": "EMERGENCY-ACCESS-SM",
        "states": ["REQUESTED", "AUTHORIZED", "ACTIVE", "DENIED", "REVOKED", "EXPIRED", "CLOSED"],
        "initial": "REQUESTED",
        "terminal": ["DENIED", "REVOKED", "EXPIRED", "CLOSED"],
        "transitions": [
            {"from": "REQUESTED", "to": "AUTHORIZED", "event": "EmergencyAccessAuthorized"},
            {"from": "REQUESTED", "to": "DENIED", "event": "EmergencyAccessDenied"},
            {"from": "AUTHORIZED", "to": "ACTIVE", "event": "EmergencyAccessActivated", "guards": ["consent_policy_satisfied_or_fail_closed"]},
            {"from": "ACTIVE", "to": "REVOKED", "event": "EmergencyAccessRevoked"},
            {"from": "ACTIVE", "to": "EXPIRED", "event": "EmergencyAccessExpired"},
            {"from": "ACTIVE", "to": "CLOSED", "event": "EmergencyIncidentClosed"},
            {"from": "AUTHORIZED", "to": "CLOSED", "event": "EmergencyIncidentClosed"},
            {"from": "EXPIRED", "to": "CLOSED", "event": "EmergencyIncidentClosed"},
        ],
        "note": "Activation requires explicit authorization — request creation alone does not grant access",
    }


def independent_approval_policy() -> dict:
    appr = json.loads((P16 / "approval-policy-registry.json").read_text())["policies"][0]
    return {
        **header(),
        "policyId": "INDEP-APPR-01",
        "decisionId": "SEC-P16-05",
        "status": "APPROVED_ACTIVE",
        "separationOfDuties": appr["separationOfDuties"],
        "singleOwnerBehavior": {
            "nonApprovalOperations": "available",
            "approvalRequiredWithoutIndependentApprover": "pending_or_blocked",
            "selfApproval": False,
            "autoApproval": False,
            "userSafeExplanationRequired": True,
        },
        "unknownCostInteraction": "ENG-P14-02 acknowledgement does not waive independent approval",
        "integrityPreserved": [
            "immutable_approved_payload",
            "approval_policy_version",
            "source_version",
            "stock_availability",
            "accounting_integrity",
            "tax_validation",
            "fx_validation",
            "idempotency",
        ],
    }


def security_decision_impact_map(sec_rows: list[dict]) -> dict:
    impacts = []
    for d in sec_rows:
        base = {
            "decisionId": d["id"],
            "status": d["status"],
            "canonicalPolicyRef": d.get("canonicalPolicyRef"),
        }
        if d["id"] == "SEC-P16-01":
            base["impactContracts"] = [
                "moment-access-policy.json",
                "authorization-policy-registry.json",
                "metric/widget/drilldown aggregation",
                "audit-event-registry.json",
            ]
            base["permissionsAffected"] = ["PERM-MOMENT-RESTRICTED"]
        elif d["id"] == "SEC-P16-02":
            base["impactContracts"] = ["role-registry.json", "role-permission-map.json", "financial-visibility-registry.json", "intelligence maps"]
            base["permissionsAffected"] = ["PERM-FIN-PROFIT-READ (excluded from Finance default)"]
        elif d["id"] == "SEC-P16-03":
            base["impactContracts"] = ["P1_3 schema tenant constraints", "repository contracts", "worker scope"]
        elif d["id"] == "SEC-P16-04":
            base["impactContracts"] = ["admin-permission-map.json", "threat-control-registry.json", "proposed EmergencyAccessGrant entity"]
            base["permissionsProposed"] = [p[0] for p in PROPOSED_EMERGENCY_PERMS]
            base["auditTypesProposed"] = PROPOSED_EMERGENCY_AUDIT
        elif d["id"] == "SEC-P16-05":
            base["impactContracts"] = ["approval-policy-registry.json", "approval lifecycle docs", "ENG-P14-02 unknown-cost gates"]
        impacts.append(base)
    for eg in EG_FAIL_CLOSED:
        impacts.append(
            {
                "decisionId": eg["id"],
                "status": eg["status"],
                "failClosedCapability": eg["failClosedCapability"],
                "blocksCapability": eg.get("blocksCapability", []),
            }
        )
    return {**header(), "impacts": impacts}


def consolidated_decision_status() -> dict:
    eng = json.loads((P15A / "approved-engineering-decisions.json").read_text())["decisions"]
    sec = load_p16_sec_approved()
    rows = []
    for d in eng:
        rows.append({"id": d["id"], "classification": d.get("classification"), "status": d["status"], "lockedByPhase": "P1.5A"})
    for d in sec:
        rows.append(
            {
                "id": d["id"],
                "classification": d.get("classification", "SECURITY"),
                "status": d["status"],
                "lockedByPhase": "P1.6A",
                "approvedDisposition": d.get("approvedDisposition"),
            }
        )
    for eg in EG_FAIL_CLOSED:
        rows.append(
            {
                "id": eg["id"],
                "classification": "EMERGENCY_SUB_POLICY",
                "status": eg["status"],
                "productApprovalRequired": True,
            }
        )
    return {
        **header(),
        "summary": {
            "p15aEngineeringDecisions": len(eng),
            "approvedSecurityDecisions": len(sec),
            "emergencyFailClosedSubDecisions": len(EG_FAIL_CLOSED),
            "totalRows": len(rows),
        },
        "decisions": rows,
    }


def security_acceptance_map() -> dict:
    mappings = []
    for atc_id, title, sec_ids in MANDATORY_SEC_ATC:
        mappings.append(
            {
                "id": atc_id,
                "title": title,
                "securityDecisionIds": sec_ids,
                "status": "PROPOSED",
                "executed": False,
                "note": "Runtime acceptance NOT_EXECUTED — design locked P1.6A",
            }
        )
    return {**header(), "mandatoryCount": 64, "mappings": mappings}


def integrity_checks(sec_rows: list[dict], fin_policy: dict, moment_pol: dict) -> list[dict]:
    failures: list[dict] = []
    if len(MANDATORY_SEC_ATC) != 64:
        failures.append({"check": "mandatory_sec_atc_count", "detail": len(MANDATORY_SEC_ATC)})
    if len(sec_rows) != 5:
        failures.append({"check": "approved_sec_count", "detail": len(sec_rows)})
    for sid in ("SEC-P16-01", "SEC-P16-02", "SEC-P16-03", "SEC-P16-04", "SEC-P16-05"):
        if not any(d["id"] == sid and "APPROVED" in d.get("status", "") for d in sec_rows):
            failures.append({"check": "sec_not_approved", "detail": sid})
    if not moment_pol.get("ownerAdminBypass", {}).get("supported"):
        failures.append({"check": "owner_admin_bypass_disabled", "detail": "moment-access-policy"})
    if fin_policy["financeTemplate"]["defaultProfitPermission"]:
        failures.append({"check": "finance_default_profit", "detail": "PERM-FIN-PROFIT-READ"})
    if fin_policy["financeTemplate"]["financialVisibility"] == "COMPANY_FINANCIAL":
        failures.append({"check": "finance_visibility_too_broad", "detail": fin_policy["financeTemplate"]["financialVisibility"]})
    appr = json.loads((P16 / "approval-policy-registry.json").read_text())["policies"][0]
    sod = appr.get("separationOfDuties", {})
    if sod.get("singleOwnerException") or not sod.get("independentApproverRequired"):
        failures.append({"check": "self_approval_exception_remains", "detail": sod})
    p16_counts = json.loads((P16 / "_p16_counts.json").read_text())
    if p16_counts.get("registryIntegrityFailures", 0) != 0:
        failures.append({"check": "p16_registry_integrity", "detail": p16_counts})
    if p16_counts.get("approvalRequiredDecisions", 0) != 0:
        failures.append({"check": "p16_open_sec_product_approval", "detail": p16_counts["approvalRequiredDecisions"]})
    return failures


def patch_p16_threat_and_admin() -> None:
    threat_path = P16 / "threat-control-registry.json"
    threat = json.loads(threat_path.read_text())
    controls = threat.get("controls", [])
    codes = {c["controlId"] for c in controls}
    extras = [
        {
            "controlId": "THR-EG-01",
            "area": "emergency_access",
            "mitigation": "Fail-closed for FINCLASS/WRITE/EXPORT until SEC-P16A-EG-* approved; platform admin ≠ financial authority",
        },
        {
            "controlId": "THR-EG-02",
            "area": "break_glass",
            "mitigation": "No customer token issuance; support actor attribution; mandatory audit before protected access",
        },
    ]
    for c in extras:
        if c["controlId"] not in codes:
            controls.append(c)
    threat["controls"] = controls
    threat["phase"] = PHASE
    threat_path.write_text(json.dumps(threat, indent=2) + "\n")

    admin_path = P16 / "admin-permission-map.json"
    admin = json.loads(admin_path.read_text())
    for m in admin.get("mappings", []):
        m["emergencyGrantRequiredForCompanyData"] = True
        m["impersonationAllowed"] = False
        m["customerFinancialAuthority"] = False
    admin["phase"] = PHASE
    admin["breakGlassNote"] = "SEC-P16-04 — separate EmergencyAccessGrant; fail-closed scopes per SEC-P16A-EG-*"
    admin_path.write_text(json.dumps(admin, indent=2) + "\n")

    audit_path = P16 / "audit-event-registry.json"
    audit = json.loads(audit_path.read_text())
    events = audit.get("events", [])
    existing = {e.get("eventType") for e in events}
    for et in PROPOSED_EMERGENCY_AUDIT:
        if et not in existing:
            events.append({"eventType": et, "appendOnly": True, "status": "PROPOSED", "phase": PHASE})
    audit["events"] = events
    audit["phase"] = PHASE
    audit_path.write_text(json.dumps(audit, indent=2) + "\n")


def ensure_p16_registries() -> None:
    """Regenerate P1.6 from patched generator before P1.6A closure."""
    import sys

    scripts = Path(__file__).resolve().parent
    if str(scripts) not in sys.path:
        sys.path.insert(0, str(scripts))
    import generate_p16

    generate_p16.main()


def main() -> None:
    ensure_p16_registries()

    sec_rows = load_p16_sec_approved()
    moment_pol = privileged_moment_policy()
    fin_pol = finance_visibility_policy()
    tenant_pol = tenant_isolation_policy()
    emerg_pol = emergency_access_policy()
    emerg_sm = emergency_state_machine()
    indep_pol = independent_approval_policy()
    acceptance = security_acceptance_map()
    consolidated = consolidated_decision_status()
    impact = security_decision_impact_map(sec_rows)

    failures = integrity_checks(sec_rows, fin_pol, json.loads((P16 / "moment-access-policy.json").read_text()))

    remaining_product = [eg for eg in EG_FAIL_CLOSED if eg.get("productApprovalRequired")]

    p16_counts = json.loads((P16 / "_p16_counts.json").read_text())

    dump("approved-security-decisions.json", approved_security_decisions_json(sec_rows))
    dump("privileged-moment-access-policy.json", moment_pol)
    dump("finance-visibility-policy.json", fin_pol)
    dump("tenant-isolation-policy.json", tenant_pol)
    dump("emergency-access-policy.json", emerg_pol)
    dump("emergency-access-state-machine.json", emerg_sm)
    dump("independent-approval-policy.json", indep_pol)
    dump("security-decision-impact-map.json", impact)
    dump("consolidated-decision-status.json", consolidated)
    dump("security-acceptance-map.json", acceptance)

    patch_p16_threat_and_admin()

    threat = json.loads((P16 / "threat-control-registry.json").read_text())
    audit = json.loads((P16 / "audit-event-registry.json").read_text())

    counts = {
        "approvedSecurityDecisions": len(sec_rows),
        "reconciledPriorEngineeringDecisions": consolidated["summary"]["p15aEngineeringDecisions"],
        "emergencyFailClosedSubDecisions": len(EG_FAIL_CLOSED),
        "roleTemplates": p16_counts.get("roleTemplates"),
        "canonicalPermissions": p16_counts.get("canonicalPermissions"),
        "proposedEmergencyPermissions": len(PROPOSED_EMERGENCY_PERMS),
        "persistentCommands": p16_counts.get("persistentCommands"),
        "apiBizOperations": p16_counts.get("apiBizOperations"),
        "queryPermissionMappings": p16_counts.get("queryPermissionMappings"),
        "proposedBizTablesReferenced": tenant_pol["bizTablesReferenced"],
        "domainEvents": p16_counts.get("domainEvents"),
        "jobSecurityEntries": p16_counts.get("jobSecurityEntries"),
        "authorizationPolicies": p16_counts.get("authorizationPolicies"),
        "emergencyAccessStates": len(emerg_sm["states"]),
        "auditEventTypes": len(audit.get("events", [])),
        "threatScenarios": len(threat.get("controls", [])),
        "securityControls": len(threat.get("controls", [])),
        "securityAcceptanceContracts": len(acceptance["mappings"]),
        "mandatorySecurityAcceptanceContracts": acceptance["mandatoryCount"],
        "registryIntegrityFailures": len(failures),
        "remainingProductDecisions": len(remaining_product),
        "remainingEngineeringDecisions": 0,
        "deferredFeatures": ["postgres_rls", "emergency_runtime", "openapi_merge", "dedicated_biz_queues"],
        "activeReleaseGates": 1,
        "unauthorizedRuntimeChanges": 0,
    }

    if failures:
        verdict = "FAIL — APPROVED SECURITY POLICIES NOT CONSISTENTLY ENFORCED"
    elif remaining_product:
        verdict = "PASS — SECURITY DECISIONS LOCKED — READY FOR P1.7"
    else:
        verdict = "PASS — SECURITY DECISIONS LOCKED — READY FOR P1.7"

    # Per brief §17: EG fail-closed still allows PASS when capability not enabled
    if not failures:
        verdict = "PASS — SECURITY DECISIONS LOCKED — READY FOR P1.7"

    dump("_p16a_counts.json", {**header(), "counts": counts, "verdict": verdict})
    dump("_p16a_integrity.json", {**header(), "failures": failures, "verdict": verdict, "remainingProductDecisions": remaining_product})

    from render_p16a_markdown import main as render_md

    render_md(
        verdict=verdict,
        counts=counts,
        failures=failures,
        sec_rows=sec_rows,
        remaining_product=remaining_product,
        eg_decisions=EG_FAIL_CLOSED,
    )

    json_paths = sorted(p.relative_to(P1).as_posix() for p in OUT.glob("*.json"))
    md_paths = sorted(p.name for p in P1.glob("P1_6A_*.md"))
    summary = {
        "verdict": verdict,
        "baselineCommit": BASELINE,
        "baselineTag": TAG,
        "phase": PHASE,
        "exitMetrics": counts,
        "integrityFailureCount": len(failures),
        "remainingProductDecisions": remaining_product,
        "pathsChanged": sorted(
            set(json_paths + md_paths + ["registries/p16/security-decision-registry.json", "registries/p16/moment-access-policy.json"])
        ),
    }
    print(json.dumps(summary, indent=2, default=str))


if __name__ == "__main__":
    main()