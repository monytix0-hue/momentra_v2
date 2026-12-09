#!/usr/bin/env python3
"""Render P1.7A-F closure markdown deliverables from registries/p17af."""
from __future__ import annotations

import json
from pathlib import Path

P1 = Path(__file__).resolve().parents[1]
OUT = P1 / "registries" / "p17af"
BASELINE = "7063dff8671734c70dfd16009b26a46626e46e36"
TAG = "business-rebuild-p0-complete"

REQUIRED = [
    "P1_7AF_APPROVED_FINAL_DECISIONS.md",
    "P1_7AF_OFFLINE_AUTHORIZATION_CONTRACT.md",
    "P1_7AF_AUTHORIZATION_CLASS_MATRIX.md",
    "P1_7AF_OFFLINE_EXPIRY_AND_RECOVERY.md",
    "P1_7AF_EMERGENCY_NOTIFICATION_GATING.md",
    "P1_7AF_LOCAL_STORAGE_ENGINEERING_SPIKE.md",
    "P1_7AF_REQUIREMENT_RECONCILIATION.md",
    "P1_7AF_ACCEPTANCE_RECONCILIATION.md",
    "P1_7AF_SECURITY_AND_AUDIT_RECONCILIATION.md",
    "P1_7AF_INVARIANT_RECONCILIATION.md",
    "P1_7AF_WORK_PACKAGE_RECONCILIATION.md",
    "P1_7AF_RELEASE_GATE_RECONCILIATION.md",
    "P1_7AF_P1_8_HANDOVER.md",
    "P1_7AF_EXIT_GATE.md",
]


def load(name: str) -> dict:
    return json.loads((OUT / name).read_text())


def md(name: str, body: str) -> None:
    (P1 / name).write_text(body.rstrip() + "\n")


def hdr(title: str, verdict: str) -> str:
    return (
        f"# {title}\n\n"
        f"**Baseline:** `{BASELINE}` / `{TAG}`  \n"
        f"**Phase:** P1.7A-F design-only closure — `runtimeTestsExecuted=0`.  \n"
        f"**Exit posture:** {verdict}\n\n"
        f"> Inputs preserved: `registries/p17a-closure/` and `registries/p17a/` diagnostics. "
        f"Deliverables in `registries/p17af/`.\n\n"
    )


def table(headers: list[str], rows: list[list], limit: int = 40) -> str:
    lines = ["| " + " | ".join(headers) + " |", "|" + "|".join(["---"] * len(headers)) + "|"]
    for r in rows[:limit]:
        lines.append("| " + " | ".join(str(c).replace("|", "\\|") for c in r) + " |")
    if len(rows) > limit:
        lines.append(f"\n*Showing {limit} of {len(rows)} — see `registries/p17af/`.*")
    return "\n".join(lines)


def main(verdict: str | None = None, counts: dict | None = None, failures: list | None = None) -> None:
    integrity = load("_p17af_integrity.json")
    verdict = verdict or integrity["verdict"]
    counts = counts or load("_p17af_counts.json")["counts"]
    failures = failures if failures is not None else integrity.get("failures", [])

    decisions = load("approved-final-decisions.json")["decisions"]
    classes = load("authorization-class-registry.json")["classes"]
    evidence = load("offline-authorization-evidence-schema.json")
    cmd_map = load("command-authorization-class-map.json")
    query_map = load("query-authorization-class-map.json")
    expiry = load("offline-expiry-behavior.json")
    eg_policy = load("emergency-notification-gating-policy.json")
    eg_sm = load("emergency-notification-state-machine.json")
    spike = load("local-storage-engineering-spike.json")
    req = load("requirement-reconciliation.json")
    acc = load("unified-acceptance-inventory.json")
    sec = load("security-audit-threat-reconciliation.json")
    inv = load("invariant-reconciliation.json")
    wp = load("work-package-reconciliation.json")
    rg = load("release-gate-reconciliation.json")

    dec_rows = [[d["id"], d.get("approvedOption") or d.get("status", ""), d["status"]] for d in decisions]
    md(
        "P1_7AF_APPROVED_FINAL_DECISIONS.md",
        hdr("P1.7A-F Approved Final Decisions", verdict)
        + "## Twelve locked decisions\n\n"
        + "Nine P1.7A EG/offline decisions preserved; three new closures in this phase (authz TTL Option C, EG notify Option B, storage spike deferred).\n\n"
        + table(["ID", "Option / disposition", "Status"], dec_rows)
        + "\n\nMachine-readable: `registries/p17af/approved-final-decisions.json`.\n",
    )

    md(
        "P1_7AF_OFFLINE_AUTHORIZATION_CONTRACT.md",
        hdr("P1.7A-F Offline Authorization Contract", verdict)
        + "## DEC-P17A-OFFLINE-AUTHZ-TTL (Option C)\n\n"
        + "Per-class **maxima** govern offline cache reads and queue submission. **Shortest class wins** when an operation spans "
        "multiple classes. Evidence is **server-issued** and is **not** an alternate authentication credential. "
        "TTL policy must **never** widen `ONLINE_REQUIRED` command eligibility to queueable.\n\n"
        + "### Evidence schema (derived)\n\n"
        + table(["Field", "Required"], [[f["name"], f.get("required")] for f in evidence["fields"]])
        + "\n\n```mermaid\nsequenceDiagram\n  participant C as Client\n  participant S as API\n  C->>S: Refresh offline authz evidence\n  S-->>C: Signed evidence + expiresAt\n  C->>C: Cache reads bounded by class TTL\n  C->>S: Sync queue commit\n  S->>S: Revalidate evidence + eligibility\n```\n",
    )

    class_rows = [[c["classId"], c["title"], c.get("maxTtlHours") or "ONLINE_ONLY", c["onlineOnly"]] for c in classes]
    cmd_rows = [[e["commandId"], e["eligibility"], e["authorizationClass"]] for e in cmd_map["entries"]]
    query_rows = [[e["queryId"], e["authorizationClass"]] for e in query_map["entries"]]
    md(
        "P1_7AF_AUTHORIZATION_CLASS_MATRIX.md",
        hdr("P1.7A-F Authorization Class Matrix", verdict)
        + "## Classes\n\n"
        + table(["Class", "Title", "Max TTL (h)", "Online only"], class_rows)
        + "\n\n## Commands (131)\n\n"
        + table(["Command", "Eligibility", "Auth class"], cmd_rows, limit=50)
        + "\n\n## Queries (99)\n\n"
        + table(["Query", "Auth class"], query_rows, limit=35)
        + "\n\nFull metric/widget/drilldown map: `metric-widget-drilldown-authorization-class-map.json` (464 entries).\n",
    )

    md(
        "P1_7AF_OFFLINE_EXPIRY_AND_RECOVERY.md",
        hdr("P1.7A-F Offline Expiry and Recovery", verdict)
        + "## Expiry behaviors\n\n"
        + table(["Phase", "Rule"], [[b["phase"], b["rule"]] for b in expiry["behaviors"]])
        + f"\n\n**Clock policy:** {expiry['clockSkewPolicy']}. **Multi-class:** {expiry['multiClassPolicy']}.\n\n"
        + "Reauthorization is required before server commit when evidence is stale; expired sensitive caches fail closed.\n",
    )

    md(
        "P1_7AF_EMERGENCY_NOTIFICATION_GATING.md",
        hdr("P1.7A-F Emergency Notification Gating", verdict)
        + "## DEC-P17A-EG-NOTIFY-GATING (Option B)\n\n"
        + f"**activationEnabled:** `{eg_policy['activationEnabled']}` — runtime EG activation remains disabled in design closure.\n\n"
        + "### Rules\n\n"
        + "\n".join(f"- {r}" for r in eg_policy["rules"])
        + "\n\n### Delivery state machine (derived)\n\n"
        + "```mermaid\nstateDiagram-v2\n  [*] --> PENDING\n  PENDING --> PROCESSING\n  PROCESSING --> DELIVERED\n  PROCESSING --> RETRY_WAIT\n  RETRY_WAIT --> PROCESSING\n  PROCESSING --> DELIVERY_FAILED\n  DELIVERY_FAILED --> ESCALATION_REQUIRED\n  DELIVERY_FAILED --> RETRY_WAIT\n```\n\n"
        + f"States: {', '.join(eg_sm['states'])}. Delivery state does not block termination.\n",
    )

    md(
        "P1_7AF_LOCAL_STORAGE_ENGINEERING_SPIKE.md",
        hdr("P1.7A-F Local Storage Engineering Spike", verdict)
        + "## ENG-P17A-LOCAL-STORAGE-TECH\n\n"
        + f"Status: **{spike['status']}**. `blocksOfflinePersistenceImpl={spike['blocksOfflinePersistenceImpl']}`; "
        f"`blocksArchitectureFreeze={spike['blocksArchitectureFreeze']}`.\n\n"
        + "### Candidates (not selected)\n\n"
        + "\n".join(f"- **{platform}:** {', '.join(opts)}" for platform, opts in spike["candidates"].items())
        + "\n\n### Acceptance criteria\n\n"
        + "\n".join(f"- {c}" for c in spike["acceptanceCriteria"])
        + "\n",
    )

    new_req_rows = [[r["requirementId"], r["title"], r["status"]] for r in req["newRequirements"]]
    md(
        "P1_7AF_REQUIREMENT_RECONCILIATION.md",
        hdr("P1.7A-F Requirement Reconciliation", verdict)
        + f"- Original denominator: **{req['originalRequirements']}**\n"
        + f"- Added prior P1.7A: **{req['addedPriorP17A']}**\n"
        + f"- Added P1.7A-F: **{req['addedP17AF']}**\n"
        + f"- **Total:** {req['totalRequirements']}\n"
        + f"- `REQ-SHARED-STATE-EMPTY`: **{req['reqSharedStateEmpty']}** (visual source gap preserved)\n"
        + f"- `REQ-SRC-RTL-NOORD`: **{req['reqRtlNoord']}**\n\n"
        + "## New requirements\n\n"
        + table(["ID", "Title", "Status"], new_req_rows)
        + "\n",
    )

    md(
        "P1_7AF_ACCEPTANCE_RECONCILIATION.md",
        hdr("P1.7A-F Acceptance Reconciliation", verdict)
        + f"| Metric | Count |\n| --- | --- |\n"
        + f"| Historical source (p17) | {acc['historicalSource652']} |\n"
        + f"| Historical canonical | {acc['historicalCanonical648']} |\n"
        + f"| True duplicate aliases | {acc['trueDuplicateAliases']} |\n"
        + f"| P1.7A offline (separate) | {acc['offlineAcceptance40']} |\n"
        + f"| P1.7A-F authz/notify (new) | {acc['newAuthzNotifyAcceptance20']} |\n"
        + f"| Title collisions deduped | {acc['titleCollisionsDeduped']} |\n"
        + f"| Expanded canonical unique | {acc['expandedCanonicalUnique']} |\n"
        + f"| Mandatory P1.6A | {acc['mandatoryP16A']} |\n"
        + f"| P1.6 contracts preserved | {acc['p16ContractsPreserved']} |\n\n"
        + "All acceptance contracts remain **NOT_EXECUTED** at design closure.\n\n"
        + "## New authz/notify scenarios\n\n"
        + table(
            ["ID", "Title"],
            [[s["acceptanceId"], s["title"]] for s in acc["inventory"] if s.get("segment") == "p17af_authz_notify"],
        )
        + "\n",
    )

    md(
        "P1_7AF_SECURITY_AND_AUDIT_RECONCILIATION.md",
        hdr("P1.7A-F Security and Audit Reconciliation", verdict)
        + f"Baseline audit event types: **{sec['baselineAuditEventTypes']}**. Baseline threat controls: **{sec['baselineThreatControls']}**. "
        + f"Final threat controls (with offline/EG subtypes): **{sec['finalThreatControls']}**.\n\n"
        + f"{sec['note']}\n\n"
        + table(
            ["Control", "Area", "Mitigation"],
            [[t["controlId"], t["area"], t["mitigation"][:70]] for t in sec["threats"] if t.get("introducedIn")],
            limit=10,
        )
        + "\n",
    )

    md(
        "P1_7AF_INVARIANT_RECONCILIATION.md",
        hdr("P1.7A-F Invariant Reconciliation", verdict)
        + f"Prior canonical invariants: **{inv['priorInvariantCount']}**. Final: **{inv['finalInvariantCount']}** "
        + f"(additions for bounded offline authz, notify atomicity, EG export dataset gate).\n\n"
        + table(
            ["ID", "Domain", "Title"],
            [[i["invariantId"], i["domain"], i["title"]] for i in inv["invariants"] if i.get("introducedIn")],
        )
        + "\n",
    )

    md(
        "P1_7AF_WORK_PACKAGE_RECONCILIATION.md",
        hdr("P1.7A-F Work Package Reconciliation", verdict)
        + f"Packages: {wp['priorPackageCount']} → **{wp['finalPackageCount']}** (adds `WP-OFF-STORAGE-SPIKE`). "
        + f"Edges: {wp['priorEdgeCount']} → **{wp['finalEdgeCount']}**. Cycles: **{wp['finalCycles']}**.\n\n"
        + "- `WP-OFF-STORAGE-SPIKE` depends on nothing heavy; `WP-OFF-02` / `WP-OFF-03` depend on spike.\n"
        + "- P2 foundation packages do **not** depend on library selection.\n"
        + "- `WP-EG-07` gated by notify decision; `activationEnabled=false`.\n\n"
        + "```mermaid\nflowchart TD\n  SPIKE[WP-OFF-STORAGE-SPIKE]\n  OFF2[WP-OFF-02 Local storage]\n  OFF3[WP-OFF-03 Queue persistence]\n  SPIKE --> OFF2\n  SPIKE --> OFF3\n```\n",
    )

    gate_rows = [[g["gateId"], g["status"], g.get("blockerClass", ""), g.get("passed", False)] for g in rg["gates"]]
    md(
        "P1_7AF_RELEASE_GATE_RECONCILIATION.md",
        hdr("P1.7A-F Release Gate Reconciliation", verdict)
        + f"Nine gates preserved from P1.7A closure; **none PASSED** by design documentation alone.\n\n"
        + f"**emergencyActivationEnabled:** `{rg['emergencyActivationEnabled']}`. **exportDatasets:** {rg['exportDatasets']}.\n\n"
        + table(["Gate", "Status", "Blocker class", "Passed"], gate_rows)
        + "\n",
    )

    md(
        "P1_7AF_P1_8_HANDOVER.md",
        hdr("P1.7A-F P1.8 Handover", verdict)
        + "## Ready for P1.8\n\n"
        + "- Product architecture decisions for offline authz TTL and EG notify gating are **locked** (implementation pending).\n"
        + "- ENG local storage selection remains a **deferred spike**; not an architecture-freeze blocker.\n"
        + "- EG runtime activation stays **disabled** (`activationEnabled=false`); export datasets **0**.\n"
        + "- Implementation should begin from `registries/p17af/` maps and `registries/p17a-closure/` offline contracts.\n"
        + "- Execute acceptance inventory (historical + offline + authz/notify) during P1.8/P11 verification — all NOT_EXECUTED.\n",
    )

    md(
        "P1_7AF_EXIT_GATE.md",
        hdr("P1.7A-F Exit Gate", verdict)
        + "## Verdict\n\n"
        + f"**{verdict}**\n\n"
        + f"Integrity failures: **{len(failures)}**. Unauthorized runtime changes: **0**.\n\n"
        + "### Exit criteria\n\n"
        + table(
            ["Criterion", "Met"],
            [[k, v] for k, v in integrity.get("exitCriteria", {}).items()],
        )
        + "\n\nMachine-readable counts: `registries/p17af/_p17af_counts.json`.\n",
    )

    missing = [f for f in REQUIRED if not (P1 / f).exists()]
    if missing:
        raise SystemExit(f"Missing markdown: {missing}")


if __name__ == "__main__":
    main()