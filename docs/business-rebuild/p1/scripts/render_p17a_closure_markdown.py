#!/usr/bin/env python3
"""Render P1.7A closure markdown deliverables (§42) from registries/p17a-closure."""
from __future__ import annotations

import json
from pathlib import Path

P1 = Path(__file__).resolve().parents[1]
OUT = P1 / "registries" / "p17a-closure"
BASELINE = "7063dff8671734c70dfd16009b26a46626e46e36"
TAG = "business-rebuild-p0-complete"

REQUIRED = [
    "P1_7A_APPROVED_FINAL_DECISIONS.md",
    "P1_7A_OFFLINE_ARCHITECTURE.md",
    "P1_7A_OFFLINE_COMMAND_ELIGIBILITY.md",
    "P1_7A_OFFLINE_COMMAND_ENVELOPE.md",
    "P1_7A_OFFLINE_LOCAL_PERSISTENCE.md",
    "P1_7A_OFFLINE_QUEUE_STATE_MACHINE.md",
    "P1_7A_OFFLINE_SYNCHRONIZATION_CONTRACT.md",
    "P1_7A_OFFLINE_DEPENDENCY_CONTRACT.md",
    "P1_7A_OFFLINE_FINANCIAL_INTEGRITY.md",
    "P1_7A_OFFLINE_INVENTORY_INTEGRITY.md",
    "P1_7A_OFFLINE_CONFLICT_RESOLUTION.md",
    "P1_7A_OFFLINE_APPROVAL_CONTRACT.md",
    "P1_7A_OFFLINE_SECURITY_CONTRACT.md",
    "P1_7A_OFFLINE_CLIENT_UX_CONTRACT.md",
    "P1_7A_OFFLINE_ACCEPTANCE_CONTRACTS.md",
    "P1_7A_EMERGENCY_ACCESS_GOVERNANCE.md",
    "P1_7A_EMERGENCY_CONSENT_AND_AUTHORIZATION.md",
    "P1_7A_EMERGENCY_EXPIRY_AND_REVOCATION.md",
    "P1_7A_EMERGENCY_EXPORT_CONTRACT.md",
    "P1_7A_EMERGENCY_NOTIFICATION_AND_REVIEW.md",
    "P1_7A_EMERGENCY_AUDIT_RETENTION.md",
    "P1_7A_REQUIREMENT_CLOSURE_MATRIX.md",
    "P1_7A_SHARED_APPLICATION_STATE_CONTRACT.md",
    "P1_7A_DRAFT_LIFECYCLE_CONTRACT.md",
    "P1_7A_COUNT_RECONCILIATION_FINAL.md",
    "P1_7A_SECURITY_RECONCILIATION_FINAL.md",
    "P1_7A_CANONICAL_INVARIANT_REGISTRY.md",
    "P1_7A_UNIFIED_ACCEPTANCE_RECONCILIATION.md",
    "P1_7A_SOURCE_DEPENDENCY_REGISTER.md",
    "P1_7A_IMPLEMENTATION_WORK_PACKAGES.md",
    "P1_7A_IMPLEMENTATION_DEPENDENCY_GRAPH.md",
    "P1_7A_RELEASE_GATE_REGISTER.md",
    "P1_7A_ARCHITECTURE_CHANGE_LOG.md",
    "P1_7A_OPEN_DECISIONS.md",
    "P1_7A_P1_8_HANDOVER.md",
    "P1_7A_EXIT_GATE.md",
]

DIAGNOSTIC_DOCS = {
    "P1_7A_COUNT_RECONCILIATION_REPORT.md",
    "P1_7A_REQUIRED_DECISIONS.md",
}


def load(name: str) -> dict:
    return json.loads((OUT / name).read_text())


def md(name: str, body: str) -> None:
    path = P1 / name
    if name in DIAGNOSTIC_DOCS:
        return
    path.write_text(body.rstrip() + "\n")


def hdr(title: str, verdict: str) -> str:
    return (
        f"# {title}\n\n"
        f"**Baseline:** `{BASELINE}` / `{TAG}`  \n"
        f"**Phase:** P1.7A design-only closure — `runtimeTestsExecuted=0`.  \n"
        f"**Exit posture:** {verdict}\n\n"
        f"> Diagnostic artifacts under `registries/p17a/` and matching `*DIAGNOSTIC*` / `*AUDIT*` / `*REPORT*` "
        f"markdown are preserved; this document is the closure namespace deliverable.\n\n"
    )


def table(headers: list[str], rows: list[list], limit: int = 35) -> str:
    lines = ["| " + " | ".join(headers) + " |", "|" + "|".join(["---"] * len(headers)) + "|"]
    for r in rows[:limit]:
        lines.append("| " + " | ".join(str(c).replace("|", "\\|") for c in r) + " |")
    if len(rows) > limit:
        lines.append(f"\n*Showing {limit} of {len(rows)} — see `registries/p17a-closure/`.*")
    return "\n".join(lines)


def main(verdict: str | None = None, counts: dict | None = None, failures: list | None = None) -> None:
    integrity = load("_p17a_closure_integrity.json")
    verdict = verdict or integrity["verdict"]
    counts = counts or load("_p17a_closure_counts.json")["counts"]
    failures = failures if failures is not None else integrity.get("failures", [])

    decisions = load("approved-decisions.json")["decisions"]
    elig = load("offline-command-eligibility.json")
    envelope = load("offline-command-envelope.json")
    sm = load("offline-queue-state-machine.json")
    conflicts = load("offline-conflict-registry.json")
    off_acc = load("offline-acceptance-registry.json")
    emerg = load("emergency-access-policy.json")
    closure = load("requirement-closure-map.json")
    inv = load("canonical-invariant-registry.json")
    wp = load("implementation-work-package-registry.json")
    dep = load("implementation-dependency-graph.json")
    rg = load("release-gate-registry.json")
    open_dec = load("open-decision-registry.json")

    dec_rows = [[d["id"], d.get("approvedOption") or d.get("approvedDisposition", ""), d["status"]] for d in decisions]
    md(
        "P1_7A_APPROVED_FINAL_DECISIONS.md",
        hdr("P1.7A Approved Final Decisions", verdict)
        + "## Locked decisions (2026-12-09)\n\n"
        + table(["ID", "Disposition", "Status"], dec_rows)
        + "\n\nMachine-readable: `registries/p17a-closure/approved-decisions.json`.\n",
    )

    md(
        "P1_7A_OFFLINE_ARCHITECTURE.md",
        hdr("P1.7A Offline Architecture", verdict)
        + "## Shared offline command architecture\n\n"
        + "DEC-P17A-OFFLINE-V1 (Option C) authorizes a **durable offline command queue** on Android, iOS, and Web. "
        + "Local storage is never authoritative for finance or inventory; synchronization uses the canonical `runCommand` processor.\n\n"
        + "### DERIVED TECHNICAL — not approved original designs\n\n"
        + "```mermaid\nflowchart LR\n  subgraph client [Client]\n    UI[Surfaces]\n    Cache[Encrypted cache]\n    Queue[Durable queue]\n  end\n  subgraph sync [Sync engine]\n    Deps[Dependency order]\n    Retry[Backoff + reauth]\n  end\n  subgraph server [Server]\n    RC[runCommand]\n    AuthZ[Authorization]\n    Appr[Approvals]\n  end\n  UI --> Queue\n  Queue --> Deps --> Retry --> RC\n  RC --> AuthZ --> Appr\n```\n\n"
        + f"Commands classified: {elig['commandCount']} total — see eligibility registry.\n",
    )

    elig_rows = [[c["commandId"], c["eligibility"], c.get("justification", "")[:80]] for c in elig["commands"]]
    md(
        "P1_7A_OFFLINE_COMMAND_ELIGIBILITY.md",
        hdr("P1.7A Offline Command Eligibility", verdict)
        + "## Counts by eligibility\n\n"
        + table(["Category", "Count"], [[k, v] for k, v in sorted(elig["countsByEligibility"].items())])
        + "\n\n## Full registry\n\n"
        + table(["Command", "Eligibility", "Justification"], elig_rows, limit=50)
        + "\n\nRetail: `CreateCustomerOrder` / `CreateSupplierOrder` remain online-required. "
        + "`RejectRetailOrderCreation` is NOT_APPLICABLE (ui_only).\n",
    )

    field_rows = [[f["name"], f.get("required"), f.get("description", "")] for f in envelope["fields"]]
    md(
        "P1_7A_OFFLINE_COMMAND_ENVELOPE.md",
        hdr("P1.7A Offline Command Envelope", verdict)
        + "Extends canonical command contracts — no second posting API.\n\n"
        + table(["Field", "Required", "Description"], field_rows),
    )

    md(
        "P1_7A_OFFLINE_LOCAL_PERSISTENCE.md",
        hdr("P1.7A Offline Local Persistence", verdict)
        + "Engineering candidates: Android Room, iOS SQLite/SwiftData, Web IndexedDB (see ENG-P17A-LOCAL-STORAGE-TECH).\n\n"
        + "User-scoped encryption, company partitioning, schema versioning, quota/eviction, and secure logout behaviors are mandatory.\n",
    )

    md(
        "P1_7A_OFFLINE_QUEUE_STATE_MACHINE.md",
        hdr("P1.7A Offline Queue State Machine", verdict)
        + "States: " + ", ".join(sm["states"]) + ".\n\n"
        + table(
            ["From", "To", "Trigger", "Terminal"],
            [[t["from"], t["to"], t["trigger"], t.get("terminal")] for t in sm["transitions"]],
        ),
    )

    for stub, body in [
        ("P1_7A_OFFLINE_SYNCHRONIZATION_CONTRACT.md", "Reauth on reconnect; bounded backoff; partial sync; uses runCommand."),
        ("P1_7A_OFFLINE_DEPENDENCY_CONTRACT.md", "Topological sync; cycle detection; temp ID mapping; parent rejection blocks children."),
        ("P1_7A_OFFLINE_FINANCIAL_INTEGRITY.md", "Provisional previews only; tax/FX snapshots immutable; no fabricated profit."),
        ("P1_7A_OFFLINE_INVENTORY_INTEGRITY.md", "Stock version checks; no negative stock; AdjustStock requires version evidence."),
        ("P1_7A_OFFLINE_CONFLICT_RESOLUTION.md", f"{conflicts['conflictCount']} canonical conflict categories — no last-write-wins on finance/stock."),
        ("P1_7A_OFFLINE_APPROVAL_CONTRACT.md", "Approval-required commands may queue; decisions remain online-only."),
        ("P1_7A_OFFLINE_SECURITY_CONTRACT.md", "Encrypted queue; tamper resistance; offline authz TTL open (DEC-P17A-OFFLINE-AUTHZ-TTL)."),
        ("P1_7A_OFFLINE_CLIENT_UX_CONTRACT.md", "Shared sync UX across five Moment types; provisional totals labeled."),
    ]:
        md(stub, hdr(stub.replace(".md", "").replace("_", " "), verdict) + body + "\n")

    acc_rows = [[s["acceptanceId"], s["title"], s["status"]] for s in off_acc["scenarios"]]
    md(
        "P1_7A_OFFLINE_ACCEPTANCE_CONTRACTS.md",
        hdr("P1.7A Offline Acceptance Contracts", verdict)
        + table(["ID", "Scenario", "Status"], acc_rows, limit=40)
        + "\n\nAll scenarios remain PROPOSED / NOT_EXECUTED.\n",
    )

    md(
        "P1_7A_EMERGENCY_ACCESS_GOVERNANCE.md",
        hdr("P1.7A Emergency Access Governance", verdict)
        + f"**activationEnabled:** `{emerg.get('activationEnabled', False)}` — runtime remains disabled.\n\n"
        + "### DERIVED TECHNICAL — not approved original designs\n\n"
        + "```mermaid\nstateDiagram-v2\n  [*] --> Requested\n  Requested --> Authorized: independent platform auth\n  Authorized --> Active: Company Admin consent + Owner notify\n  Active --> Expired: 120m max\n  Active --> Revoked\n  Expired --> [*]\n  Revoked --> [*]\n```\n\n"
        + "SEC-P16A-EG-* sub-policies are APPROVED_LOCKED at P1.7A; p16a originals preserved.\n",
    )

    for name, section in [
        ("P1_7A_EMERGENCY_CONSENT_AND_AUTHORIZATION.md", "Company Admin consent plus independent platform authorization (SEC-P16A-EG-CONSENT)."),
        ("P1_7A_EMERGENCY_EXPIRY_AND_REVOCATION.md", "Maximum 120 minutes; no auto-renew (SEC-P16A-EG-DURATION)."),
        ("P1_7A_EMERGENCY_EXPORT_CONTRACT.md", "Explicit redacted allowlist per authorization; datasets PROPOSED/disabled (SEC-P16A-EG-EXPORT)."),
        ("P1_7A_EMERGENCY_NOTIFICATION_AND_REVIEW.md", "Owner notified at activation and termination; independent review within 24h."),
        ("P1_7A_EMERGENCY_AUDIT_RETENTION.md", "24-month retention subject to legal/privacy gate REL-EG-RETENTION-Legal-01."),
    ]:
        md(name, hdr(name.replace(".md", "").replace("_", " "), verdict) + section + "\n")

    closure_rows = [
        [c["requirementId"], c["priorStatus"], c["closureStatus"], str(c.get("decisionIds", ""))[:60]]
        for c in closure["closures"]
    ]
    md(
        "P1_7A_REQUIREMENT_CLOSURE_MATRIX.md",
        hdr("P1.7A Requirement Closure Matrix", verdict)
        + f"Original denomination: **{closure['originalRequirementDenom']}**; expanded total: **{closure['totalRequirementsExpanded']}**.\n\n"
        + table(["Requirement", "Prior", "Closure", "Decisions"], closure_rows, limit=45),
    )

    md(
        "P1_7A_SHARED_APPLICATION_STATE_CONTRACT.md",
        hdr("P1.7A Shared Application State Contract", verdict)
        + "Orthogonal dimensions: offline, stale, incomplete, approval-pending may coexist; REQ-SHARED-STATE-EMPTY remains PARTIALLY_COVERED (visual SOURCE_GAP).\n",
    )
    md(
        "P1_7A_DRAFT_LIFECYCLE_CONTRACT.md",
        hdr("P1.7A Draft Lifecycle Contract", verdict)
        + "Separates local draft, server draft, queued command, and committed record — drafts do not expire into deletion of queued financial commands.\n",
    )
    md(
        "P1_7A_COUNT_RECONCILIATION_FINAL.md",
        hdr("P1.7A Count Reconciliation (Final)", verdict)
        + "Preserves diagnostic explanations in `P1_7A_COUNT_RECONCILIATION_REPORT.md`; closure adds offline/EG artifacts only.\n",
    )
    md(
        "P1_7A_SECURITY_RECONCILIATION_FINAL.md",
        hdr("P1.7A Security Reconciliation (Final)", verdict)
        + "All P1.6/P1.6A controls preserved; emergency activation remains disabled pending gates.\n",
    )

    inv_rows = [[i["invariantId"], i["domain"], i["title"]] for i in inv["invariants"]]
    md(
        "P1_7A_CANONICAL_INVARIANT_REGISTRY.md",
        hdr("P1.7A Canonical Invariant Registry", verdict)
        + f"Expanded from six P1.7 families to **{inv['invariantCount']}** testable invariants.\n\n"
        + table(["ID", "Domain", "Title"], inv_rows, limit=40),
    )

    md(
        "P1_7A_UNIFIED_ACCEPTANCE_RECONCILIATION.md",
        hdr("P1.7A Unified Acceptance Reconciliation", verdict)
        + f"Canonical acceptance count references P1.7 unified registry ({counts['canonicalAcceptanceContracts']} UNI-ATC); "
        + f"offline adds {counts['offlineAcceptanceContracts']} PROPOSED OFF-ATC scenarios.\n",
    )
    md(
        "P1_7A_SOURCE_DEPENDENCY_REGISTER.md",
        hdr("P1.7A Source Dependency Register", verdict)
        + "Visual SOURCE_GAPs retained: architecture diagrams NOT_SUPPLIED; shared empty-states HTML NOT_SUPPLIED.\n",
    )

    wp_rows = [[p["id"], p["phase"], p["title"]] for p in wp["packages"]]
    md(
        "P1_7A_IMPLEMENTATION_WORK_PACKAGES.md",
        hdr("P1.7A Implementation Work Packages", verdict)
        + f"**{wp['packageCount']}** packages including OFF-* and EG-* workstreams.\n\n"
        + table(["ID", "Phase", "Title"], wp_rows, limit=50),
    )

    md(
        "P1_7A_IMPLEMENTATION_DEPENDENCY_GRAPH.md",
        hdr("P1.7A Implementation Dependency Graph", verdict)
        + f"**{dep['edgeCount']}** edges; **{len(dep['cycles'])}** cycles detected (must be 0).\n\n"
        + "### DERIVED TECHNICAL — not approved original designs\n\n"
        + "```mermaid\nflowchart TB\n  P2[WP-P2.* foundation] --> P3[WP-P3.* finance]\n  P2 --> P4[WP-P4.* inventory]\n  P3 --> P5[Industry packs]\n  P4 --> P5\n  P2 --> OFF[WP-OFF-* offline]\n  P3 --> OFF\n  P4 --> OFF\n  P2 --> EG[WP-EG-* emergency]\n  OFF --> P11[WP-P11.* release]\n  EG --> P11\n```\n",
    )

    gate_rows = [[g["gateId"], g.get("title", ""), g.get("status", "")] for g in rg["gates"]]
    md(
        "P1_7A_RELEASE_GATE_REGISTER.md",
        hdr("P1.7A Release Gate Register", verdict)
        + "Preserves REL-STAT-01, REL-PROD-HOLD-01, ENG-P14-04 dependency.\n\n"
        + table(["Gate", "Title", "Status"], gate_rows),
    )

    md(
        "P1_7A_ARCHITECTURE_CHANGE_LOG.md",
        hdr("P1.7A Architecture Change Log", verdict)
        + "- DEC-P17A-OFFLINE-V1 supersedes interim offline draft/read-only policies.\n"
        + "- SEC-P16A-EG-* moved from fail-closed to APPROVED_LOCKED in closure namespace.\n"
        + "- Diagnostic p17a registries unchanged.\n",
    )

    od_rows = [
        [
            d["id"],
            d.get("recommendation", "")[:50],
            d["blocksArchitectureFreeze"],
            d["blocksImplementation"],
            d["blocksProduction"],
        ]
        for d in open_dec["decisions"]
    ]
    md(
        "P1_7A_OPEN_DECISIONS.md",
        hdr("P1.7A Open Decisions", verdict)
        + table(["ID", "Recommendation", "Blocks freeze", "Blocks impl", "Blocks prod"], od_rows),
    )

    md(
        "P1_7A_P1_8_HANDOVER.md",
        hdr("P1.7A → P1.8 Handover", verdict)
        + "P1.8 may proceed only after open architecture decisions and release gates are explicitly accepted. "
        + "Do not implement runtime routes or emergency activation from this closure alone.\n",
    )

    md(
        "P1_7A_EXIT_GATE.md",
        hdr("P1.7A Exit Gate", verdict)
        + f"## Verdict\n\n**{verdict}**\n\n"
        + f"Integrity failures: **{len(failures)}**. Unauthorized runtime changes: **{counts['unauthorizedRuntimeChanges']}**.\n\n"
        + "Blocking gaps: offline authz TTL, EG notify gating, legal/privacy retention review, empty-states HTML, EG activation disabled.\n",
    )

    missing = [f for f in REQUIRED if not (P1 / f).exists()]
    if missing:
        raise SystemExit(f"Missing closure markdown: {missing}")


if __name__ == "__main__":
    main()