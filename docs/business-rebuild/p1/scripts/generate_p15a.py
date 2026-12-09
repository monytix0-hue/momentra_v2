#!/usr/bin/env python3
"""P1.5A design-only engineering decision closure (no runtime changes)."""
from __future__ import annotations

import json
from collections import Counter
from datetime import date
from pathlib import Path

P1 = Path(__file__).resolve().parents[1]
REG = P1 / "registries"
P14 = REG / "p14"
P15 = REG / "p15"
OUT = REG / "p15a"
OUT.mkdir(parents=True, exist_ok=True)

BASELINE = "7063dff8671734c70dfd16009b26a46626e46e36"
TAG = "business-rebuild-p0-complete"
PHASE = "P1.5A"
APPROVAL_SESSION = "P1.5A authorization (2026-12-09 session)"

MANDATORY_ATC = [
    # Monetary allocation (1-12)
    ("ENG-P15A-ATC-001", "Exact conservation of allocated minor units", ["ENG-P14-01", "ENG-P15-01"]),
    ("ENG-P15A-ATC-002", "Equal-remainder deterministic tie-breaking", ["ENG-P14-01", "ENG-P15-01"]),
    ("ENG-P15A-ATC-003", "Input-order independence for allocation", ["ENG-P14-01", "ENG-P15-01"]),
    ("ENG-P15A-ATC-004", "Zero-weight line behavior", ["ENG-P14-01"]),
    ("ENG-P15A-ATC-005", "Invalid allocation weights rejected", ["ENG-P14-01"]),
    ("ENG-P15A-ATC-006", "Single-output allocation", ["ENG-P14-01"]),
    ("ENG-P15A-ATC-007", "Currency with zero decimal places", ["ENG-P14-01"]),
    ("ENG-P15A-ATC-008", "Currency with three decimal places", ["ENG-P14-01"]),
    ("ENG-P15A-ATC-009", "Allocation smaller than number of eligible outputs", ["ENG-P14-01"]),
    ("ENG-P15A-ATC-010", "Exact reversal of persisted allocations", ["ENG-P14-01"]),
    ("ENG-P15A-ATC-011", "Reusable versioned allocation template", ["ENG-P14-01"]),
    ("ENG-P15A-ATC-012", "Idempotent allocation retry", ["ENG-P14-01"]),
    # Unknown-cost acknowledgement (13-25)
    ("ENG-P15A-ATC-013", "Eligible operation without acknowledgement rejected", ["ENG-P14-02", "ENG-P15-02"]),
    ("ENG-P15A-ATC-014", "Eligible operation with valid acknowledgement", ["ENG-P14-02", "ENG-P15-02"]),
    ("ENG-P15A-ATC-015", "Invalid acknowledgement rejected", ["ENG-P14-02"]),
    ("ENG-P15A-ATC-016", "Stale acknowledgement rejected or reevaluated", ["ENG-P14-02"]),
    ("ENG-P15A-ATC-017", "Changed source version triggers reevaluation", ["ENG-P14-02"]),
    ("ENG-P15A-ATC-018", "Negative-stock prevention cannot be bypassed", ["ENG-P14-02"]),
    ("ENG-P15A-ATC-019", "Ownership validation cannot be bypassed", ["ENG-P14-02"]),
    ("ENG-P15A-ATC-020", "Approval requirements cannot be bypassed", ["ENG-P14-02"]),
    ("ENG-P15A-ATC-021", "Unbalanced posting cannot be authorized", ["ENG-P14-02", "ENG-P15-03"]),
    ("ENG-P15A-ATC-022", "Unknown cost is not converted to zero", ["ENG-P14-02", "ENG-P15-03"]),
    ("ENG-P15A-ATC-023", "Idempotent committed retry does not duplicate acknowledgement or posting", ["ENG-P14-02"]),
    ("ENG-P15A-ATC-024", "Acknowledgement audit evidence is complete", ["ENG-P14-02"]),
    ("ENG-P15A-ATC-025", "Authorized cost completion invalidates affected projections", ["ENG-P14-02", "ENG-P15-03"]),
    # Financial completeness (26-35)
    ("ENG-P15A-ATC-026", "Incomplete COGS suppresses complete gross profit", ["ENG-P15-03"]),
    ("ENG-P15A-ATC-027", "Incomplete COGS suppresses complete gross margin", ["ENG-P15-03"]),
    ("ENG-P15A-ATC-028", "Unknown inventory cost suppresses unsupported complete valuation", ["ENG-P15-03"]),
    ("ENG-P15A-ATC-029", "Incomplete production allocation suppresses unsupported unit cost", ["ENG-P15-03", "ENG-P14-01"]),
    ("ENG-P15A-ATC-030", "Missing FX suppresses unsupported base-currency metrics", ["ENG-P15-03"]),
    ("ENG-P15A-ATC-031", "Widget and drilldown completeness agree", ["ENG-P15-03"]),
    ("ENG-P15A-ATC-032", "Memory preserves historical completeness evidence", ["ENG-P15-03"]),
    ("ENG-P15A-ATC-033", "Moment Story cannot invent missing profit", ["ENG-P15-03"]),
    ("ENG-P15A-ATC-034", "AI insight cannot invent missing costs", ["ENG-P15-03"]),
    ("ENG-P15A-ATC-035", "Company aggregation preserves completeness restrictions", ["ENG-P15-03"]),
    # GST (36-40)
    ("ENG-P15A-ATC-036", "Operational GST recording remains supported", ["REL-STAT-01"]),
    ("ENG-P15A-ATC-037", "Recorded input tax is not represented as verified ITC", ["REL-STAT-01"]),
    ("ENG-P15A-ATC-038", "Operational tax summaries do not claim statutory filing readiness", ["REL-STAT-01"]),
    ("ENG-P15A-ATC-039", "Unsupported registration mismatch is blocked", ["REL-STAT-01"]),
    ("ENG-P15A-ATC-040", "Statutory release gate remains open", ["REL-STAT-01"]),
    # API and outbox (41-50)
    ("ENG-P15A-ATC-041", "Business OpenAPI draft remains valid", ["ENG-P14-03"]),
    ("ENG-P15A-ATC-042", "Active OpenAPI remains unchanged during P1.5A", ["ENG-P14-03"]),
    ("ENG-P15A-ATC-043", "Canonical merge is documented as implementation pending", ["ENG-P14-03"]),
    ("ENG-P15A-ATC-044", "Business events use biz.v1.*", ["ENG-P14-04"]),
    ("ENG-P15A-ATC-045", "Shared dispatcher design preserves namespace routing", ["ENG-P14-04"]),
    ("ENG-P15A-ATC-046", "Duplicate event processing remains idempotent", ["ENG-P14-04"]),
    ("ENG-P15A-ATC-047", "Legacy Business events remain quarantined", ["ENG-P14-04"]),
    ("ENG-P15A-ATC-048", "Personal and Group workload compatibility preserved by contract", ["ENG-P14-04"]),
    ("ENG-P15A-ATC-049", "No dedicated Business queue is provisioned", ["ENG-P14-04"]),
    ("ENG-P15A-ATC-050", "Production backlog HOLD remains active", ["ENG-P14-04", "REL-STAT-01"]),
]

MANDATORY_ATC_TITLES = [t[1] for t in MANDATORY_ATC]


def dump(name: str, obj: object) -> None:
    (OUT / name).write_text(json.dumps(obj, indent=2) + "\n")


def header() -> dict:
    return {
        "schemaVersion": "1.0.0-draft",
        "baselineCommit": BASELINE,
        "baselineTag": TAG,
        "phase": PHASE,
        "approvalEvidence": "Product owner explicitly approved engineering decision dispositions",
        "approvalSession": APPROVAL_SESSION,
    }


def approved_decisions() -> list[dict]:
    """Canonical locked dispositions — all 8 original IDs preserved."""
    return [
        {
            "id": "ENG-P14-01",
            "topic": "Allocation residual rounding",
            "classification": "ENGINEERING",
            "source": "P1.3A",
            "approvedDisposition": "Deterministic largest-remainder in minor currency units with stable line-id tie-break; reverse persisted amounts via negation.",
            "supersededInterimRecommendation": "A — last eligible line (P1.4 interim)",
            "status": "APPROVED_ACTIVE",
            "canonicalPolicyRef": "registries/p15a/monetary-allocation-policy.json",
            "consolidates": ["ENG-P15-01"],
            "impactContracts": [
                "AllocateProductionCost",
                "journal allocation templates (ENG-P13-02)",
                "INT-P15-ATC-008",
                "INT-P15-ATC-009",
                "INT-P15-ATC-035",
                "source-drilldown reconciliationPolicy",
                "widgets FIN-OVERHEAD-ALLOC / MFG-BATCH-COST drilldowns",
            ],
            "acceptanceRefs": ["INT-P15-ATC-008", "INT-P15-ATC-009", "INT-P15-ATC-035"],
            "implementationStatus": "DESIGN_LOCKED — implementation tests required at P1.7+",
        },
        {
            "id": "ENG-P14-02",
            "topic": "UNKNOWN_COST release UX",
            "classification": "ENGINEERING_UX",
            "source": "P1.3A",
            "approvedDisposition": "Explicit UNKNOWN_COST acknowledgement on eligible command families; subject to posting integrity (COGS/profit remain suppressed).",
            "supersededInterimRecommendation": "A — warning-only release allowed (P1.4 interim)",
            "status": "APPROVED_ACTIVE",
            "canonicalPolicyRef": "registries/p15a/unknown-cost-acknowledgement-policy.json",
            "consolidates": ["ENG-P15-02"],
            "impactContracts": [
                "ReleaseAcceptedOutput",
                "AdjustStock",
                "DispatchGoods",
                "DispatchTransfer",
                "InitiateTransfer",
                "ReceiveTransfer",
                "ApproveOrReleaseProductionPlan",
                "warning-registry UNKNOWN_COST_ACK_REQUIRED",
                "error-registry ACKNOWLEDGEMENT_REQUIRED",
            ],
            "acceptanceRefs": ["INT-P15-ATC-006", "INT-P15-ATC-007"],
            "implementationStatus": "DESIGN_LOCKED — command payload ack field at implementation",
        },
        {
            "id": "REL-STAT-01",
            "topic": "India GST statutory release gate",
            "classification": "STATUTORY_RELEASE_GATE",
            "source": "ENG-P13-04",
            "approvedDisposition": "Retain GST statutory release gate; operational snapshots only until signed checklist.",
            "supersededInterimRecommendation": None,
            "status": "POLICY_APPROVED — STATUTORY_RELEASE_GATE_OPEN",
            "blocksProductionTaxClaims": True,
            "canonicalPolicyRef": "registries/p15a/release-gate-registry.json",
            "impactContracts": ["FIN-OUTPUT-TAX", "FIN-INPUT-TAX", "INT-P15-ATC-014", "TAX_INCOMPLETE warnings"],
            "acceptanceRefs": ["INT-P15-ATC-014"],
            "implementationStatus": "RELEASE_GATE — not a runtime feature flag bypass",
        },
        {
            "id": "ENG-P14-03",
            "topic": "OpenAPI merge strategy",
            "classification": "ENGINEERING",
            "approvedDisposition": "Merge /v1/biz into backend/typescript/openapi/momentra-v1.yaml at implementation; draft remains docs/business-rebuild/p1/registries/p14/openapi.biz.v1.draft.json until then.",
            "supersededInterimRecommendation": None,
            "status": "APPROVED — IMPLEMENTATION PENDING",
            "canonicalPolicyRef": "registries/p15a/implementation-decision-registry.json",
            "impactContracts": ["api-route-registry", "command/query OpenAPI refs", "client codegen"],
            "acceptanceRefs": [],
            "implementationStatus": "HOLD — do not merge active OpenAPI in P1.5A",
        },
        {
            "id": "ENG-P14-04",
            "topic": "Shared momentra-outbox initially",
            "classification": "ENGINEERING",
            "approvedDisposition": "Use shared momentra-outbox (backend/typescript/src/platform/queue/outbox-queue.ts, platform/events/outbox.ts, backend/workers/outbox-dispatcher); optional biz-* queues remain unprovisioned.",
            "supersededInterimRecommendation": None,
            "status": "APPROVED — IMPLEMENTATION PENDING — PRODUCTION HOLD RETAINED",
            "canonicalPolicyRef": "registries/p15a/implementation-decision-registry.json",
            "impactContracts": ["event-registry", "job-schemas", "worker-subscriptions", "SEC-P16 event security"],
            "acceptanceRefs": ["INT-P15-ATC-031", "INT-P15-ATC-032"],
            "implementationStatus": "HOLD — no new queue infra in design phases",
        },
        {
            "id": "ENG-P15-01",
            "topic": "Allocation residual rounding refinement",
            "classification": "ENGINEERING_ALIAS",
            "aliasOf": "ENG-P14-01",
            "approvedDisposition": "Consolidated into ENG-P14-01 largest-remainder policy.",
            "supersededInterimRecommendation": "Standalone refinement proposal (P1.5)",
            "status": "CONSOLIDATED_ALIAS — LOCKED",
            "relatesTo": "ENG-P14-01",
            "impactContracts": ["same as ENG-P14-01"],
            "acceptanceRefs": ["INT-P15-ATC-035"],
        },
        {
            "id": "ENG-P15-02",
            "topic": "UNKNOWN_COST acknowledgement refinement",
            "classification": "ENGINEERING_ALIAS",
            "aliasOf": "ENG-P14-02",
            "approvedDisposition": "Consolidated into ENG-P14-02 explicit acknowledgement policy.",
            "supersededInterimRecommendation": "Standalone refinement proposal (P1.5)",
            "status": "CONSOLIDATED_ALIAS — LOCKED",
            "relatesTo": "ENG-P14-02",
            "impactContracts": ["same as ENG-P14-02"],
            "acceptanceRefs": ["INT-P15-ATC-006", "INT-P15-ATC-007"],
        },
        {
            "id": "ENG-P15-03",
            "topic": "Incomplete costing invariant",
            "classification": "ENGINEERING_INVARIANT",
            "approvedDisposition": "Reaffirm existing completeness invariant: missing ≠ zero; incomplete COGS ≠ complete profit; no unbalanced journal from fabricated cost.",
            "supersededInterimRecommendation": "PROPOSED_NOT_APPROVED framing (P1.5)",
            "status": "EXISTING_INVARIANT_REAFFIRMED — LOCKED",
            "canonicalPolicyRef": "registries/p15a/financial-completeness-invariants.json",
            "impactContracts": [
                "FIN-COGS",
                "FIN-GROSS-PROFIT",
                "FIN-GROSS-MARGIN",
                "INV-VALUATION-*",
                "metric-completeness-registry",
                "INT-P15-ATC-006",
                "INT-P15-ATC-007",
                "INT-P15-ATC-039",
                "INT-P15-ATC-040",
            ],
            "acceptanceRefs": ["INT-P15-ATC-006", "INT-P15-ATC-007", "INT-P15-ATC-039", "INT-P15-ATC-040"],
        },
    ]


def open_engineering_for_p15(decisions: list[dict]) -> list[dict]:
    """Shape for registries/p15/open-engineering-decisions.json (history preserved)."""
    rows = []
    for d in decisions:
        row = {
            "id": d["id"],
            "topic": d["topic"],
            "classification": d["classification"],
            "question": d.get("question") or _legacy_question(d["id"]),
            "options": _legacy_options(d["id"]),
            "recommendation": d["approvedDisposition"],
            "approvedDisposition": d["approvedDisposition"],
            "supersededInterimRecommendation": d.get("supersededInterimRecommendation"),
            "status": d["status"],
            "productApprovalRequired": False,
            "source": d.get("source", "P1.5A"),
            "lockedByPhase": PHASE,
        }
        if d.get("aliasOf"):
            row["aliasOf"] = d["aliasOf"]
            row["relatesTo"] = d.get("relatesTo", d["aliasOf"])
        if d.get("blocksProductionTaxClaims"):
            row["blocksProductionTaxClaims"] = True
        if d.get("relatesTo") and "relatesTo" not in row:
            row["relatesTo"] = d["relatesTo"]
        rows.append(row)
    return rows


def _legacy_question(decision_id: str) -> str:
    return {
        "ENG-P14-01": "Last-line vs largest-remainder for ENG-P13-02 residual pennies?",
        "ENG-P14-02": "Hard acknowledge vs warning-only on UNKNOWN_COST release?",
        "REL-STAT-01": "Statutory reviewer checklist before production GST claims?",
        "ENG-P14-03": "Merge /v1/biz into momentra-v1.yaml at implementation?",
        "ENG-P14-04": "Shared momentra-outbox first vs provision optional queues day one?",
        "ENG-P15-01": "Prefer deterministic largest-remainder vs ENG-P14-01 last-line?",
        "ENG-P15-02": "Explicit acknowledge flag for eligible unknown-cost physical ops?",
        "ENG-P15-03": "Block fabricated profit / unbalanced journal when costing incomplete?",
    }.get(decision_id, "")


def _legacy_options(decision_id: str) -> list[str]:
    return {
        "ENG-P14-01": ["A: Last eligible line (superseded interim)", "B: Largest-remainder (APPROVED)"],
        "ENG-P14-02": ["A: Warning-only (superseded interim)", "B: Explicit acknowledge (APPROVED)"],
        "REL-STAT-01": ["Keep operational snapshots only until review (APPROVED)"],
        "ENG-P14-03": ["A: Merge with biz tags (APPROVED at impl)", "B: Sidecar indefinitely"],
        "ENG-P14-04": ["A: Shared first (APPROVED)", "B: Provision optional queues immediately"],
        "ENG-P15-01": ["Consolidated into ENG-P14-01"],
        "ENG-P15-02": ["Consolidated into ENG-P14-02"],
        "ENG-P15-03": ["A: Suppress profit metrics (REAFFIRMED)", "B: Estimate with disclosure (rejected)"],
    }.get(decision_id, [])


def monetary_allocation_policy() -> dict:
    return {
        **header(),
        "policyId": "MONETARY-ALLOC-LARGEST-REMAINDER",
        "engineeringDecisionIds": ["ENG-P14-01", "ENG-P15-01"],
        "algorithm": {
            "name": "largest_remainder",
            "currencySafe": True,
            "unit": "minor_currency_integer",
            "rounding": "allocate_in_minor_units_then_format_display",
            "tieBreak": "stable_ascending_allocation_line_id",
            "reversal": "negate_persisted_minor_unit_amounts",
            "conservation": "sum_allocated_minor_units_equals_total_minor_units",
        },
        "steps": [
            "Convert total and weights to integer minor units (INR: paise).",
            "Compute exact shares; floor each line to integer minor units.",
            "Distribute remaining minor units one at a time to lines with largest fractional remainder.",
            "On remainder tie, prefer lexicographically smallest stable lineId.",
            "Persist and reverse using signed minor-unit integers; display with scale 2.",
        ],
        "examples": [
            {
                "label": "INR 100.00 equal three-way split",
                "totalMinor": 10000,
                "weights": [{"lineId": "A", "weight": 1}, {"lineId": "B", "weight": 1}, {"lineId": "C", "weight": 1}],
                "allocatedDisplay": {"A": "33.34", "B": "33.33", "C": "33.33"},
                "allocatedMinor": {"A": 3334, "B": 3333, "C": 3333},
            }
        ],
        "commands": ["AllocateProductionCost"],
        "supersedes": "last_eligible_line_residual (ENG-P14-01 interim)",
    }


def unknown_cost_policy() -> dict:
    eligible = [
        "ReleaseAcceptedOutput",
        "AdjustStock",
        "DispatchGoods",
        "InitiateTransfer",
        "DispatchTransfer",
        "ReceiveTransfer",
        "ApproveOrReleaseProductionPlan",
    ]
    excluded_note = "Not every inventory command — e.g. ReceiveGoods, ReserveStock, RecordOpeningStock remain governed by ENG-P13-01 without mandatory UNKNOWN_COST ack unless policy extended."
    return {
        **header(),
        "policyId": "UNKNOWN-COST-ACK",
        "engineeringDecisionIds": ["ENG-P14-02", "ENG-P15-02"],
        "eligibleCommandFamilies": eligible,
        "excludedExamples": ["ReceiveGoods", "ReserveStock", "RecordOpeningStock", "CompleteHandover"],
        "excludedNote": excluded_note,
        "acknowledgement": {
            "type": "UnknownCostAcknowledgement",
            "requiredWhen": "command would commit physical/inventory effect with UNKNOWN_COST layers implicated",
            "payloadFields": {
                "unknownCostAck": {
                    "type": "object",
                    "required": ["ackId", "warningCode", "commandId", "acknowledgedAt", "actorId"],
                    "properties": {
                        "ackId": {"type": "string", "format": "uuid"},
                        "warningCode": {"const": "UNKNOWN_COST_ACK_REQUIRED"},
                        "commandId": {"type": "string"},
                        "acknowledgedAt": {"type": "string", "format": "date-time"},
                        "actorId": {"type": "string"},
                        "reason": {"type": "string", "maxLength": 500},
                    },
                }
            },
        },
        "forbiddenBypasses": [
            "ignoreWarnings=true",
            "silent_warning_only_without_ack",
            "stock_ownership_FIFO_tax_FX_approval_bypass",
            "unbalanced_journal_posting",
        ],
        "postingIntegrity": {
            "cogsProfit": "suppressed_when_UNKNOWN_COST",
            "zeroFabrication": "forbidden",
            "completeness": "INCOMPLETE_not_ZERO",
        },
        "warnings": ["UNKNOWN_COST_ACK_REQUIRED", "COST_INCOMPLETE"],
        "errors": ["ACKNOWLEDGEMENT_REQUIRED"],
        "supersedes": "warning_only_release (ENG-P14-02 interim)",
    }


def financial_completeness_invariants() -> dict:
    return {
        **header(),
        "invariantSetId": "FIN-COMPLETENESS-P15A",
        "engineeringDecisionId": "ENG-P15-03",
        "status": "REAFFIRMED_LOCKED",
        "invariants": [
            {
                "id": "INV-MISSING-NOT-ZERO",
                "rule": "Missing cost evidence yields INCOMPLETE/typed-null, never numeric zero substitution.",
                "metrics": ["FIN-COGS", "FIN-GROSS-PROFIT", "INV-VALUATION-OWNED"],
            },
            {
                "id": "INV-INCOMPLETE-COGS-NO-PROFIT",
                "rule": "When COGS completeness is INCOMPLETE, gross profit and margin cannot be COMPLETE.",
                "metrics": ["FIN-GROSS-PROFIT", "FIN-GROSS-MARGIN"],
            },
            {
                "id": "INV-NO-UNBALANCED-JOURNAL",
                "rule": "Journal templates must not post fabricated cost lines to force profit balance.",
                "templates": ["JT_COGS_FIFO", "production allocation templates"],
            },
            {
                "id": "INV-WIDGET-CONSISTENCY",
                "rule": "Widget EMPTY/INCOMPLETE states must align with ledger completeness keys.",
                "acceptanceRefs": ["INT-P15-ATC-039", "INT-P15-ATC-040"],
            },
        ],
    }


def release_gate_registry() -> dict:
    return {
        **header(),
        "gates": [
            {
                "gateId": "REL-STAT-01",
                "jurisdiction": "IN_GST",
                "status": "POLICY_APPROVED — STATUTORY_RELEASE_GATE_OPEN",
                "blocksProductionTaxClaims": True,
                "operationalAllowed": True,
                "checklistRequiredBeforeProductionClaims": True,
                "metricsAffected": ["FIN-OUTPUT-TAX", "FIN-INPUT-TAX"],
                "acceptanceRefs": ["INT-P15-ATC-014"],
            }
        ],
        "productionHold": True,
        "note": "Operational tax snapshots permitted; statutory ITC/output claims blocked until checklist signed.",
    }


def implementation_decision_registry() -> dict:
    return {
        **header(),
        "decisions": [
            {
                "id": "ENG-P14-03",
                "status": "APPROVED — IMPLEMENTATION PENDING",
                "canonicalOpenApi": "backend/typescript/openapi/momentra-v1.yaml",
                "draftOpenApi": "docs/business-rebuild/p1/registries/p14/openapi.biz.v1.draft.json",
                "activeMergeForbiddenInDesignPhases": True,
            },
            {
                "id": "ENG-P14-04",
                "status": "APPROVED — IMPLEMENTATION PENDING — PRODUCTION HOLD RETAINED",
                "sharedOutboxPath": "backend/typescript/src/platform/queue/outbox-queue.ts",
                "outboxEvents": "backend/typescript/src/platform/events/outbox.ts",
                "dispatcherWorker": "backend/workers/outbox-dispatcher",
                "optionalBizQueues": "unprovisioned_optional",
            },
        ],
    }


def decision_alias_map() -> dict:
    return {
        **header(),
        "aliases": [
            {"aliasId": "ENG-P15-01", "canonicalId": "ENG-P14-01", "relationship": "consolidates", "status": "LOCKED"},
            {"aliasId": "ENG-P15-02", "canonicalId": "ENG-P14-02", "relationship": "consolidates", "status": "LOCKED"},
            {"aliasId": "ENG-P15-03", "canonicalId": "ENG-P15-03", "relationship": "reaffirm_invariant", "status": "LOCKED"},
        ],
    }


def decision_contract_impact_map(decisions: list[dict]) -> dict:
    impacts = []
    cross = {
        "commands": sorted(
            {
                "AllocateProductionCost",
                "ReleaseAcceptedOutput",
                "AdjustStock",
                "DispatchGoods",
                "InitiateTransfer",
                "DispatchTransfer",
                "ReceiveTransfer",
                "ApproveOrReleaseProductionPlan",
            }
        ),
        "journalTemplates": ["ENG-P13-02 allocation templates", "JT_COGS_FIFO"],
        "apiEvents": ["biz.v1.* domain events", "OpenAPI /v1/biz (pending merge)"],
        "metrics": [
            "FIN-COGS",
            "FIN-GROSS-PROFIT",
            "FIN-GROSS-MARGIN",
            "FIN-OVERHEAD-ALLOC",
            "MFG-BATCH-COST",
            "INV-VALUATION-OWNED",
            "FIN-OUTPUT-TAX",
            "FIN-INPUT-TAX",
        ],
        "widgets": ["all read surfaces using affected metrics"],
        "projections": ["business.finance", "biz.inventory_availability", "business.pulse"],
    }
    for d in decisions:
        impacts.append(
            {
                "decisionId": d["id"],
                "status": d["status"],
                "impactContracts": d.get("impactContracts", []),
            }
        )
    return {**header(), "byDecision": impacts, "aggregateCrossImpact": cross}


def decision_acceptance_map() -> dict:
    mappings = []
    for atc_id, title, eng in MANDATORY_ATC:
        mappings.append(
            {
                "id": atc_id,
                "acceptanceContractId": atc_id,
                "title": title,
                "engineeringDecisionIds": eng,
                "status": "PROPOSED",
                "executed": False,
                "note": "Runtime acceptance remains NOT_EXECUTED; design locked in P1.5A",
            }
        )
    return {**header(), "mandatoryCount": 50, "mappings": mappings, "contracts": mappings}


def integrity_checks(decisions: list[dict], acceptance_map: dict) -> list[dict]:
    failures = []
    ids = [d["id"] for d in decisions]
    if len(ids) != len(set(ids)):
        failures.append({"check": "duplicate_decision_ids", "detail": ids})
    expected = {
        "ENG-P14-01",
        "ENG-P14-02",
        "ENG-P14-03",
        "ENG-P14-04",
        "REL-STAT-01",
        "ENG-P15-01",
        "ENG-P15-02",
        "ENG-P15-03",
    }
    if set(ids) != expected:
        failures.append({"check": "decision_id_set", "detail": {"missing": sorted(expected - set(ids)), "extra": sorted(set(ids) - expected)}})
    if len(acceptance_map["mappings"]) != 50:
        failures.append({"check": "mandatory_atc_count", "detail": len(acceptance_map["mappings"])})
    for d in decisions:
        if d.get("productApprovalRequired"):
            failures.append({"check": "unexpected_product_approval", "detail": d["id"]})
    scope_open = [d for d in decisions if "APPROVED" not in d["status"] and "LOCKED" not in d["status"] and "REAFFIRMED" not in d["status"]]
    if scope_open:
        failures.append({"check": "unlocked_in_scope", "detail": [d["id"] for d in scope_open]})
    return failures


def patch_warning_registry() -> None:
    path = REG / "warning-registry.json"
    data = json.loads(path.read_text())
    warnings = data.get("warnings", [])
    codes = {w["code"] for w in warnings}
    if "UNKNOWN_COST_ACK_REQUIRED" not in codes:
        warnings.append(
            {
                "code": "UNKNOWN_COST_ACK_REQUIRED",
                "blocking": True,
                "description": "UNKNOWN_COST physical/inventory commit requires explicit unknownCostAck; cannot bypass with ignoreWarnings",
                "engineeringDecisionIds": ["ENG-P14-02", "ENG-P15-02"],
                "pairedWarning": "COST_INCOMPLETE",
            }
        )
    for w in warnings:
        if w["code"] == "COST_INCOMPLETE":
            w["engineeringDecisionIds"] = ["ENG-P15-03", "ENG-P13-01"]
    data["warnings"] = warnings
    data["counts"] = {"total": len(warnings)}
    data["phase"] = PHASE
    path.write_text(json.dumps(data, indent=2) + "\n")


def patch_error_registry() -> None:
    path = REG / "error-registry.json"
    data = json.loads(path.read_text())
    errors = data.get("errors", [])
    codes = {e["code"] for e in errors}
    if "ACKNOWLEDGEMENT_REQUIRED" not in codes:
        errors.append(
            {
                "code": "ACKNOWLEDGEMENT_REQUIRED",
                "mapsToExisting": "VALIDATION_FAILED",
                "http": 400,
                "retryable": False,
                "reasonCode": "ACKNOWLEDGEMENT_REQUIRED",
                "engineeringDecisionIds": ["ENG-P14-02", "ENG-P15-02"],
                "detail": "Returned when UNKNOWN_COST_ACK_REQUIRED warning present without valid unknownCostAck payload",
            }
        )
    data["errors"] = errors
    data["counts"] = {"errors": len(errors)}
    data["note"] = "Logical codes use details.reasonCode when mapped onto existing ErrorCode enum until OpenAPI expansion (P1.5A: ACKNOWLEDGEMENT_REQUIRED)"
    data["phase"] = PHASE
    path.write_text(json.dumps(data, indent=2) + "\n")


def patch_metric_completeness() -> None:
    path = P15 / "metric-completeness-registry.json"
    data = json.loads(path.read_text())
    locked_note = "ENG-P15-03 reaffirmed locked (P1.5A)"
    for rule in data.get("rules", []):
        if rule["metricId"] in ("FIN-COGS", "FIN-GROSS-PROFIT", "FIN-GROSS-MARGIN", "FIN-OVERHEAD-ALLOC"):
            rule["engineeringDecisionLocked"] = "ENG-P15-03"
            rule["notes"] = locked_note
    data["phase"] = PHASE
    path.write_text(json.dumps(data, indent=2) + "\n")


def patch_intelligence_acceptance() -> None:
    path = P15 / "intelligence-acceptance-registry.json"
    data = json.loads(path.read_text())
    eng_notes = {
        "INT-P15-ATC-006": "ENG-P15-03 locked; ENG-P14-02 ack policy",
        "INT-P15-ATC-007": "ENG-P15-03 locked — incomplete COGS cannot yield complete gross profit",
        "INT-P15-ATC-008": "ENG-P14-01 largest-remainder allocation",
        "INT-P15-ATC-009": "ENG-P14-01 conservation + largest-remainder",
        "INT-P15-ATC-014": "REL-STAT-01 statutory gate",
        "INT-P15-ATC-035": "ENG-P14-01 widget drilldown reconciliation",
        "INT-P15-ATC-039": "ENG-P15-03 empty vs zero",
        "INT-P15-ATC-040": "ENG-P15-03 incomplete vs unavailable",
    }
    for c in data.get("contracts", []):
        if c["id"] in eng_notes:
            c["engineeringDecisionNote"] = eng_notes[c["id"]]
            c["designLockedBy"] = PHASE
    data["phase"] = PHASE
    path.write_text(json.dumps(data, indent=2) + "\n")


def sync_p15_open_engineering(rows: list[dict]) -> None:
    payload = {
        "schemaVersion": "1.0.0-draft",
        "phase": PHASE,
        "decisions": rows,
        "carriedForward": ["ENG-P14-01", "ENG-P14-02", "ENG-P14-03", "ENG-P14-04", "REL-STAT-01"],
        "lockedEngineeringDecisionCount": 8,
        "unresolvedEngineeringDecisions": 0,
    }
    (P15 / "open-engineering-decisions.json").write_text(json.dumps(payload, indent=2) + "\n")


def main() -> None:
    decisions = approved_decisions()
    p15_rows = open_engineering_for_p15(decisions)
    acceptance_map = decision_acceptance_map()
    failures = integrity_checks(decisions, acceptance_map)

    dump("approved-engineering-decisions.json", {**header(), "decisions": decisions})
    dump("decision-alias-map.json", decision_alias_map())
    dump("decision-contract-impact-map.json", decision_contract_impact_map(decisions))
    dump("monetary-allocation-policy.json", monetary_allocation_policy())
    dump("unknown-cost-acknowledgement-policy.json", unknown_cost_policy())
    dump("financial-completeness-invariants.json", financial_completeness_invariants())
    dump("release-gate-registry.json", release_gate_registry())
    dump("implementation-decision-registry.json", implementation_decision_registry())
    dump("decision-acceptance-map.json", acceptance_map)

    approval_required_scope = [d for d in decisions if d.get("productApprovalRequired")]
    counts = {
        "engineeringDecisionIds": len(decisions),
        "lockedEngineeringDecisions": len(decisions),
        "unresolvedEngineeringDecisionsInScope": 0,
        "approvalRequiredDecisionsInScope": len(approval_required_scope),
        "implementationPendingDecisions": 2,
        "statutoryReleaseGatesOpen": 1,
        "mandatoryAcceptanceMappings": len(acceptance_map["mappings"]),
        "registryArtifactsWritten": len(list(OUT.glob("*.json"))),
        "registryIntegrityFailures": len(failures),
        "crossImpactCommandFamilies": 8,
        "markdownFilesTarget": 13,
    }

    verdict = (
        "PASS — ENGINEERING DECISIONS LOCKED — READY FOR P1.6"
        if not failures and counts["approvalRequiredDecisionsInScope"] == 0
        else "FAIL — P1.5A INTEGRITY OR APPROVAL GAP"
    )

    dump("_p15a_counts.json", {**header(), "counts": counts, "verdict": verdict})
    dump("_p15a_integrity.json", {**header(), "failures": failures, "verdict": verdict})

    patch_warning_registry()
    patch_error_registry()
    patch_metric_completeness()
    patch_intelligence_acceptance()
    sync_p15_open_engineering(p15_rows)

    from render_p15a_markdown import main as render_md

    render_md(verdict=verdict, counts=counts, decisions=decisions, failures=failures)

    json_paths = sorted(p.relative_to(P1).as_posix() for p in OUT.glob("*.json"))
    md_paths = sorted(p.name for p in P1.glob("P1_5A_*.md"))
    changed = json_paths + [f"registries/warning-registry.json", f"registries/error-registry.json"]
    changed += [
        "registries/p15/open-engineering-decisions.json",
        "registries/p15/metric-completeness-registry.json",
        "registries/p15/intelligence-acceptance-registry.json",
    ]
    changed += md_paths

    summary = {
        "verdict": verdict,
        "baselineCommit": BASELINE,
        "baselineTag": TAG,
        "phase": PHASE,
        "exitMetrics": counts,
        "integrityFailureCount": len(failures),
        "approvalRequiredDecisionsInScope": approval_required_scope,
        "pathsChanged": sorted(set(changed)),
        "pathCounts": {
            "p15aRegistryJson": len(json_paths),
            "p15aMarkdown": len(md_paths),
            "totalChanged": len(set(changed)),
        },
        "secP16OutOfScope": ["SEC-P16-01", "SEC-P16-02", "SEC-P16-04"],
    }
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()