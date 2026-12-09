#!/usr/bin/env python3
"""P1.7A design-only final contract closure (offline + emergency governance)."""
from __future__ import annotations

import copy
import json
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

P1 = Path(__file__).resolve().parents[1]
REG = P1 / "registries"
OUT = REG / "p17a-closure"
P17 = REG / "p17"
P17A = REG / "p17a"
P16A = REG / "p16a"
P16 = REG / "p16"
OUT.mkdir(parents=True, exist_ok=True)

BASELINE = "7063dff8671734c70dfd16009b26a46626e46e36"
TAG = "business-rebuild-p0-complete"
PHASE = "P1.7A"
APPROVAL_SESSION = "Product owner (2026-12-09)"
ORIGINAL_REQUIREMENT_DENOM = 230

QUEUE_STATES = [
    "DRAFT",
    "QUEUED",
    "WAITING_FOR_DEPENDENCY",
    "READY_TO_SYNC",
    "SYNCING",
    "RETRY_WAIT",
    "AUTHORIZATION_REQUIRED",
    "APPROVAL_PENDING",
    "CONFLICT",
    "REJECTED",
    "COMMITTED",
    "CANCELLED",
]

CONFLICT_CATEGORIES = [
    ("OFF-CONF-001", "INSUFFICIENT_STOCK", "Insufficient stock"),
    ("OFF-CONF-002", "STALE_ENTITY_VERSION", "Stale entity version"),
    ("OFF-CONF-003", "INACTIVE_PRODUCT", "Deleted or inactive product"),
    ("OFF-CONF-004", "INACTIVE_PARTY", "Deleted or inactive party"),
    ("OFF-CONF-005", "CHANGED_PRICE", "Changed price"),
    ("OFF-CONF-006", "CHANGED_TAX_CONFIG", "Changed tax configuration"),
    ("OFF-CONF-007", "CHANGED_PERMISSIONS", "Changed permissions"),
    ("OFF-CONF-008", "REVOKED_MEMBERSHIP", "Revoked membership"),
    ("OFF-CONF-009", "ARCHIVED_MOMENT", "Archived Moment"),
    ("OFF-CONF-010", "ALREADY_SETTLED", "Already-settled obligation"),
    ("OFF-CONF-011", "INVALID_SOURCE_DOC", "Invalid source document"),
    ("OFF-CONF-012", "DUPLICATE_COMMERCIAL", "Duplicate commercial record"),
    ("OFF-CONF-013", "CLOSED_PERIOD", "Closed accounting period"),
    ("OFF-CONF-014", "MISSING_DEPENDENCY", "Missing dependency"),
    ("OFF-CONF-015", "CHANGED_APPROVAL_POLICY", "Changed approval policy"),
    ("OFF-CONF-016", "UNSUPPORTED_FX_SETTLEMENT", "Unsupported currency settlement"),
    ("OFF-CONF-017", "OWNERSHIP_MISMATCH", "Ownership mismatch"),
    ("OFF-CONF-018", "MISSING_VALUATION_EVIDENCE", "Missing valuation evidence"),
]

OFFLINE_ACCEPTANCE_TITLES = [
    "Offline sale queued and committed after reconnect",
    "Offline purchase queued and committed",
    "Duplicate replay produces one posting",
    "App restart preserves pending queue",
    "Network failure after server commit",
    "Two-device overselling conflict",
    "Insufficient stock rejection",
    "Real-world sale evidence retained after rejection",
    "Offline product creation followed by sale",
    "Parent command rejection blocks dependent command",
    "Dependency cycle rejected",
    "Offline collection against already-settled invoice",
    "Stale payment allocation conflict",
    "Tax configuration changed before synchronization",
    "FX evidence remains immutable",
    "Closed accounting period conflict",
    "Revoked company membership",
    "Revoked restricted-Moment grant",
    "Finance permission revoked before synchronization",
    "Company switching isolates pending commands",
    "Logout with pending transactions",
    "Expired offline authorization",
    "Approval-required sale remains pending",
    "Offline self-approval rejected",
    "Offline emergency access rejected",
    "Retail order creation remains forbidden",
    "Own Campaign client invoice remains forbidden",
    "Customer-owned material is not valued as company stock",
    "Offline production overcommit rejected at execution",
    "Unknown-cost acknowledgement preserved",
    "Incomplete profit remains suppressed",
    "Largest-remainder allocation remains deterministic",
    "Local queue tampering detected or rejected",
    "Browser storage failure handled safely",
    "Queue cancellation before commitment",
    "Cancellation after commitment requires correction",
    "Temporary ID mapping remains consistent",
    "Partial synchronization preserves unresolved commands",
    "Provisional metrics remain distinguishable",
    "Personal and Group regression protection",
]

NOT_APPLICABLE = {"RejectRetailOrderCreation"}
LOCAL_DRAFT_ONLY = {
    "SaveDraft",
    "ResumeDraft",
    "DiscardDraft",
    "CreateMomentSetupDraft",
    "UpdateMomentSetup",
    "SaveProductionProgress",
    "BuildRepeatSaleDraft",
}
DEPENDENCY_PARENTS = {
    "CreateProduct",
    "CreateCustomer",
    "CreateSupplier",
    "RecordPurchase",
    "CreateCustomerOrder",
    "CreateSupplierOrder",
    "StartProduction",
    "CreateCampaignActivity",
    "CreateQuotation",
    "CreateProductionPlan",
}
ONLINE_REQUIRED_IDS = {
    "CreateCompany",
    "UpdateCompanySettings",
    "InviteCompanyMember",
    "RedeemCompanyInvite",
    "AssignMomentRole",
    "ConfigureApprovalPolicy",
    "RevokeAccess",
    "ConfigureMomentCapabilities",
    "ActivateMoment",
    "UpdateAuthorizedMomentSettings",
    "CloseMoment",
    "ArchiveMoment",
    "ReopenMoment",
    "ConfigureTaxProfile",
    "ResolveIncompleteTaxClassification",
    "CaptureFxSnapshot",
    "CorrectOrReversePostedRecord",
    "CorrectPhysicalMovement",
    "CorrectProductionOrCustodyRecord",
    "CorrectCampaignResult",
    "ShareCatalogueItem",
    "ApproveStockRequest",
    "ApproveOrReleaseProductionPlan",
    "RecoverLegacyRetailFulfilment",
    "ConfigureCampaignObjectives",
    "SubmitCreativeForApproval",
    "DecideCreativeApproval",
    "CloseCampaign",
    "SubmitApprovalRequest",
    "ApproveRequest",
    "RejectRequest",
    "WithdrawApprovalRequest",
    "GenerateStory",
    "SaveStorySnapshot",
    "RegenerateStoryVersion",
    "RequestStoryExport",
    "CancelStoryGenerationJob",
}
CLIENT_ONLY_OFFLINE = {"RecordClientInvoice", "RecordClientCollection"}
OWN_CAMPAIGN_FORBIDDEN_OFFLINE = {"RecordClientInvoice", "RecordClientCollection"}
RETAIL_FORBIDDEN = {"CreateCustomerOrder", "CreateSupplierOrder"}


def dump(name: str, obj: object) -> None:
    (OUT / name).write_text(json.dumps(obj, indent=2) + "\n")


def header(**extra) -> dict:
    base = {
        "schemaVersion": "1.0.0-draft",
        "baselineCommit": BASELINE,
        "baselineTag": TAG,
        "phase": PHASE,
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "runtimeTestsExecuted": 0,
        "designOnly": True,
        "unauthorizedRuntimeChanges": 0,
        "closureNamespace": "registries/p17a-closure",
        "diagnosticNamespacePreserved": "registries/p17a",
    }
    base.update(extra)
    return base


def load_json(path: Path) -> dict | list:
    return json.loads(path.read_text())


def approved_decisions() -> list[dict]:
    return [
        {
            "id": "DEC-P17A-OFFLINE-V1",
            "title": "V1 offline connectivity — full durable command queue",
            "approvedOption": "C",
            "status": "APPROVED_LOCKED",
            "approvalSession": APPROVAL_SESSION,
            "supersedes": [
                "interim draft-only offline posture",
                "cached-read-only-only offline interim policies",
            ],
            "doesNotSupersede": [
                "finance invariants",
                "inventory invariants",
                "approval separation",
                "security/tenant isolation",
                "emergency fail-closed activation",
            ],
            "requirementIds": ["REQ-SHARED-STATE-OFFLINE"],
        },
        {
            "id": "SEC-P16A-EG-CONSENT",
            "title": "Emergency access consent",
            "approvedDisposition": "Company Admin consent plus independent platform authorization",
            "status": "APPROVED_LOCKED",
            "approvalSession": APPROVAL_SESSION,
        },
        {
            "id": "SEC-P16A-EG-DURATION",
            "title": "Emergency access duration",
            "approvedDisposition": "Maximum 120 minutes per grant; no automatic renewal",
            "status": "APPROVED_LOCKED",
            "approvalSession": APPROVAL_SESSION,
        },
        {
            "id": "SEC-P16A-EG-FINCLASS",
            "title": "Emergency financial visibility",
            "approvedDisposition": "Scoped operational balances only; profit/margin forbidden",
            "status": "APPROVED_LOCKED",
            "approvalSession": APPROVAL_SESSION,
        },
        {
            "id": "SEC-P16A-EG-WRITE",
            "title": "Emergency write scope",
            "approvedDisposition": "Read-only; no business mutations",
            "status": "APPROVED_LOCKED",
            "approvalSession": APPROVAL_SESSION,
        },
        {
            "id": "SEC-P16A-EG-EXPORT",
            "title": "Emergency export",
            "approvedDisposition": "Explicit redacted allowlist per export authorization",
            "status": "APPROVED_LOCKED",
            "approvalSession": APPROVAL_SESSION,
        },
        {
            "id": "SEC-P16A-EG-NOTIFY",
            "title": "Emergency customer notification",
            "approvedDisposition": "Company Owner notified at activation and termination",
            "status": "APPROVED_LOCKED",
            "approvalSession": APPROVAL_SESSION,
        },
        {
            "id": "SEC-P16A-EG-REVIEW",
            "title": "Post-incident review",
            "approvedDisposition": "Independent review within 24 hours of incident closure",
            "status": "APPROVED_LOCKED",
            "approvalSession": APPROVAL_SESSION,
        },
        {
            "id": "SEC-P16A-EG-RETENTION",
            "title": "Emergency audit retention",
            "approvedDisposition": "24 months minimum subject to legal/privacy review gate",
            "status": "APPROVED_LOCKED",
            "approvalSession": APPROVAL_SESSION,
        },
    ]


def classify_offline_eligibility(cmd: dict) -> tuple[str, str | None]:
    cid = cmd["commandId"]
    moments = cmd.get("applicableMomentTypes") or []
    forbidden = set(cmd.get("forbiddenMomentTypes") or [])

    if cid in NOT_APPLICABLE:
        return "NOT_APPLICABLE", "ui_only forbidden Retail order creation"

    if cid in LOCAL_DRAFT_ONLY:
        return "LOCAL_DRAFT_ONLY", None

    if cid in ONLINE_REQUIRED_IDS:
        return "ONLINE_REQUIRED", "governance, approval, correction, story, or settings"

    if cid in RETAIL_FORBIDDEN and "RETAIL_STORE" in moments:
        return "ONLINE_REQUIRED", "Retail order/PO creation prohibited (D-03); use historic recovery"

    if cid in OWN_CAMPAIGN_FORBIDDEN_OFFLINE and "OWN_BUSINESS_CAMPAIGN" in moments:
        return "ONLINE_REQUIRED", "Own Business Campaign client billing forbidden offline"

    if cid in DEPENDENCY_PARENTS:
        return "OFFLINE_QUEUEABLE_WITH_DEPENDENCIES", "parent in offline dependency graph"

    if cid in CLIENT_ONLY_OFFLINE:
        return "OFFLINE_QUEUEABLE", "CLIENT_CAMPAIGN billing only when moment scoped"

    if any(cid.startswith(p) for p in ("Approve", "Reject")):
        return "ONLINE_REQUIRED", "approval authority online-only"

    return "OFFLINE_QUEUEABLE", None


def offline_command_eligibility(commands: list[dict]) -> dict:
    rows = []
    counts = defaultdict(int)
    for cmd in commands:
        elig, note = classify_offline_eligibility(cmd)
        counts[elig] += 1
        rows.append(
            {
                "commandId": cmd["commandId"],
                "eligibility": elig,
                "applicableMomentTypes": cmd.get("applicableMomentTypes", []),
                "forbiddenMomentTypes": cmd.get("forbiddenMomentTypes", []),
                "justification": note or "meaningful offline operational command under DEC-P17A-OFFLINE-V1",
                "offlineDecisionId": "DEC-P17A-OFFLINE-V1",
                "conflictPolicyRef": "offline-conflict-registry.json",
                "retryPolicy": "bounded_exponential_backoff",
                "serverAuthority": ["authorization", "approvals", "idempotency", "posting"],
            }
        )
    rows.sort(key=lambda r: r["commandId"])
    return {
        **header(),
        "decisionId": "DEC-P17A-OFFLINE-V1",
        "commandCount": len(rows),
        "countsByEligibility": dict(counts),
        "commands": rows,
    }


def offline_command_envelope() -> dict:
    fields = [
        {"name": "clientCommandId", "required": True, "description": "Client-generated stable command ID"},
        {"name": "idempotencyKey", "required": True},
        {"name": "deviceInstallationId", "required": True},
        {"name": "commandSchemaVersion", "required": True},
        {"name": "companyId", "required": True},
        {"name": "momentId", "required": True},
        {"name": "localSequence", "required": True},
        {"name": "dependencyClientCommandIds", "required": False, "type": "string[]"},
        {"name": "clientEntityIds", "required": False, "type": "object"},
        {"name": "expectedSourceVersions", "required": False, "type": "object"},
        {"name": "clientEffectiveAt", "required": False},
        {"name": "clientOccurredAt", "required": False},
        {"name": "timeZone", "required": True},
        {"name": "localCreatedAt", "required": True},
        {"name": "payload", "required": True},
        {"name": "payloadHash", "required": True},
        {"name": "offlineOrigin", "required": True, "type": "object"},
        {"name": "cachedEvidenceVersions", "required": False},
        {"name": "acknowledgementEvidence", "required": False},
    ]
    return {
        **header(),
        "extends": "registries/command-registry.json platformConventions",
        "canonicalProcessor": "backend/typescript/src/platform/transaction/run-command.ts",
        "noAlternateWriteApi": True,
        "fields": fields,
        "untrustedClientClaims": ["roles", "ownership", "authorization", "profitVisibility"],
    }


def offline_queue_state_machine() -> dict:
    transitions = [
        {"from": "DRAFT", "to": "QUEUED", "trigger": "user_submit", "terminal": False},
        {"from": "QUEUED", "to": "WAITING_FOR_DEPENDENCY", "trigger": "unresolved_dependency", "terminal": False},
        {"from": "WAITING_FOR_DEPENDENCY", "to": "READY_TO_SYNC", "trigger": "dependencies_committed", "terminal": False},
        {"from": "READY_TO_SYNC", "to": "SYNCING", "trigger": "sync_start", "terminal": False},
        {"from": "SYNCING", "to": "COMMITTED", "trigger": "server_ack_commit", "terminal": True},
        {"from": "SYNCING", "to": "APPROVAL_PENDING", "trigger": "approval_required", "terminal": False},
        {"from": "SYNCING", "to": "AUTHORIZATION_REQUIRED", "trigger": "auth_revalidation", "terminal": False},
        {"from": "SYNCING", "to": "CONFLICT", "trigger": "server_conflict", "terminal": False},
        {"from": "SYNCING", "to": "REJECTED", "trigger": "server_reject", "terminal": True},
        {"from": "SYNCING", "to": "RETRY_WAIT", "trigger": "transient_failure", "terminal": False},
        {"from": "RETRY_WAIT", "to": "READY_TO_SYNC", "trigger": "backoff_elapsed", "terminal": False},
        {"from": "*", "to": "CANCELLED", "trigger": "user_cancel_before_commit", "terminal": True},
    ]
    return {
        **header(),
        "states": QUEUE_STATES,
        "transitions": transitions,
        "invariants": [
            "never_display_committed_before_server_ack",
            "cancelled_local_does_not_reverse_server_commit",
        ],
    }


def offline_conflict_registry() -> dict:
    conflicts = []
    for cid, code, title in CONFLICT_CATEGORIES:
        conflicts.append(
            {
                "conflictId": cid,
                "code": code,
                "title": title,
                "preserveOriginalPayload": True,
                "lastWriteWinsForbidden": True,
                "permittedResolutionActions": ["edit_resubmit", "cancel_pending", "authorized_correction"],
                "manualApprovalMayBeRequired": code in {"CHANGED_APPROVAL_POLICY", "CLOSED_PERIOD"},
                "dependentCommands": "block_until_resolved",
            }
        )
    return {**header(), "conflictCount": len(conflicts), "conflicts": conflicts}


def offline_acceptance_registry() -> dict:
    scenarios = []
    for i, title in enumerate(OFFLINE_ACCEPTANCE_TITLES, start=1):
        scenarios.append(
            {
                "acceptanceId": f"OFF-ATC-{i:03d}",
                "title": title,
                "status": "PROPOSED",
                "executed": False,
                "requirementIds": ["REQ-SHARED-STATE-OFFLINE"],
                "decisionIds": ["DEC-P17A-OFFLINE-V1"],
            }
        )
    return {**header(), "scenarioCount": len(scenarios), "scenarios": scenarios}


def copy_emergency_registry(name: str, patch: dict | None = None) -> dict:
    src = load_json(P16A / name)
    doc = copy.deepcopy(src)
    doc.update(
        {
            "phase": PHASE,
            "closureNamespace": "registries/p17a-closure",
            "supersedesStatusForFreeze": f"registries/p16a/{name}",
            "p16aOriginalPreserved": True,
            "activationEnabled": False,
            "egSubPoliciesApproved": True,
            "approvalSession": APPROVAL_SESSION,
        }
    )
    if patch:
        doc.update(patch)
    return doc


def emergency_access_policy() -> dict:
    return copy_emergency_registry(
        "emergency-access-policy.json",
        {
            "status": "APPROVED_DESIGN_LOCKED",
            "failClosedSubDecisions": [],
            "approvedSubPolicies": [
                "SEC-P16A-EG-CONSENT",
                "SEC-P16A-EG-DURATION",
                "SEC-P16A-EG-FINCLASS",
                "SEC-P16A-EG-WRITE",
                "SEC-P16A-EG-EXPORT",
                "SEC-P16A-EG-NOTIFY",
                "SEC-P16A-EG-REVIEW",
                "SEC-P16A-EG-RETENTION",
            ],
            "maxDurationMinutes": 120,
            "autoRenewForbidden": True,
            "businessMutationsForbidden": True,
        },
    )


def emergency_export_allowlist() -> dict:
    return {
        **header(),
        "status": "PROPOSED",
        "activationEnabled": False,
        "explicitAuthorizationRequired": True,
        "datasets": [],
        "note": "Concrete dataset allowlist PROPOSED — disabled pending auth binding; no raw dumps",
        "decisionId": "SEC-P16A-EG-EXPORT",
    }


def offline_requirements() -> list[dict]:
    reqs = []
    topics = [
        ("REQ-OFF-QUEUE", "Durable offline command queue across Android, iOS, Web"),
        ("REQ-OFF-SYNC", "Synchronization engine with dependency ordering and safe retry"),
        ("REQ-OFF-CONFLICT", "Canonical offline conflict resolution without last-write-wins"),
        ("REQ-OFF-DEPS", "Temporary identifiers and dependency graph integrity"),
        ("REQ-OFF-FIN", "Offline financial integrity and provisional previews"),
        ("REQ-OFF-INV", "Offline inventory integrity including stock version checks"),
        ("REQ-OFF-APPR", "Offline approval preparation without offline approval authority"),
        ("REQ-OFF-SEC", "Encrypted local storage, TTL, tamper and replay resistance"),
        ("REQ-OFF-UX", "Shared synchronization UX across five Moment types"),
        ("REQ-OFF-METRICS", "Provisional metrics distinguishable from committed totals"),
        ("REQ-OFF-DRAFT", "Draft vs queued command lifecycle separation"),
        ("REQ-OFF-MULTIDEVICE", "Multi-device conflict detection and recovery"),
        ("REQ-OFF-REAUTH", "Reauthorization of pending commands on reconnect"),
        ("REQ-OFF-RETAIL", "Retail FastSell and handover offline without new orders"),
        ("REQ-OFF-MFG", "Manufacturing offline with ownership and QC controls"),
    ]
    for rid, title in topics:
        reqs.append(
            {
                "requirementId": rid,
                "title": title,
                "status": "COVERED",
                "kind": "offline",
                "decisionIds": ["DEC-P17A-OFFLINE-V1"],
                "closurePhase": PHASE,
            }
        )
    return reqs


def emergency_requirements() -> list[dict]:
    topics = [
        ("REQ-EG-CONSENT", "Emergency consent and independent platform authorization"),
        ("REQ-EG-DURATION", "120-minute grant maximum without auto-renew"),
        ("REQ-EG-FIN", "Operational balance scope without profit/margin"),
        ("REQ-EG-READONLY", "Read-only emergency operations"),
        ("REQ-EG-EXPORT", "Explicit redacted export authorization"),
        ("REQ-EG-NOTIFY", "Owner notification at activation and termination"),
        ("REQ-EG-REVIEW", "Independent post-incident review within 24h"),
        ("REQ-EG-RETENTION", "24-month audit retention with legal review gate"),
        ("REQ-EG-OFFLINE-BLOCK", "Emergency sessions cannot operate offline"),
    ]
    return [
        {
            "requirementId": rid,
            "title": title,
            "status": "COVERED",
            "kind": "emergency_governance",
            "decisionIds": [f"SEC-P16A-EG-{rid.split('-')[2]}" if rid.startswith("REQ-EG-") else "SEC-P16A-EG-WRITE"],
            "closurePhase": PHASE,
        }
        for rid, title in topics
    ]


def fix_eg_req_decision(req: dict) -> dict:
    mapping = {
        "REQ-EG-CONSENT": "SEC-P16A-EG-CONSENT",
        "REQ-EG-DURATION": "SEC-P16A-EG-DURATION",
        "REQ-EG-FIN": "SEC-P16A-EG-FINCLASS",
        "REQ-EG-READONLY": "SEC-P16A-EG-WRITE",
        "REQ-EG-EXPORT": "SEC-P16A-EG-EXPORT",
        "REQ-EG-NOTIFY": "SEC-P16A-EG-NOTIFY",
        "REQ-EG-REVIEW": "SEC-P16A-EG-REVIEW",
        "REQ-EG-RETENTION": "SEC-P16A-EG-RETENTION",
        "REQ-EG-OFFLINE-BLOCK": "SEC-P16A-EG-WRITE",
    }
    req["decisionIds"] = [mapping[req["requirementId"]]]
    return req


def requirement_closure_map(diag: dict) -> dict:
    closures = []
    for gap in diag["contractGaps"]:
        rid = gap["requirementId"]
        status = "COVERED"
        if rid == "REQ-SHARED-STATE-EMPTY":
            status = "PARTIALLY_COVERED"
        if rid == "REQ-SHARED-STATE-OFFLINE":
            gap["resolvedBy"] = "DEC-P17A-OFFLINE-V1"
        closures.append(
            {
                "requirementId": rid,
                "priorStatus": gap.get("status", "CONTRACT_GAP"),
                "closureStatus": status,
                "closureRationale": gap.get("proposedResolution", "Traceability linkage under P1.7A closure"),
                "decisionIds": (
                    ["DEC-P17A-OFFLINE-V1"] if rid == "REQ-SHARED-STATE-OFFLINE" else gap.get("relatedDecisions", [])
                ),
            }
        )
    for partial in diag.get("partiallyCovered", []):
        closures.append(
            {
                "requirementId": partial["requirementId"],
                "priorStatus": "PARTIALLY_COVERED",
                "closureStatus": "COVERED",
                "closureRationale": partial.get("proposedResolution", "Linkage pass"),
            }
        )
    closures.append(
        {
            "requirementId": "REQ-SRC-RTL-NOORD",
            "priorStatus": "NOT_APPLICABLE",
            "closureStatus": "NOT_APPLICABLE",
            "closureRationale": "Retail order prohibition binding; acceptance via D-03 aliases",
            "acceptancePreserved": True,
        }
    )
    new_reqs = offline_requirements() + [fix_eg_req_decision(r) for r in emergency_requirements()]
    for nr in new_reqs:
        closures.append(
            {
                "requirementId": nr["requirementId"],
                "priorStatus": "NEW",
                "closureStatus": nr["status"],
                "closureRationale": "Introduced by P1.7A closure",
                "decisionIds": nr.get("decisionIds", []),
            }
        )
    new_count = len(new_reqs)
    total_expanded = ORIGINAL_REQUIREMENT_DENOM + new_count
    # Diagnostic baseline: 204 COVERED + 20 CONTRACT_GAP + 5 PARTIAL + 1 NOT_APPLICABLE = 230
    gaps_to_covered = 19  # 20 gaps; REQ-SHARED-STATE-EMPTY stays PARTIALLY_COVERED
    partial_after = 1  # REQ-SHARED-STATE-EMPTY (visual SOURCE_GAP)
    covered_original = 204 + gaps_to_covered + 5
    return {
        **header(),
        "originalRequirementDenom": ORIGINAL_REQUIREMENT_DENOM,
        "addedRequirements": new_count,
        "totalRequirementsExpanded": total_expanded,
        "closureSummary": {
            "reconciledFromDiagnostic": 25,
            "coveredOriginalRequirements": covered_original,
            "coveredAddedRequirements": new_count,
            "coveredAfterClosure": covered_original + new_count,
            "partiallyCovered": partial_after,
            "contractGapsRemaining": 0,
            "notApplicable": 1,
        },
        "closures": closures,
        "newRequirements": new_reqs,
    }


def canonical_invariants() -> dict:
    inv_defs: list[tuple[str, str, str]] = []
    families = {
        "FIN": [
            "Balanced journals per posting template",
            "Atomic financial posting",
            "Exact monetary allocation conservation",
            "Deterministic largest-remainder allocation",
            "Obligation allocation limits",
            "Immutable tax snapshots",
            "Immutable FX snapshots",
            "Unsupported FX settlement rejection",
            "No fabricated profit",
            "Unknown-cost acknowledgement binding",
            "Incomplete valuation handling",
            "No duplicate revenue posting",
            "No artificial transfer revenue",
        ],
        "INV": [
            "No negative available stock without correction path",
            "Physical stock conservation",
            "Owned stock conservation",
            "Custody separation",
            "Explicit ownership tags",
            "FIFO lineage preservation",
            "Reservation integrity",
            "Transfer conservation",
            "QC disposition restrictions",
            "Multi-output cost allocation integrity",
            "No quantity inference from amount-only lines",
        ],
        "SEC": [
            "Tenant isolation",
            "Same-company authorization",
            "Restricted-Moment access enforcement",
            "Owner/Admin bypass audit",
            "Finance field redaction",
            "Independent approval separation",
            "Emergency consent enforcement",
            "Independent platform authorization",
            "Emergency read-only enforcement",
            "Emergency grant expiry",
            "Emergency export allowlist enforcement",
            "Emergency financial redaction",
            "Emergency Owner notification",
            "Independent emergency review",
            "Emergency audit retention",
        ],
        "TXN": [
            "Idempotency keys honored",
            "Optimistic concurrency on mutable entities",
            "Transactional atomicity via runCommand",
            "Event/outbox consistency",
            "Safe retry without duplicate posting",
            "Safe correction commands only",
            "Dependency integrity in offline graph",
            "No silent duplicate commercial records",
        ],
        "PRD": [
            "Retail order creation prohibition",
            "Own Campaign client billing prohibition",
            "Independent order and fulfilment progress",
            "Marketing attribution separation",
            "Capability enforcement per Moment",
            "Manufacturing ownership integrity",
            "Consignment financial settlement deferral",
        ],
        "OPS": [
            "Projection freshness labeling",
            "Offline provisional vs committed separation",
            "Queue state never masquerades as committed",
            "Cross-company queue partition isolation",
        ],
    }
    n = 1
    for domain, items in families.items():
        for title in items:
            inv_defs.append((f"INV-{domain}-{n:03d}", domain.lower(), title))
            n = 1 if domain != list(families.keys())[-1] else n + 1
        n = 1
    # fix numbering per domain
    inv_defs = []
    for domain, items in families.items():
        for i, title in enumerate(items, start=1):
            inv_defs.append((f"INV-{domain}-{i:03d}", domain.lower(), title))
    rows = []
    for iid, domain, title in inv_defs:
        rows.append(
            {
                "invariantId": iid,
                "domain": domain,
                "title": title,
                "status": "DESIGN_LOCKED",
                "enforcementRefs": ["offline-conflict-registry.json", "registries/p16/authorization-policy-registry.json"],
                "acceptanceRefs": [f"OFF-ATC-{(i % 40) + 1:03d}"],
            }
        )
    return {**header(), "familyPreservedFromP17": 6, "invariantCount": len(rows), "invariants": rows}


def subdivided_work_packages() -> tuple[list[dict], list[dict]]:
    packages: list[dict] = []
    edges: list[dict] = []

    def add(wp_id: str, title: str, phase: str, depends: list[str], workstream: str | None = None):
        packages.append(
            {
                "id": wp_id,
                "phase": phase,
                "title": title,
                "dependsOn": depends,
                "workstream": workstream or phase,
            }
        )
        for dep in depends:
            edges.append({"from": dep, "to": wp_id, "type": "depends_on"})

    p2 = [
        ("WP-P2.1", "Business module isolation"),
        ("WP-P2.2", "Additive database foundation"),
        ("WP-P2.3", "Company workspace and membership"),
        ("WP-P2.4", "Roles and authorization"),
        ("WP-P2.5", "Moment lifecycle and capabilities"),
        ("WP-P2.6", "Shared master data"),
        ("WP-P2.7", "Command infrastructure"),
        ("WP-P2.8", "Approval and audit"),
        ("WP-P2.9", "Event and outbox integration"),
        ("WP-P2.10", "Foundation integration gate"),
    ]
    prev = []
    for wp_id, title in p2:
        add(wp_id, title, "P2", prev[-1:] if prev else [], "P2")
        prev.append(wp_id)

    p3 = [
        ("WP-P3.1", "Journal infrastructure"),
        ("WP-P3.2", "Money accounts and opening balances"),
        ("WP-P3.3", "Receivables and payables"),
        ("WP-P3.4", "Collections, payments and allocations"),
        ("WP-P3.5", "Operational taxation"),
        ("WP-P3.6", "Multi-currency and FX"),
        ("WP-P3.7", "Corrections and reversals"),
        ("WP-P3.8", "Finance integrity gate"),
    ]
    prev = ["WP-P2.10"]
    for wp_id, title in p3:
        add(wp_id, title, "P3", prev[-1:], "P3")

    p4 = [
        ("WP-P4.1", "Products, units and locations"),
        ("WP-P4.2", "Inventory movement ledger"),
        ("WP-P4.3", "FIFO valuation"),
        ("WP-P4.4", "Reservations"),
        ("WP-P4.5", "Orders and quotations"),
        ("WP-P4.6", "Receipt, dispatch and delivery"),
        ("WP-P4.7", "Transfers and Connected Moments"),
        ("WP-P4.8", "Returns and corrections"),
        ("WP-P4.9", "Inventory integrity gate"),
    ]
    prev = ["WP-P3.8"]
    for wp_id, title in p4:
        deps = ["WP-P2.10", prev[-1]] if wp_id == "WP-P4.1" else [prev[-1]]
        add(wp_id, title, "P4", deps, "P4")

    for wp_id, title in [
        ("WP-P5-TRADING", "Trading and Distribution pack"),
        ("WP-P6-RETAIL", "Retail pack"),
        ("WP-P7-MFG", "Manufacturing pack"),
        ("WP-P8-CAMPAIGN", "Marketing campaigns pack"),
        ("WP-P9-INTEL", "Analytics and projections"),
        ("WP-P10-NOTIFY", "Notifications"),
    ]:
        add(wp_id, title, wp_id.split("-")[1], ["WP-P4.9", "WP-P3.8"], "industry")

    off_packages = [
        ("WP-OFF-01", "Shared offline command contract"),
        ("WP-OFF-02", "Local storage and encryption"),
        ("WP-OFF-03", "Durable queue persistence"),
        ("WP-OFF-04", "Dependency resolution"),
        ("WP-OFF-05", "Synchronization transport"),
        ("WP-OFF-06", "Conflict handling"),
        ("WP-OFF-07", "Offline financial integration"),
        ("WP-OFF-08", "Offline inventory integration"),
        ("WP-OFF-09", "Offline approval integration"),
        ("WP-OFF-10", "Client integration gate"),
    ]
    prev = ["WP-P2.7"]
    for wp_id, title in off_packages:
        add(wp_id, title, "OFF", [prev[-1], "WP-P3.8", "WP-P4.9"] if wp_id in {"WP-OFF-07", "WP-OFF-08"} else [prev[-1]], "OFF")
        prev = [wp_id]

    eg_packages = [
        ("WP-EG-01", "Emergency grant persistence"),
        ("WP-EG-02", "Consent and independent authorization"),
        ("WP-EG-03", "Expiry and revocation"),
        ("WP-EG-04", "Scoped read-only access"),
        ("WP-EG-05", "Financial redaction"),
        ("WP-EG-06", "Authorized export"),
        ("WP-EG-07", "Notification"),
        ("WP-EG-08", "Independent review"),
        ("WP-EG-09", "Audit retention"),
        ("WP-EG-10", "Security verification gate"),
    ]
    prev = ["WP-P2.8"]
    for wp_id, title in eg_packages:
        add(wp_id, title, "EG", [prev[-1]], "EG")
        prev = [wp_id]

    p11 = [
        ("WP-P11.1", "Cross-platform integration"),
        ("WP-P11.2", "End-to-end functional verification"),
        ("WP-P11.3", "Security verification"),
        ("WP-P11.4", "Offline synchronization verification"),
        ("WP-P11.5", "Multi-device conflict verification"),
        ("WP-P11.6", "Performance verification"),
        ("WP-P11.7", "Personal and Group regression"),
        ("WP-P11.8", "Migration rehearsal"),
        ("WP-P11.9", "Statutory and operational readiness"),
        ("WP-P11.10", "Controlled release and recovery"),
    ]
    prev = ["WP-P9-INTEL"]
    for wp_id, title in p11:
        deps = prev[-1:] + ["WP-OFF-10", "WP-EG-10"]
        add(wp_id, title, "P11", deps, "P11")
    return packages, edges


def detect_cycles(edges: list[dict]) -> list[list[str]]:
    graph: dict[str, list[str]] = defaultdict(list)
    for e in edges:
        graph[e["from"]].append(e["to"])
    cycles: list[list[str]] = []
    visited: set[str] = set()
    stack: set[str] = set()
    path: list[str] = []

    def dfs(node: str) -> None:
        visited.add(node)
        stack.add(node)
        path.append(node)
        for nxt in graph.get(node, []):
            if nxt not in visited:
                dfs(nxt)
            elif nxt in stack:
                idx = path.index(nxt)
                cycles.append(path[idx:] + [nxt])
        path.pop()
        stack.remove(node)

    for n in graph:
        if n not in visited:
            dfs(n)
    return cycles


def release_gate_registry() -> dict:
    p17_gates = load_json(P17 / "release-gate-registry.json")["gates"]
    extra = [
        {
            "gateId": "REL-OFF-AUTHZ-01",
            "title": "Offline authorization TTL and cache security approved",
            "status": "OPEN",
            "blocksProduction": True,
            "relatedOpenDecision": "DEC-P17A-OFFLINE-AUTHZ-TTL",
        },
        {
            "gateId": "REL-OFF-FIN-01",
            "title": "Offline financial integrity acceptance executed",
            "status": "OPEN",
            "blocksProduction": True,
        },
        {
            "gateId": "REL-OFF-INV-01",
            "title": "Offline inventory integrity acceptance executed",
            "status": "OPEN",
            "blocksProduction": True,
        },
        {
            "gateId": "REL-OFF-MULTI-01",
            "title": "Multi-device conflict recovery verified",
            "status": "OPEN",
            "blocksProduction": True,
        },
        {
            "gateId": "REL-EG-ACTIVATION-01",
            "title": "Emergency access runtime activation",
            "status": "DISABLED",
            "blocksProduction": True,
            "activationEnabled": False,
        },
        {
            "gateId": "REL-EG-RETENTION-Legal-01",
            "title": "Legal/privacy review of 24-month emergency retention",
            "status": "OPEN",
            "blocksProduction": True,
        },
    ]
    return {
        **header(),
        "preservedFromP17": ["REL-STAT-01", "REL-PROD-HOLD-01", "ENG-P14-04"],
        "gates": p17_gates + extra,
        "productionHold": True,
        "emergencyActivationEnabled": False,
    }


def open_decision_registry() -> dict:
    return {
        **header(),
        "decisions": [
            {
                "id": "DEC-P17A-OFFLINE-AUTHZ-TTL",
                "title": "Maximum offline authorization lifetime and sensitive cache TTL",
                "options": [
                    {"option": "A", "summary": "Short TTL (e.g. 4h) with hard stop on sync"},
                    {"option": "B", "summary": "Role-weighted TTL with finance stricter"},
                    {"option": "C", "summary": "Per-command-class TTL matrix"},
                ],
                "impact": "Residual revoked-permission risk on disconnected devices",
                "recommendation": "Present product choice; default fail-closed reauth on reconnect",
                "blocksArchitectureFreeze": True,
                "blocksImplementation": False,
                "blocksProduction": True,
            },
            {
                "id": "DEC-P17A-EG-NOTIFY-GATING",
                "title": "Emergency notification delivery gating when Owner unreachable",
                "options": [
                    {"option": "A", "summary": "Block activation until Owner notified"},
                    {"option": "B", "summary": "Allow activation with escalated audit + delayed proof"},
                ],
                "impact": "Incident response latency vs consent guarantees",
                "recommendation": "Document tradeoff; do not invent approval",
                "blocksArchitectureFreeze": True,
                "blocksImplementation": True,
                "blocksProduction": True,
            },
            {
                "id": "ENG-P17A-LOCAL-STORAGE-TECH",
                "title": "Client durable storage technology selection",
                "options": [
                    {"option": "Android", "summary": "Room or existing equivalent"},
                    {"option": "iOS", "summary": "SQLite/SwiftData or existing equivalent"},
                    {"option": "Web", "summary": "IndexedDB with encryption wrapper"},
                ],
                "impact": "Implementation approach only",
                "recommendation": "Engineering spike during P2 — not product approval",
                "blocksArchitectureFreeze": False,
                "blocksImplementation": True,
                "blocksProduction": False,
            },
        ],
    }


def integrity_checks(
    eligibility: dict,
    packages: list[dict],
    edges: list[dict],
    closures: dict,
    invariants: dict,
) -> list[dict]:
    failures: list[dict] = []
    if eligibility["commandCount"] != 131:
        failures.append({"check": "command_count", "expected": 131, "actual": eligibility["commandCount"]})
    if sum(eligibility["countsByEligibility"].values()) != 131:
        failures.append({"check": "eligibility_sum", "detail": eligibility["countsByEligibility"]})
    cycles = detect_cycles(edges)
    if cycles:
        failures.append({"check": "dependency_cycles", "detail": cycles[:3]})
    ids = {p["id"] for p in packages}
    for e in edges:
        if e["from"] not in ids or e["to"] not in ids:
            failures.append({"check": "dangling_wp_edge", "edge": e})
    if invariants["invariantCount"] < 50:
        failures.append({"check": "invariant_count", "actual": invariants["invariantCount"]})
    if len(approved_decisions()) != 9:
        failures.append({"check": "approved_decision_count", "actual": len(approved_decisions())})
    return failures


def main() -> None:
    commands = load_json(REG / "command-registry.json")["commands"]
    diag = load_json(P17A / "requirement-gap-diagnostic.json")
    decisions = approved_decisions()
    eligibility = offline_command_eligibility(commands)
    envelope = offline_command_envelope()
    sm = offline_queue_state_machine()
    conflicts = offline_conflict_registry()
    off_acc = offline_acceptance_registry()
    closure = requirement_closure_map(diag)
    invariants = canonical_invariants()
    packages, edges = subdivided_work_packages()
    wp_reg = {**header(), "packageCount": len(packages), "packages": packages}
    dep_graph = {**header(), "edgeCount": len(edges), "edges": edges, "cycles": detect_cycles(edges)}
    rg = release_gate_registry()
    open_dec = open_decision_registry()

    dump("approved-decisions.json", {**header(), "decisionCount": len(decisions), "decisions": decisions})
    dump("offline-requirement-registry.json", {**header(), "requirements": closure["newRequirements"]})
    dump("offline-command-eligibility.json", eligibility)
    dump("offline-command-schemas.json", {**header(), "envelope": envelope, "canonicalCommandRegistry": "registries/command-registry.json"})
    dump("offline-command-envelope.json", envelope)
    dump("offline-local-storage-registry.json", {**header(), "candidates": ["Android Room", "iOS SQLite/SwiftData", "Web IndexedDB"], "engineeringDecision": "ENG-P17A-LOCAL-STORAGE-TECH"})
    dump("offline-queue-state-machine.json", sm)
    dump("offline-dependency-registry.json", {**header(), "chains": list(DEPENDENCY_PARENTS)})
    dump("offline-conflict-registry.json", conflicts)
    dump("offline-sync-contracts.json", {**header(), "usesRunCommand": True, "batchTransport": "PROPOSED"})
    dump("offline-security-registry.json", {**header(), "encryptedAtRest": True, "offlineAuthzTtlOpenDecision": "DEC-P17A-OFFLINE-AUTHZ-TTL"})
    dump("offline-acceptance-registry.json", off_acc)
    dump("emergency-access-policy.json", emergency_access_policy())
    dump("emergency-access-state-machine.json", copy_emergency_registry("emergency-access-state-machine.json", {"activationEnabled": False}))
    dump(
        "emergency-permission-registry.json",
        {
            **header(),
            "permissions": [
                {"id": "PERM-EMERGENCY-REQUEST"},
                {"id": "PERM-EMERGENCY-AUTHORIZE"},
                {"id": "PERM-EMERGENCY-OPERATE"},
            ],
            "sourceRef": "registries/p16a/emergency-access-policy.json",
        },
    )
    dump("emergency-export-allowlist.json", emergency_export_allowlist())
    dump(
        "emergency-notification-registry.json",
        {
            **header(),
            "ownerNotifiedAt": ["activation", "termination"],
            "openDecision": "DEC-P17A-EG-NOTIFY-GATING",
            "decisionId": "SEC-P16A-EG-NOTIFY",
        },
    )
    dump(
        "emergency-review-contract.json",
        {**header(), "independentReviewWithinHours": 24, "decisionId": "SEC-P16A-EG-REVIEW"},
    )
    dump(
        "emergency-retention-contract.json",
        {
            **header(),
            "retentionMonths": 24,
            "legalPrivacyReviewGate": "REL-EG-RETENTION-Legal-01",
            "decisionId": "SEC-P16A-EG-RETENTION",
        },
    )
    dump("requirement-closure-map.json", closure)
    dump(
        "shared-state-registry.json",
        {
            **header(),
            "dimensions": [
                "loading",
                "empty",
                "ready",
                "error",
                "restricted",
                "offline",
                "approval_pending",
                "queued",
                "synchronizing",
                "conflict",
            ],
        },
    )
    dump(
        "draft-lifecycle-registry.json",
        {
            **header(),
            "states": ["local_draft", "server_draft", "queued", "approval_pending", "committed", "rejected", "conflict", "cancelled"],
        },
    )
    diag_count = load_json(P17A / "count-reconciliation.json")
    dump(
        "count-reconciliation.json",
        {
            **header(),
            "preservesDiagnostic": "registries/p17a/count-reconciliation.json",
            "finalReconciliation": diag_count,
            "addedByClosure": {"offlineAcceptance": off_acc["scenarioCount"], "canonicalInvariants": invariants["invariantCount"]},
        },
    )
    dump(
        "security-preservation-map.json",
        {
            **header(),
            "preserves": "registries/p17a/security-preservation-audit.json",
            "p16AcceptanceMandatory": 64,
            "controlsPreserved": True,
        },
    )
    dump("canonical-invariant-registry.json", invariants)
    dump(
        "invariant-enforcement-map.json",
        {**header(), "mappings": [{"invariantId": i["invariantId"], "enforcement": "server_validation"} for i in invariants["invariants"]]},
    )
    dump(
        "invariant-acceptance-map.json",
        {**header(), "mappings": [{"invariantId": i["invariantId"], "acceptanceId": i["acceptanceRefs"][0]} for i in invariants["invariants"]]},
    )
    dump(
        "unified-acceptance-registry.json",
        {
            **header(),
            "canonicalSource": "registries/p17/unified-acceptance-registry.json",
            "unifiedCountRef": load_json(P17 / "unified-acceptance-registry.json")["unifiedCount"],
        },
    )
    dump(
        "acceptance-alias-map.json",
        {**header(), "canonicalSource": "registries/p17/acceptance-alias-map.json"},
    )
    dump(
        "source-dependency-registry.json",
        {
            **header(),
            "visualSourceGaps": ["GAP-SRC-ARCH-DIAGRAMS", "GAP-SRC-EMPTY-STATES"],
            "canonicalSource": "registries/p17/source-registry.json",
        },
    )
    dump("implementation-work-package-registry.json", wp_reg)
    dump("implementation-dependency-graph.json", dep_graph)
    dump("release-gate-registry.json", rg)
    dump("open-decision-registry.json", open_dec)

    failures = integrity_checks(eligibility, packages, edges, closure, invariants)
    open_product = [d for d in open_dec["decisions"] if d["id"].startswith("DEC-")]
    open_eng = [d for d in open_dec["decisions"] if d["id"].startswith("ENG-")]

    ec = eligibility["countsByEligibility"]
    audit_events = load_json(P16 / "audit-event-registry.json").get("events", [])
    threats = load_json(P16 / "threat-control-registry.json").get("controls", [])

    counts = {
        "approvedFinalDecisions": len(decisions),
        "remainingProductDecisions": len(open_product),
        "remainingEngineeringDecisions": len(open_eng),
        "originalRequirements": ORIGINAL_REQUIREMENT_DENOM,
        "addedRequirements": closure["addedRequirements"],
        "totalRequirements": closure["totalRequirementsExpanded"],
        "coveredRequirements": closure["closureSummary"]["coveredAfterClosure"],
        "partiallyCoveredRequirements": closure["closureSummary"]["partiallyCovered"],
        "contractGaps": closure["closureSummary"]["contractGapsRemaining"],
        "notApplicableRequirements": closure["closureSummary"]["notApplicable"],
        "visualSourceDependencies": 2,
        "persistentCommands": 130,
        "offlineQueueableCommands": ec.get("OFFLINE_QUEUEABLE", 0),
        "offlineDependencyBasedCommands": ec.get("OFFLINE_QUEUEABLE_WITH_DEPENDENCIES", 0),
        "localDraftOnlyCommands": ec.get("LOCAL_DRAFT_ONLY", 0),
        "onlineRequiredCommands": ec.get("ONLINE_REQUIRED", 0),
        "notApplicableCommands": ec.get("NOT_APPLICABLE", 0),
        "offlineStateTransitions": len(sm["transitions"]),
        "offlineConflictTypes": conflicts["conflictCount"],
        "offlineAcceptanceContracts": off_acc["scenarioCount"],
        "emergencyPermissions": 3,
        "emergencyAccessStates": len(load_json(P16A / "emergency-access-state-machine.json").get("states", [])),
        "emergencyExportDatasets": 0,
        "auditEventTypes": len(audit_events),
        "threatScenarios": len(threats),
        "canonicalInvariants": invariants["invariantCount"],
        "invariantEnforcementMappings": invariants["invariantCount"],
        "sourceAcceptanceContracts": load_json(P17 / "unified-acceptance-registry.json")["rawSourceCount"],
        "canonicalAcceptanceContracts": load_json(P17 / "unified-acceptance-registry.json")["unifiedCount"],
        "trueDuplicateAliases": load_json(P17 / "acceptance-alias-map.json").get("trueDuplicateCount", 4),
        "mandatoryAcceptanceContracts": 64,
        "implementationPhases": 10,
        "subdividedWorkPackages": len(packages),
        "dependencyEdges": len(edges),
        "dependencyCycles": len(dep_graph["cycles"]),
        "activeReleaseGates": len(rg["gates"]),
        "registryArtifactsWritten": len(list(OUT.glob("*.json"))),
        "registryIntegrityFailures": len(failures),
        "runtimeTestsExecuted": 0,
        "unauthorizedRuntimeChanges": 0,
    }

    verdict = (
        "PASS WITH GAPS — FINAL ARCHITECTURE DECISIONS REQUIRED"
        if not failures
        else "FAIL — CONTRACT OR INTEGRITY VIOLATION"
    )

    dump("_p17a_closure_counts.json", {**header(), "counts": counts, "verdict": verdict})
    dump("_p17a_closure_integrity.json", {**header(), "failures": failures, "verdict": verdict})

    from render_p17a_closure_markdown import main as render_md

    render_md(verdict=verdict, counts=counts, failures=failures)
    print(json.dumps({"verdict": verdict, "exitMetrics": counts, "integrityFailureCount": len(failures)}, indent=2))


if __name__ == "__main__":
    main()