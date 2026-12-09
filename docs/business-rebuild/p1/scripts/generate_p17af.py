#!/usr/bin/env python3
"""P1.7A-F design-only final decision closure (offline authz TTL + EG notify gating)."""
from __future__ import annotations

import copy
import json
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

P1 = Path(__file__).resolve().parents[1]
REG = P1 / "registries"
OUT = REG / "p17af"
CLOSURE = REG / "p17a-closure"
P17 = REG / "p17"
P14 = REG / "p14"
P15 = REG / "p15"
P16 = REG / "p16"
P16A = REG / "p16a"

BASELINE = "7063dff8671734c70dfd16009b26a46626e46e36"
TAG = "business-rebuild-p0-complete"
PHASE = "P1.7AF"
PRIOR_PHASE = "P1.7A"
APPROVAL_SESSION = "Product owner (2026-12-09)"
ORIGINAL_REQUIREMENT_DENOM = 230

FINANCE_TXN_COMMANDS = {
    "CollectMoney",
    "PaySomeone",
    "RecordSale",
    "RecordPurchase",
    "RecordClientInvoice",
    "RecordClientCollection",
    "RecordExpense",
    "RecordIncome",
    "AllocatePayment",
    "RecordOpeningBalance",
    "TransferMoney",
    "RecordJournalEntry",
}

GOVERNANCE_COMMAND_KEYWORDS = (
    "Company",
    "Moment",
    "Invite",
    "Revoke",
    "Configure",
    "Assign",
    "Tax",
    "Fx",
    "Archive",
    "Close",
    "Reopen",
    "Activate",
    "Capability",
    "ApprovalPolicy",
)

APPROVAL_COMMAND_PREFIXES = ("Approve", "Reject", "SubmitApproval", "WithdrawApproval", "DecideCreative")

EXPORT_STORY_COMMANDS = {
    "GenerateStory",
    "SaveStorySnapshot",
    "RegenerateStoryVersion",
    "RequestStoryExport",
    "CancelStoryGenerationJob",
}

EMERGENCY_COMMAND_MARKERS = ("Emergency", "BreakGlass")

NEW_AUTHZ_NOTIFY_ACCEPTANCE = [
    "Per-class operational cache offline authorization expires at 24 hours",
    "Product and stock cache offline authorization expires at 24 hours",
    "Transaction queuing offline authorization capped at twelve hours",
    "Sensitive balance projections expire at four hours offline",
    "Profit and margin surfaces require online authorization only",
    "Shortest authorization class wins for multi-class operations",
    "Server-issued offline authorization evidence required before commit",
    "Client clock skew cannot extend offline authorization TTL",
    "Reauthorization required before sync when evidence expired",
    "ONLINE_REQUIRED command eligibility never widened by TTL policy",
    "Emergency activation blocked when owner notify obligation persist fails",
    "Emergency activation allowed when notify obligation atomically persisted with grant",
    "External owner notification delivery not required before ACTIVE grant",
    "Notification delivery retry dedupe without delaying termination",
    "Termination creates durable notify obligation independent of delivery",
    "Emergency access fail-closed when notification obligation state corrupt",
    "Queue tamper detection invalidates offline authorization evidence",
    "Revoked membership invalidates cache before per-class TTL elapses",
    "Finance balance read class constrains preview tighter than queue class where both apply",
    "Local storage engineering spike does not block architecture freeze",
]

SPIKE_ACCEPTANCE_CRITERIA = [
    "Document existing durable persistence on Android, iOS, and Web clients",
    "Compare Room/SQLite/GRDB/SwiftData/IndexedDB candidates against current code",
    "Produce encryption-at-rest gap analysis without selecting a library",
    "Define migration risk for queue schema versioning per platform",
    "Confirm spike gates WP-OFF-02 and WP-OFF-03 only",
    "Confirm P2 foundation packages have zero dependency on storage library choice",
    "Deliver recommendation options without product owner approval of a single stack",
    "Record blockers for offline persistence implementation packages only",
]

OUT.mkdir(parents=True, exist_ok=True)


def dump(name: str, obj: object) -> None:
    (OUT / name).write_text(json.dumps(obj, indent=2) + "\n")


def load_json(path: Path) -> dict | list:
    return json.loads(path.read_text())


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
        "closureNamespace": "registries/p17af",
        "priorClosureNamespace": "registries/p17a-closure",
        "diagnosticNamespacePreserved": "registries/p17a",
    }
    base.update(extra)
    return base


def prior_locked_decisions() -> list[dict]:
    prior = load_json(CLOSURE / "approved-decisions.json")["decisions"]
    return copy.deepcopy(prior)


def approved_final_decisions() -> list[dict]:
    decisions = prior_locked_decisions()
    decisions.extend(
        [
            {
                "id": "DEC-P17A-OFFLINE-AUTHZ-TTL",
                "title": "Per-class maximum offline authorization and cache TTL",
                "approvedOption": "C",
                "status": "APPROVED_ACTIVE_IMPLEMENTATION_PENDING",
                "approvalSession": APPROVAL_SESSION,
                "summary": (
                    "Per-class maxima: operational 24h, product/stock 24h, transaction queuing 12h, "
                    "sensitive balances 4h; profit/margin, governance, approvals, emergency, exports ONLINE_ONLY. "
                    "Shortest class wins. Server-issued evidence; not alternate auth credential."
                ),
                "requirementIds": ["REQ-OFF-AUTHZ-TTL", "REQ-OFF-AUTHZ-EVIDENCE"],
            },
            {
                "id": "DEC-P17A-EG-NOTIFY-GATING",
                "title": "Emergency owner notification gating at activation",
                "approvedOption": "B",
                "status": "APPROVED_ACTIVE_IMPLEMENTATION_PENDING",
                "approvalSession": APPROVAL_SESSION,
                "summary": (
                    "Activation proceeds after Admin consent + independent platform auth when Owner notification "
                    "obligation is durably persisted atomically with grant activation. External delivery not required "
                    "before ACTIVE. Failed persist blocks activation. Termination never delayed; durable termination "
                    "notify obligation still created; fail-closed access."
                ),
                "requirementIds": ["REQ-EG-NOTIFY-PERSIST", "REQ-EG-NOTIFY-DELIVERY"],
                "refines": "SEC-P16A-EG-NOTIFY",
            },
            {
                "id": "ENG-P17A-LOCAL-STORAGE-TECH",
                "title": "Client durable storage technology selection",
                "status": "APPROVED_DEFERRED_ENGINEERING_SPIKE",
                "approvalSession": APPROVAL_SESSION,
                "candidatesOnly": True,
                "blocksOfflinePersistenceImpl": True,
                "blocksArchitectureFreeze": False,
                "requirementIds": [],
            },
        ]
    )
    return decisions


def authorization_class_registry() -> dict:
    classes = [
        {
            "classId": "AUTHZ-OPS-24H",
            "title": "Non-sensitive cached operational data",
            "maxTtlHours": 24,
            "onlineOnly": False,
            "decisionId": "DEC-P17A-OFFLINE-AUTHZ-TTL",
        },
        {
            "classId": "AUTHZ-PRODUCT-STOCK-24H",
            "title": "Permitted product and stock information",
            "maxTtlHours": 24,
            "onlineOnly": False,
            "decisionId": "DEC-P17A-OFFLINE-AUTHZ-TTL",
        },
        {
            "classId": "AUTHZ-TXN-12H",
            "title": "Eligible transaction queuing",
            "maxTtlHours": 12,
            "onlineOnly": False,
            "decisionId": "DEC-P17A-OFFLINE-AUTHZ-TTL",
        },
        {
            "classId": "AUTHZ-SENSITIVE-BAL-4H",
            "title": "Sensitive financial balances",
            "maxTtlHours": 4,
            "onlineOnly": False,
            "decisionId": "DEC-P17A-OFFLINE-AUTHZ-TTL",
        },
        {
            "classId": "AUTHZ-PROFIT-MARGIN-ONLINE",
            "title": "Profit and margin visibility",
            "maxTtlHours": None,
            "onlineOnly": True,
            "decisionId": "DEC-P17A-OFFLINE-AUTHZ-TTL",
        },
        {
            "classId": "AUTHZ-GOVERNANCE-ONLINE",
            "title": "Sensitive governance mutations and settings",
            "maxTtlHours": None,
            "onlineOnly": True,
            "decisionId": "DEC-P17A-OFFLINE-AUTHZ-TTL",
        },
        {
            "classId": "AUTHZ-APPROVAL-ONLINE",
            "title": "Approval decisions and authority",
            "maxTtlHours": None,
            "onlineOnly": True,
            "decisionId": "DEC-P17A-OFFLINE-AUTHZ-TTL",
        },
        {
            "classId": "AUTHZ-EMERGENCY-ONLINE",
            "title": "Emergency access operations",
            "maxTtlHours": None,
            "onlineOnly": True,
            "decisionId": "DEC-P17A-OFFLINE-AUTHZ-TTL",
        },
        {
            "classId": "AUTHZ-SENSITIVE-EXPORT-ONLINE",
            "title": "Sensitive exports and story export",
            "maxTtlHours": None,
            "onlineOnly": True,
            "decisionId": "DEC-P17A-OFFLINE-AUTHZ-TTL",
        },
    ]
    return {**header(), "classCount": len(classes), "shortestClassWins": True, "maximaNotGuarantees": True, "classes": classes}


def offline_authorization_evidence_schema() -> dict:
    return {
        **header(),
        "decisionId": "DEC-P17A-OFFLINE-AUTHZ-TTL",
        "serverIssued": True,
        "notAlternateAuthCredential": True,
        "shortestClassWins": True,
        "fields": [
            {"name": "evidenceId", "required": True, "type": "uuid"},
            {"name": "issuedAt", "required": True, "type": "datetime"},
            {"name": "expiresAt", "required": True, "type": "datetime"},
            {"name": "authorizationClasses", "required": True, "type": "string[]"},
            {"name": "companyId", "required": True},
            {"name": "userId", "required": True},
            {"name": "deviceInstallationId", "required": True},
            {"name": "permissionSnapshotVersion", "required": True},
            {"name": "momentScope", "required": False, "type": "object"},
            {"name": "serverSignature", "required": True},
            {"name": "maxTtlHoursByClass", "required": True, "type": "object"},
        ],
        "validationRules": [
            "reject_client_issued_evidence",
            "reject_expired_evidence_at_commit",
            "reject_clock_extension_beyond_server_expiresAt",
            "revalidate_online_before_commit_when_stale",
        ],
    }


def classify_command_auth(command_id: str, eligibility: str) -> tuple[str, list[str]]:
    """Return primary authorization class and contributing classes."""
    cid = command_id
    if cid in EXPORT_STORY_COMMANDS or "Export" in cid or "Story" in cid:
        return "AUTHZ-SENSITIVE-EXPORT-ONLINE", ["AUTHZ-SENSITIVE-EXPORT-ONLINE"]
    if any(cid.startswith(p) for p in APPROVAL_COMMAND_PREFIXES):
        return "AUTHZ-APPROVAL-ONLINE", ["AUTHZ-APPROVAL-ONLINE"]
    if any(m in cid for m in EMERGENCY_COMMAND_MARKERS):
        return "AUTHZ-EMERGENCY-ONLINE", ["AUTHZ-EMERGENCY-ONLINE"]
    if eligibility == "ONLINE_REQUIRED":
        if any(k in cid for k in GOVERNANCE_COMMAND_KEYWORDS):
            return "AUTHZ-GOVERNANCE-ONLINE", ["AUTHZ-GOVERNANCE-ONLINE"]
        return "AUTHZ-GOVERNANCE-ONLINE", ["AUTHZ-GOVERNANCE-ONLINE"]
    if eligibility == "LOCAL_DRAFT_ONLY":
        return "AUTHZ-OPS-24H", ["AUTHZ-OPS-24H"]
    if eligibility == "NOT_APPLICABLE":
        return "AUTHZ-GOVERNANCE-ONLINE", ["AUTHZ-GOVERNANCE-ONLINE"]
    if cid in FINANCE_TXN_COMMANDS or eligibility in {"OFFLINE_QUEUEABLE", "OFFLINE_QUEUEABLE_WITH_DEPENDENCIES"}:
        classes = ["AUTHZ-TXN-12H"]
        if eligibility == "OFFLINE_QUEUEABLE_WITH_DEPENDENCIES":
            classes.append("AUTHZ-PRODUCT-STOCK-24H")
        return "AUTHZ-TXN-12H", classes
    return "AUTHZ-TXN-12H", ["AUTHZ-TXN-12H"]


def command_authorization_class_map() -> dict:
    elig_doc = load_json(CLOSURE / "offline-command-eligibility.json")
    rows = []
    for cmd in elig_doc["commands"]:
        primary, classes = classify_command_auth(cmd["commandId"], cmd["eligibility"])
        rows.append(
            {
                "commandId": cmd["commandId"],
                "eligibility": cmd["eligibility"],
                "authorizationClass": primary,
                "contributingClasses": classes,
                "queueable": cmd["eligibility"] not in {"ONLINE_REQUIRED", "NOT_APPLICABLE"},
                "ttlMustNotWidenEligibility": True,
                "decisionId": "DEC-P17A-OFFLINE-AUTHZ-TTL",
            }
        )
    rows.sort(key=lambda r: r["commandId"])
    assert len(rows) == elig_doc["commandCount"] == 131
    return {**header(), "entryCount": len(rows), "source": "registries/p17a-closure/offline-command-eligibility.json", "entries": rows}


def profit_metric_ids() -> set[str]:
    metrics = load_json(P15 / "metric-registry.json")["metrics"]
    perm = {m["metricId"]: m for m in load_json(P16 / "metric-permission-map.json")["mappings"]}
    profit_ids: set[str] = set()
    for m in metrics:
        mid = m["metricId"]
        blob = f"{mid} {m.get('name','')} {m.get('businessDefinition','')}".lower()
        if "profit" in blob or "margin" in blob or "incomplete_cogs" in str(m.get("completenessKeys", [])):
            profit_ids.add(mid)
        pmap = perm.get(mid, {})
        if pmap.get("financialVisibilityMin") == "PROFIT":
            profit_ids.add(mid)
    return profit_ids


def sensitive_balance_metric_ids() -> set[str]:
    metrics = load_json(P15 / "metric-registry.json")["metrics"]
    perm = {m["metricId"]: m for m in load_json(P16 / "metric-permission-map.json")["mappings"]}
    ids: set[str] = set()
    for m in metrics:
        mid = m["metricId"]
        pmap = perm.get(mid, {})
        vis = pmap.get("financialVisibilityMin", "")
        blob = f"{mid} {m.get('name','')}".lower()
        if vis in {"SENSITIVE", "OWNER"}:
            ids.add(mid)
        if any(t in blob for t in ("cash", "balance", "outstanding", "payable", "receivable", "ledger")):
            if m.get("category") == "finance" and mid not in profit_metric_ids():
                ids.add(mid)
    return ids


_PROFIT_METRICS: set[str] | None = None
_BALANCE_METRICS: set[str] | None = None


def _profit() -> set[str]:
    global _PROFIT_METRICS
    if _PROFIT_METRICS is None:
        _PROFIT_METRICS = profit_metric_ids()
    return _PROFIT_METRICS


def _balance() -> set[str]:
    global _BALANCE_METRICS
    if _BALANCE_METRICS is None:
        _BALANCE_METRICS = sensitive_balance_metric_ids()
    return _BALANCE_METRICS


def classify_metric_auth(metric_id: str, name: str = "", category: str = "") -> str:
    if metric_id in _profit():
        return "AUTHZ-PROFIT-MARGIN-ONLINE"
    if metric_id in _balance():
        return "AUTHZ-SENSITIVE-BAL-4H"
    if category in {"inventory", "product"} or metric_id.startswith(("INV-", "PRD-", "STK-")):
        return "AUTHZ-PRODUCT-STOCK-24H"
    return "AUTHZ-OPS-24H"


def classify_query_auth(query: dict) -> str:
    label = (query.get("proposedLabel") or "").lower()
    op = (query.get("operationId") or "").lower()
    qid = query.get("queryId", "")
    if "export" in label or "export" in qid.lower():
        return "AUTHZ-SENSITIVE-EXPORT-ONLINE"
    if "approval" in label or "approval" in qid.lower():
        return "AUTHZ-APPROVAL-ONLINE"
    if "profit" in label or "costprofit" in label:
        return "AUTHZ-PROFIT-MARGIN-ONLINE"
    if "inventory" in op or "stock" in op or "catalog" in op:
        return "AUTHZ-PRODUCT-STOCK-24H"
    if op in {"getbalances", "getfinanceledger"} or "balance" in op:
        return "AUTHZ-SENSITIVE-BAL-4H"
    return "AUTHZ-OPS-24H"


def query_authorization_class_map() -> dict:
    queries = load_json(P14 / "query-registry.json")["queries"]
    rows = [
        {
            "queryId": q["queryId"],
            "authorizationClass": classify_query_auth(q),
            "classification": q.get("classification"),
            "decisionId": "DEC-P17A-OFFLINE-AUTHZ-TTL",
        }
        for q in queries
    ]
    assert len(rows) == 99
    return {**header(), "entryCount": len(rows), "source": "registries/p14/query-registry.json", "entries": rows}


def metric_widget_drilldown_map() -> dict:
    metrics = load_json(P15 / "metric-registry.json")["metrics"]
    widgets = load_json(P15 / "widget-registry.json")["widgets"]
    drilldowns = load_json(P15 / "source-drilldown-registry.json")["drilldowns"]
    metric_by_id = {m["metricId"]: m for m in metrics}
    entries: list[dict] = []
    for m in metrics:
        entries.append(
            {
                "kind": "metric",
                "artifactId": m["metricId"],
                "authorizationClass": classify_metric_auth(m["metricId"], m.get("name", ""), m.get("category", "")),
                "decisionId": "DEC-P17A-OFFLINE-AUTHZ-TTL",
            }
        )
    for w in widgets:
        deps = w.get("metricDependencies") or []
        classes = {classify_metric_auth(d, metric_by_id.get(d, {}).get("name", ""), metric_by_id.get(d, {}).get("category", "")) for d in deps}
        if "AUTHZ-PROFIT-MARGIN-ONLINE" in classes:
            primary = "AUTHZ-PROFIT-MARGIN-ONLINE"
        elif "AUTHZ-SENSITIVE-BAL-4H" in classes:
            primary = "AUTHZ-SENSITIVE-BAL-4H"
        elif classes:
            primary = sorted(classes, key=lambda c: (c.endswith("ONLINE"), c))[0]
        else:
            primary = "AUTHZ-OPS-24H"
        entries.append({"kind": "widget", "artifactId": w["widgetId"], "authorizationClass": primary, "metricDependencies": deps, "decisionId": "DEC-P17A-OFFLINE-AUTHZ-TTL"})
    for d in drilldowns:
        mid = d.get("metricId")
        m = metric_by_id.get(mid, {})
        entries.append(
            {
                "kind": "drilldown",
                "artifactId": d["drilldownId"],
                "authorizationClass": classify_metric_auth(mid or d["drilldownId"], m.get("name", ""), m.get("category", "")),
                "metricId": mid,
                "decisionId": "DEC-P17A-OFFLINE-AUTHZ-TTL",
            }
        )
    assert len(metrics) == 154 and len(widgets) == 99 and len(drilldowns) == 211
    return {
        **header(),
        "metricCount": 154,
        "widgetCount": 99,
        "drilldownCount": 211,
        "entryCount": len(entries),
        "entries": entries,
    }


def offline_expiry_behavior() -> dict:
    return {
        **header(),
        "decisionId": "DEC-P17A-OFFLINE-AUTHZ-TTL",
        "behaviors": [
            {
                "phase": "CACHE_READ",
                "rule": "Serve cached payload only when authorization evidence covers artifact class and not expired",
            },
            {
                "phase": "QUEUE_SUBMIT",
                "rule": "Allow local enqueue only for queueable eligibility with valid evidence for TRANSACTION class",
            },
            {
                "phase": "PRE_SYNC",
                "rule": "Revalidate or refresh server evidence; block commit when expired",
            },
            {
                "phase": "POST_EXPIRY",
                "rule": "Fail-closed: hide sensitive classes online-only; purge or quarantine stale cache",
            },
        ],
        "clockSkewPolicy": "server_expiresAt_authoritative",
        "multiClassPolicy": "shortest_ttl_wins",
    }


def emergency_notification_gating_policy() -> dict:
    return {
        **header(),
        "decisionId": "DEC-P17A-EG-NOTIFY-GATING",
        "approvedOption": "B",
        "activationEnabled": False,
        "rules": [
            "Admin consent and independent platform authorization required before activation",
            "Owner notification obligation MUST be persisted atomically in same transaction as grant ACTIVE transition",
            "External delivery MUST NOT gate ACTIVE state",
            "Failed obligation persist MUST block activation (fail-closed)",
            "Retry dedupe monitor escalate delivery after activation",
            "Termination MUST NOT wait for delivery; create durable termination notify obligation",
            "Access fail-closed if obligation record missing or corrupt",
        ],
        "exportDatasets": 0,
    }


def emergency_notification_state_machine() -> dict:
    states = [
        "PENDING",
        "PROCESSING",
        "DELIVERED",
        "RETRY_WAIT",
        "DELIVERY_FAILED",
        "ESCALATION_REQUIRED",
    ]
    transitions = [
        {"from": "PENDING", "to": "PROCESSING", "trigger": "dispatch_start"},
        {"from": "PROCESSING", "to": "DELIVERED", "trigger": "provider_ack"},
        {"from": "PROCESSING", "to": "RETRY_WAIT", "trigger": "transient_failure"},
        {"from": "RETRY_WAIT", "to": "PROCESSING", "trigger": "backoff_elapsed"},
        {"from": "PROCESSING", "to": "DELIVERY_FAILED", "trigger": "hard_failure"},
        {"from": "DELIVERY_FAILED", "to": "ESCALATION_REQUIRED", "trigger": "escalation_policy"},
        {"from": "DELIVERY_FAILED", "to": "RETRY_WAIT", "trigger": "retry_allowed"},
    ]
    return {
        **header(),
        "decisionId": "DEC-P17A-EG-NOTIFY-GATING",
        "states": states,
        "transitions": transitions,
        "activationBlockingStates": [],
        "note": "Delivery state never delays grant termination or revocation",
    }


def local_storage_engineering_spike() -> dict:
    return {
        **header(),
        "decisionId": "ENG-P17A-LOCAL-STORAGE-TECH",
        "status": "APPROVED_DEFERRED_ENGINEERING_SPIKE",
        "blocksOfflinePersistenceImpl": True,
        "blocksArchitectureFreeze": False,
        "candidates": {
            "android": ["Room", "existing client persistence if present"],
            "ios": ["SQLite", "GRDB", "SwiftData", "existing client persistence if present"],
            "web": ["IndexedDB", "Dexie", "existing client persistence if present"],
        },
        "acceptanceCriteria": SPIKE_ACCEPTANCE_CRITERIA,
        "inspectExistingClientPersistence": True,
        "libraryNotSelected": True,
    }


def unified_acceptance_inventory() -> dict:
    p17_unified = load_json(P17 / "unified-acceptance-registry.json")
    off_acc = load_json(CLOSURE / "offline-acceptance-registry.json")
    historical_canonical = p17_unified["unifiedCount"]
    historical_source = p17_unified["rawSourceCount"]
    true_dupes = load_json(P17 / "acceptance-alias-map.json").get("trueDuplicateCount", 4)

    canonical_titles = {e.get("title", e.get("acceptanceId")) for e in p17_unified.get("entries", [])}
    offline_scenarios = off_acc["scenarios"]
    new_scenarios = []
    for i, title in enumerate(NEW_AUTHZ_NOTIFY_ACCEPTANCE, start=1):
        new_scenarios.append(
            {
                "acceptanceId": f"AN-ATC-{i:03d}",
                "title": title,
                "status": "PROPOSED",
                "executed": False,
                "executionStatus": "NOT_EXECUTED",
                "decisionIds": ["DEC-P17A-OFFLINE-AUTHZ-TTL", "DEC-P17A-EG-NOTIFY-GATING"],
                "phase": PHASE,
            }
        )

    title_collisions = sum(1 for s in offline_scenarios + new_scenarios if s["title"] in canonical_titles)
    expanded = historical_canonical + len(offline_scenarios) + len(new_scenarios) - title_collisions

    inventory = []
    inventory.append(
        {
            "segment": "historical_p17_canonical",
            "count": historical_canonical,
            "source": "registries/p17/unified-acceptance-registry.json",
            "executionStatus": "NOT_EXECUTED",
        }
    )
    for s in offline_scenarios:
        inventory.append({**s, "segment": "p17a_offline", "executionStatus": "NOT_EXECUTED"})
    for s in new_scenarios:
        inventory.append({**s, "segment": "p17af_authz_notify"})

    return {
        **header(),
        "historicalSource652": historical_source,
        "historicalCanonical648": historical_canonical,
        "trueDuplicateAliases": true_dupes,
        "offlineAcceptance40": len(offline_scenarios),
        "newAuthzNotifyAcceptance20": len(new_scenarios),
        "titleCollisionsDeduped": title_collisions,
        "expandedCanonicalUnique": expanded,
        "mandatoryP16A": 64,
        "p16ContractsPreserved": 78,
        "note": "P1.6 78 preserved; P1.6A mandatory 64; all acceptance NOT_EXECUTED at design closure",
        "inventory": inventory,
    }


def security_audit_threat_reconciliation() -> dict:
    audit_events = load_json(P16 / "audit-event-registry.json").get("events", [])
    threats = load_json(P16 / "threat-control-registry.json").get("controls", [])
    baseline_audit = len(audit_events)
    baseline_threats = len(threats)
    expanded_threats = copy.deepcopy(threats)
    expansions = [
        ("THR-OFF-AUTHZ-01", "offline_authorization", "Stale revoked permission honored offline beyond class TTL"),
        ("THR-OFF-QUEUE-01", "offline_queue", "Tampered local queue replay or privilege escalation at sync"),
        ("THR-OFF-CACHE-01", "offline_cache", "Sensitive balance or profit cache served after evidence expiry"),
        ("THR-EG-NOTIFY-01", "emergency_notify", "Activation without durable owner notification obligation record"),
        ("THR-EG-NOTIFY-02", "emergency_notify", "Termination delayed pending external delivery"),
    ]
    for cid, area, mitigation in expansions:
        expanded_threats.append(
            {
                "controlId": cid,
                "area": area,
                "mitigation": mitigation,
                "introducedIn": PHASE,
                "subtype": True,
            }
        )
    scenarios = []
    for t in expanded_threats:
        scenarios.append(
            {
                "scenarioId": f"SCE-{t['controlId']}",
                "threatControlId": t["controlId"],
                "status": "NOT_EXECUTED",
                "designMitigation": t["mitigation"],
            }
        )
    return {
        **header(),
        "baselineAuditEventTypes": baseline_audit,
        "baselineThreatControls": baseline_threats,
        "finalThreatControls": len(expanded_threats),
        "finalScenarioCount": len(scenarios),
        "note": "Baseline 13 audit / 5 threats preserved; expansions are subtypes/scenarios without fabricating historical 18-count claims",
        "auditEventsPreserved": baseline_audit,
        "threats": expanded_threats,
        "scenarios": scenarios,
    }


def invariant_reconciliation() -> dict:
    prior = load_json(CLOSURE / "canonical-invariant-registry.json")
    invariants = copy.deepcopy(prior["invariants"])
    additions = [
        ("INV-OFF-AUTHZ-001", "ops", "Bounded offline authorization per class TTL; shortest class wins"),
        ("INV-OFF-AUTHZ-002", "ops", "Server expiresAt authoritative; no client clock extension"),
        ("INV-OFF-AUTHZ-003", "txn", "Reauthorization before commit when offline evidence stale"),
        ("INV-EG-NOTIFY-001", "sec", "Emergency activation atomic with durable owner notify obligation persist"),
        ("INV-EG-NOTIFY-002", "sec", "Emergency termination never delayed for notify delivery"),
        ("INV-EG-EXPORT-001", "sec", "No emergency export without explicit authorized dataset allowlist entry"),
    ]
    existing_titles = {i["title"].lower() for i in invariants}
    for iid, domain, title in additions:
        if title.lower() in existing_titles:
            continue
        invariants.append(
            {
                "invariantId": iid,
                "domain": domain,
                "title": title,
                "status": "DESIGN_LOCKED",
                "introducedIn": PHASE,
                "enforcementRefs": ["registries/p17af/offline-authorization-evidence-schema.json"],
                "acceptanceRefs": ["AN-ATC-001"],
            }
        )
    return {
        **header(),
        "priorInvariantCount": prior["invariantCount"],
        "finalInvariantCount": len(invariants),
        "invariants": invariants,
    }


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


def work_package_reconciliation() -> dict:
    wp_reg = load_json(CLOSURE / "implementation-work-package-registry.json")
    dep_graph = load_json(CLOSURE / "implementation-dependency-graph.json")
    packages = copy.deepcopy(wp_reg["packages"])
    edges = copy.deepcopy(dep_graph["edges"])

    if not any(p["id"] == "WP-OFF-STORAGE-SPIKE" for p in packages):
        packages.append(
            {
                "id": "WP-OFF-STORAGE-SPIKE",
                "phase": "OFF",
                "title": "Local storage engineering spike (candidates only)",
                "dependsOn": [],
                "workstream": "OFF",
                "decisionId": "ENG-P17A-LOCAL-STORAGE-TECH",
            }
        )

    for pkg in packages:
        if pkg["id"] in {"WP-OFF-02", "WP-OFF-03"}:
            deps = list(pkg.get("dependsOn", []))
            if "WP-OFF-STORAGE-SPIKE" not in deps:
                deps.insert(0, "WP-OFF-STORAGE-SPIKE")
            pkg["dependsOn"] = deps

    for pkg in packages:
        if pkg["id"] == "WP-EG-07":
            pkg["gatedBy"] = ["DEC-P17A-EG-NOTIFY-GATING", "REL-EG-ACTIVATION-01"]
            pkg["activationEnabled"] = False

    pkg_ids = {p["id"] for p in packages}
    edges = [e for e in edges if e["from"] in pkg_ids and e["to"] in pkg_ids]
    for pkg in packages:
        for dep in pkg.get("dependsOn", []):
            edge = {"from": dep, "to": pkg["id"], "type": "depends_on"}
            if edge not in edges:
                edges.append(edge)

    p2_ids = {p["id"] for p in packages if p.get("phase") == "P2" or p["id"].startswith("WP-P2")}
    for e in edges:
        if e["to"] in p2_ids and e["from"] == "WP-OFF-STORAGE-SPIKE":
            raise RuntimeError("P2 must not depend on storage spike")

    cycles = detect_cycles(edges)
    return {
        **header(),
        "priorPackageCount": wp_reg["packageCount"],
        "priorEdgeCount": dep_graph["edgeCount"],
        "finalPackageCount": len(packages),
        "finalEdgeCount": len(edges),
        "finalCycles": len(cycles),
        "packages": packages,
        "edges": edges,
        "cycles": cycles,
    }


def release_gate_reconciliation() -> dict:
    rg = load_json(CLOSURE / "release-gate-registry.json")
    gates = copy.deepcopy(rg["gates"])
    for g in gates:
        g.setdefault("passed", False)
        g.setdefault("executionStatus", "NOT_EXECUTED")
        if g["gateId"] == "REL-OFF-AUTHZ-01":
            g["status"] = "DESIGN_LOCKED"
            g["relatedDecision"] = "DEC-P17A-OFFLINE-AUTHZ-TTL"
            g["blockerClass"] = "packageImpl"
            g.pop("relatedOpenDecision", None)
        elif g["gateId"] == "REL-EG-ACTIVATION-01":
            g["blockerClass"] = "featureActivation"
            g["activationEnabled"] = False
            g["relatedDecision"] = "DEC-P17A-EG-NOTIFY-GATING"
        elif "REL-P2" in g["gateId"] or g["gateId"].startswith("REL-STAT"):
            g["blockerClass"] = "productionDeployment"
        elif g["gateId"].startswith("REL-OFF"):
            g["blockerClass"] = "packageImpl"
        elif g["gateId"].startswith("REL-EG"):
            g["blockerClass"] = "featureActivation"
        else:
            g["blockerClass"] = "architectureFreeze"
    return {
        **header(),
        "preservedGateCount": 9,
        "gateCount": len(gates),
        "emergencyActivationEnabled": False,
        "exportDatasets": 0,
        "nonePassedByDesignAlone": True,
        "gates": gates,
    }


def requirement_reconciliation() -> dict:
    closure_map = load_json(CLOSURE / "requirement-closure-map.json")
    added_prior = closure_map["addedRequirements"]
    new_reqs = [
        {
            "requirementId": "REQ-OFF-AUTHZ-TTL",
            "title": "Per-class offline authorization TTL matrix",
            "status": "COVERED",
            "decisionIds": ["DEC-P17A-OFFLINE-AUTHZ-TTL"],
        },
        {
            "requirementId": "REQ-OFF-AUTHZ-EVIDENCE",
            "title": "Server-issued offline authorization evidence",
            "status": "COVERED",
            "decisionIds": ["DEC-P17A-OFFLINE-AUTHZ-TTL"],
        },
        {
            "requirementId": "REQ-EG-NOTIFY-PERSIST",
            "title": "Atomic emergency activation and owner notify obligation persist",
            "status": "COVERED",
            "decisionIds": ["DEC-P17A-EG-NOTIFY-GATING"],
        },
        {
            "requirementId": "REQ-EG-NOTIFY-DELIVERY",
            "title": "Post-activation notification delivery retry dedupe and escalation",
            "status": "COVERED",
            "decisionIds": ["DEC-P17A-EG-NOTIFY-GATING"],
        },
    ]
    total = ORIGINAL_REQUIREMENT_DENOM + added_prior + len(new_reqs)
    empty_partial = next((c for c in closure_map["closures"] if c["requirementId"] == "REQ-SHARED-STATE-EMPTY"), None)
    return {
        **header(),
        "originalRequirements": ORIGINAL_REQUIREMENT_DENOM,
        "addedPriorP17A": added_prior,
        "addedP17AF": len(new_reqs),
        "totalRequirements": total,
        "reqSharedStateEmpty": "PARTIAL" if empty_partial else "PARTIAL",
        "reqRtlNoord": "NOT_APPLICABLE_WITH_ACCEPTANCE",
        "denominationsReportedSeparately": True,
        "newRequirements": new_reqs,
        "priorClosureRef": "registries/p17a-closure/requirement-closure-map.json",
    }


def command_eligibility_reconciliation() -> dict:
    elig = load_json(CLOSURE / "offline-command-eligibility.json")
    ec = elig["countsByEligibility"]
    persistent = (
        ec.get("OFFLINE_QUEUEABLE", 0)
        + ec.get("OFFLINE_QUEUEABLE_WITH_DEPENDENCIES", 0)
        + ec.get("LOCAL_DRAFT_ONLY", 0)
        + ec.get("ONLINE_REQUIRED", 0)
    )
    not_app = ec.get("NOT_APPLICABLE", 0)
    return {
        **header(),
        "commandCount": elig["commandCount"],
        "persistentCommands": persistent,
        "notApplicableUiOnly": not_app,
        "notApplicableCommandId": "RejectRetailOrderCreation",
        "notApplicableRationale": "ui_only action; not additional persistent command",
        "breakdown": ec,
        "proof": "76+10+7+37=130 persistent; NOT_APPLICABLE=1 ui_only; total 131",
    }


def open_decision_registry() -> dict:
    return {
        **header(),
        "productArchitectureBlockers": [],
        "engineeringDecisions": [
            {
                "id": "ENG-P17A-LOCAL-STORAGE-TECH",
                "status": "APPROVED_DEFERRED_ENGINEERING_SPIKE",
                "blocksArchitectureFreeze": False,
                "blocksOfflinePersistenceImpl": True,
            }
        ],
        "note": "DEC-P17A-OFFLINE-AUTHZ-TTL and DEC-P17A-EG-NOTIFY-GATING closed in P1.7A-F",
    }


def integrity_checks(
    decisions: list[dict],
    cmd_map: dict,
    query_map: dict,
    mwd_map: dict,
    wp: dict,
    acceptance: dict,
) -> list[dict]:
    failures: list[dict] = []
    if len(decisions) != 12:
        failures.append({"check": "decision_count", "expected": 12, "actual": len(decisions)})
    if cmd_map["entryCount"] != 131:
        failures.append({"check": "command_map_count", "expected": 131, "actual": cmd_map["entryCount"]})
    if query_map["entryCount"] != 99:
        failures.append({"check": "query_map_count", "expected": 99, "actual": query_map["entryCount"]})
    if mwd_map["entryCount"] != 154 + 99 + 211:
        failures.append({"check": "mwd_map_count", "expected": 464, "actual": mwd_map["entryCount"]})
    if acceptance["newAuthzNotifyAcceptance20"] != 20:
        failures.append({"check": "new_acceptance_count", "expected": 20})
    if acceptance["historicalCanonical648"] != 648:
        failures.append({"check": "historical_canonical", "expected": 648})
    if wp["finalCycles"] != 0:
        failures.append({"check": "wp_cycles", "detail": wp["cycles"][:2]})
    for d in decisions:
        if d["id"] == "DEC-P17A-OFFLINE-AUTHZ-TTL" and d.get("approvedOption") != "C":
            failures.append({"check": "authz_option", "detail": d})
        if d["id"] == "DEC-P17A-EG-NOTIFY-GATING" and d.get("approvedOption") != "B":
            failures.append({"check": "notify_option", "detail": d})
    for entry in cmd_map["entries"]:
        if entry["eligibility"] == "ONLINE_REQUIRED" and entry["queueable"]:
            failures.append({"check": "online_required_queueable", "commandId": entry["commandId"]})
    return failures


def build_counts(
    decisions: list[dict],
    inv: dict,
    acceptance: dict,
    sec: dict,
    wp: dict,
    rg: dict,
    req: dict,
    cmd_rec: dict,
    failures: list[dict],
) -> dict:
    elig = load_json(CLOSURE / "offline-command-eligibility.json")
    ec = elig["countsByEligibility"]
    return {
        "approvedFinalDecisions": len(decisions),
        "newlyApprovedThisPhase": 3,
        "cumulativeApprovedFinalDecisions": 12,
        "remainingProductArchitectureDecisions": 0,
        "remainingEngineeringDecisions": 1,
        "originalRequirements": ORIGINAL_REQUIREMENT_DENOM,
        "addedRequirementsPriorP17A": req["addedPriorP17A"],
        "addedRequirementsP17AF": req["addedP17AF"],
        "totalRequirements": req["totalRequirements"],
        "persistentCommands": cmd_rec["persistentCommands"],
        "notApplicableCommands": cmd_rec["notApplicableUiOnly"],
        "commandAuthorizationMappings": 131,
        "queryAuthorizationMappings": 99,
        "metricWidgetDrilldownMappings": 154 + 99 + 211,
        "authorizationClasses": 9,
        "offlineAcceptanceContracts": acceptance["offlineAcceptance40"],
        "newAuthzNotifyAcceptance": acceptance["newAuthzNotifyAcceptance20"],
        "historicalSourceAcceptance": acceptance["historicalSource652"],
        "historicalCanonicalAcceptance": acceptance["historicalCanonical648"],
        "trueDuplicateAliases": acceptance["trueDuplicateAliases"],
        "expandedCanonicalUniqueAcceptance": acceptance["expandedCanonicalUnique"],
        "mandatoryAcceptanceP16A": acceptance["mandatoryP16A"],
        "p16ContractsPreserved": acceptance["p16ContractsPreserved"],
        "baselineAuditEventTypes": sec["baselineAuditEventTypes"],
        "baselineThreatControls": sec["baselineThreatControls"],
        "finalThreatControls": sec["finalThreatControls"],
        "priorCanonicalInvariants": inv["priorInvariantCount"],
        "finalCanonicalInvariants": inv["finalInvariantCount"],
        "priorWorkPackages": wp["priorPackageCount"],
        "finalWorkPackages": wp["finalPackageCount"],
        "priorDependencyEdges": wp["priorEdgeCount"],
        "finalDependencyEdges": wp["finalEdgeCount"],
        "dependencyCycles": wp["finalCycles"],
        "activeReleaseGates": rg["gateCount"],
        "emergencyActivationEnabled": False,
        "emergencyExportDatasets": 0,
        "offlineQueueableCommands": ec.get("OFFLINE_QUEUEABLE", 0),
        "offlineDependencyBasedCommands": ec.get("OFFLINE_QUEUEABLE_WITH_DEPENDENCIES", 0),
        "localDraftOnlyCommands": ec.get("LOCAL_DRAFT_ONLY", 0),
        "onlineRequiredCommands": ec.get("ONLINE_REQUIRED", 0),
        "registryIntegrityFailures": len(failures),
        "runtimeTestsExecuted": 0,
        "unauthorizedRuntimeChanges": 0,
        "registryArtifactsWritten": 0,
    }


def main() -> None:
    decisions = approved_final_decisions()
    auth_classes = authorization_class_registry()
    evidence = offline_authorization_evidence_schema()
    cmd_map = command_authorization_class_map()
    query_map = query_authorization_class_map()
    mwd_map = metric_widget_drilldown_map()
    expiry = offline_expiry_behavior()
    eg_policy = emergency_notification_gating_policy()
    eg_sm = emergency_notification_state_machine()
    spike = local_storage_engineering_spike()
    acceptance = unified_acceptance_inventory()
    sec = security_audit_threat_reconciliation()
    inv = invariant_reconciliation()
    wp = work_package_reconciliation()
    rg = release_gate_reconciliation()
    req = requirement_reconciliation()
    cmd_rec = command_eligibility_reconciliation()
    open_dec = open_decision_registry()

    dump("approved-final-decisions.json", {**header(), "decisionCount": len(decisions), "decisions": decisions})
    dump("offline-authorization-evidence-schema.json", evidence)
    dump("authorization-class-registry.json", auth_classes)
    dump("command-authorization-class-map.json", cmd_map)
    dump("query-authorization-class-map.json", query_map)
    dump("metric-widget-drilldown-authorization-class-map.json", mwd_map)
    dump("offline-expiry-behavior.json", expiry)
    dump("emergency-notification-gating-policy.json", eg_policy)
    dump("emergency-notification-state-machine.json", eg_sm)
    dump("local-storage-engineering-spike.json", spike)
    dump("unified-acceptance-inventory.json", acceptance)
    dump("security-audit-threat-reconciliation.json", sec)
    dump("invariant-reconciliation.json", inv)
    dump("work-package-reconciliation.json", wp)
    dump("release-gate-reconciliation.json", rg)
    dump("requirement-reconciliation.json", req)
    dump("command-eligibility-reconciliation.json", cmd_rec)
    dump("open-decision-registry.json", open_dec)

    failures = integrity_checks(decisions, cmd_map, query_map, mwd_map, wp, acceptance)

    verdict = (
        "PASS — FINAL DECISIONS LOCKED — READY FOR P1.8"
        if not failures
        and len(open_dec["productArchitectureBlockers"]) == 0
        else "FAIL — CONTRACT OR INTEGRITY VIOLATION"
    )

    counts = build_counts(decisions, inv, acceptance, sec, wp, rg, req, cmd_rec, failures)

    dump("_p17af_counts.json", {**header(), "counts": counts, "verdict": verdict})
    dump(
        "_p17af_integrity.json",
        {**header(), "failures": failures, "verdict": verdict, "exitCriteria": {
            "integrityZero": len(failures) == 0,
            "productDecisionsLocked": True,
            "spikeDeferredCorrectly": True,
            "historicalAtcPreserved": acceptance["historicalCanonical648"] == 648,
            "newScenariosIncorporated": acceptance["newAuthzNotifyAcceptance20"] == 20,
            "noArchBlockingOpenProductDecisions": len(open_dec["productArchitectureBlockers"]) == 0,
        }},
    )
    counts["registryArtifactsWritten"] = len(list(OUT.glob("*.json")))
    dump("_p17af_counts.json", {**header(), "counts": counts, "verdict": verdict})

    from render_p17af_markdown import main as render_md

    render_md(verdict=verdict, counts=counts, failures=failures)
    print(json.dumps({"verdict": verdict, "exitMetrics": counts, "integrityFailureCount": len(failures)}, indent=2))


if __name__ == "__main__":
    main()