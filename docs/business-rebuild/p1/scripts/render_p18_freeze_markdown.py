#!/usr/bin/env python3
"""Render P1.8 architecture freeze markdown deliverables from registries/p18-freeze."""
from __future__ import annotations

import json
from pathlib import Path

P1 = Path(__file__).resolve().parents[1]
FREEZE = P1 / "registries" / "p18-freeze"
BASELINE = "7063dff8671734c70dfd16009b26a46626e46e36"
TAG = "business-rebuild-p0-complete"
ARCH_VERSION = "momentra-business-v1-architecture"

REQUIRED = [
    "P1_8_MASTER_ARCHITECTURE.md",
    "P1_8_ARCHITECTURE_EXECUTIVE_SUMMARY.md",
    "P1_8_AUTHORITATIVE_SOURCE_MANIFEST.md",
    "P1_8_CANONICAL_REGISTRY_INDEX.md",
    "P1_8_APPROVED_DECISION_REGISTER.md",
    "P1_8_FINAL_COUNT_RECONCILIATION.md",
    "P1_8_FUNCTIONAL_ARCHITECTURE_FREEZE.md",
    "P1_8_COMMAND_ARCHITECTURE_FREEZE.md",
    "P1_8_DATABASE_ARCHITECTURE_FREEZE.md",
    "P1_8_API_ARCHITECTURE_FREEZE.md",
    "P1_8_EVENT_AND_WORKER_FREEZE.md",
    "P1_8_INTELLIGENCE_ARCHITECTURE_FREEZE.md",
    "P1_8_SECURITY_ARCHITECTURE_FREEZE.md",
    "P1_8_OFFLINE_ARCHITECTURE_FREEZE.md",
    "P1_8_EMERGENCY_GOVERNANCE_FREEZE.md",
    "P1_8_CLIENT_ARCHITECTURE_FREEZE.md",
    "P1_8_UNIFIED_TRACEABILITY_BASELINE.md",
    "P1_8_CANONICAL_INVARIANT_BASELINE.md",
    "P1_8_ACCEPTANCE_BASELINE.md",
    "P1_8_IMPLEMENTATION_ROADMAP.md",
    "P1_8_IMPLEMENTATION_DEPENDENCY_GRAPH.md",
    "P1_8_P2_FOUNDATION_HANDOVER.md",
    "P1_8_P2_DATABASE_MIGRATION_READINESS.md",
    "P1_8_P2_RUNTIME_INTEGRATION_READINESS.md",
    "P1_8_REGRESSION_BASELINE.md",
    "P1_8_RELEASE_READINESS_MATRIX.md",
    "P1_8_RISK_REGISTER.md",
    "P1_8_ARCHITECTURE_CHANGE_CONTROL.md",
    "P1_8_IMPLEMENTATION_AGENT_GUIDE.md",
    "P1_8_ARCHITECTURE_FREEZE_MANIFEST.md",
    "P1_8_EXIT_GATE.md",
]


def load(name: str) -> dict:
    return json.loads((FREEZE / name).read_text())


def md(name: str, body: str) -> None:
    (P1 / name).write_text(body.rstrip() + "\n")


def hdr(title: str, verdict: str) -> str:
    return (
        f"# {title}\n\n"
        f"**Architecture version:** `{ARCH_VERSION}`  \n"
        f"**Baseline:** `{BASELINE}` / `{TAG}`  \n"
        f"**Phase:** P1.8 design-only architecture freeze — `runtimeTestsExecuted=0`.  \n"
        f"**Design snapshot:** uncommitted working tree on branch `business-v4-clean`.  \n"
        f"**Exit posture:** {verdict}\n\n"
        f"> Canonical machine-readable contracts: `registries/p18-freeze/`. "
        f"Historical phase registries preserved under `registries/p17*`, `p16a`, `p15a`, etc.\n\n"
    )


def table(headers: list[str], rows: list[list], limit: int = 50) -> str:
    lines = ["| " + " | ".join(headers) + " |", "|" + "|".join(["---"] * len(headers)) + "|"]
    for r in rows[:limit]:
        lines.append("| " + " | ".join(str(c).replace("|", "\\|") for c in r) + " |")
    if len(rows) > limit:
        lines.append(f"\n*Showing {limit} of {len(rows)} — see freeze registries.*")
    return "\n".join(lines)


def mermaid_context() -> str:
    return """```mermaid
flowchart TB
  subgraph clients [Clients]
    AND[Android]
    IOS[iOS]
    WEB[Web invite shell]
  end
  subgraph api [API]
    BIZ["/v1/biz canonical"]
    LEG["/v1/business legacy quarantine"]
  end
  subgraph data [Postgres]
    BIZSCH["biz schema proposed"]
    OUTBOX[transactional outbox]
  end
  subgraph async [Workers]
    DISPATCH[outbox dispatcher]
    PROJ[projection workers]
  end
  clients --> BIZ
  BIZ --> BIZSCH
  BIZ --> OUTBOX
  OUTBOX --> DISPATCH
  DISPATCH --> PROJ
```
*DERIVED TECHNICAL — not an approved visual substitute.*
"""


def main(
    verdict: str | None = None,
    counts: dict | None = None,
    failures: list | None = None,
    manifest_sha: str | None = None,
) -> None:
    integrity = load("_p18_integrity.json")
    verdict = verdict or integrity["verdict"]
    counts = counts or load("_p18_counts.json")["counts"]
    failures = failures if failures is not None else integrity.get("failures", [])
    manifest = load("architecture-manifest.json")
    manifest_sha = manifest_sha or manifest.get("manifestSelfChecksumSha256", "")

    reg_index = load("canonical-registry-index.json")
    approved = load("approved-decision-register.json")
    count_recon = load("final-count-reconciliation.json")
    source_art = load("source-artifact-manifest.json")
    trace = load("traceability-index.json")
    inv = load("invariant-baseline.json")
    acc = load("acceptance-baseline.json")
    wp_idx = load("implementation-work-package-index.json")
    wp_graph = load("implementation-dependency-graph.json")
    p2 = load("p2-readiness-registry.json")
    deferred = load("deferred-engineering-dependencies.json")
    release = load("release-gate-registry.json")
    risks = load("architecture-risk-registry.json")
    change = load("architecture-change-control.json")
    freeze_val = load("freeze-validation-report.json")

    fam_rows = [[f["familyId"], f["layer"], f["authoritativePath"]] for f in reg_index["families"]]
    p2_rows = [[a["proposedFoundationId"], a["canonicalWorkPackageId"], a["title"]] for a in p2["foundationAliases"]]
    recon_rows = [[r["metric"], r.get("baseline"), r.get("final")] for r in count_recon["rows"]]
    gate_rows = [[g["gateId"], g.get("status"), g.get("blockerClass", "")] for g in release.get("gates", [])]
    risk_rows = [[r["riskId"], r["severity"], r["workPackage"]] for r in risks["risks"]]
    dec_rows = [[d["id"], d.get("approvedOption") or d.get("status"), d["status"]] for d in approved["sources"]["finalP17AF"]["decisions"]]

    md(
        "P1_8_MASTER_ARCHITECTURE.md",
        hdr("P1.8 Master Architecture", verdict)
        + "## Scope\n\n"
        "Momentra Business V1 architecture freeze consolidates approved product, command, persistence, API, event, "
        "intelligence, security, offline, and governance contracts into `momentra-business-v1-architecture`.\n\n"
        "## Nine layers (frozen by reference)\n\n"
        "1. Product — `registries/requirement-registry.json`, capabilities, surfaces\n"
        "2. Commands — `registries/command-registry.json` + offline eligibility in `p17a-closure/`\n"
        "3. Persistence — `registries/p13/` proposed DDL (not active migration)\n"
        "4. API — `registries/p14/api-route-registry.json` (65 routes incl. 1 legacy quarantine)\n"
        "5. Events/workers — `registries/p14/event-registry.json`, job types, scheduler\n"
        "6. Intelligence — metrics/widgets/drilldowns in `registries/p15/`\n"
        "7. Security — `registries/p16a/` + authorization maps in `p17af/`\n"
        "8. Offline — `p17a-closure/offline-*` + `p17af` authz TTL maps\n"
        "9. Verification — traceability `p17/`, acceptance `p17af/unified-acceptance-inventory.json`\n\n"
        "## Canonical five Moment types\n\n"
        "TRADING_DISTRIBUTION, MANUFACTURING, RETAIL_STORE, CLIENT_CAMPAIGN, OWN_BUSINESS_CAMPAIGN — "
        "no separate Restaurant/Consumer Service types; Retail order creation remains prohibited.\n\n"
        + mermaid_context(),
    )

    md(
        "P1_8_ARCHITECTURE_EXECUTIVE_SUMMARY.md",
        hdr("P1.8 Architecture Executive Summary", verdict)
        + "## Snapshot\n\n"
        + f"- Requirements: **{counts['requirements']}** (1 PARTIAL, 1 N/A with acceptance, **0** contract gaps)\n"
        + f"- Commands: **{counts['persistentCommands']}** persistent + **{counts['uiOnlyActions']}** UI-only (`RejectRetailOrderCreation`)\n"
        + f"- Work packages: **{counts['workPackages']}** / **{counts['dependencyEdges']}** edges / **{counts['dependencyCycles']}** cycles\n"
        + f"- Acceptance (unique expanded): **{counts['expandedUniqueAcceptance']}** — all `NOT_EXECUTED`\n"
        + f"- Approved cumulative decisions (active closure): **{counts['approvedDecisionsCumulative']}**\n"
        + f"- Release gates binding: **{counts['activeReleaseGates']}**\n"
        + f"- Emergency activation: **disabled**; export datasets **0**\n\n"
        "Architecture freeze **does not** authorize production deployment or P2 runtime implementation.\n",
    )

    asset_rows = [
        [a.get("relativePath"), a.get("verificationStatus"), (a.get("actualSha256") or "")[:16] + "…"]
        for a in source_art["assets"]
    ]
    md(
        "P1_8_AUTHORITATIVE_SOURCE_MANIFEST.md",
        hdr("P1.8 Authoritative Source Manifest", verdict)
        + "## Verified baseline assets (8/10)\n\n"
        + table(["Path", "Status", "SHA-256 prefix"], asset_rows)
        + "\n\n## Missing source dependencies (2)\n\n"
        "- Original architecture diagrams (`GAP-SRC-ARCH-DIAGRAMS`) — does **not** block architecture freeze\n"
        "- Approved shared empty-state HTML V1 (`GAP-SRC-EMPTY-STATES`) — blocks client visual implementation only\n\n"
        "Machine-readable: `registries/p18-freeze/source-artifact-manifest.json`.\n",
    )

    md(
        "P1_8_CANONICAL_REGISTRY_INDEX.md",
        hdr("P1.8 Canonical Registry Index", verdict)
        + "## Authoritative families\n\n"
        + table(["Family", "Layer", "Path"], fam_rows)
        + "\n\nChecksum rules: UTF-8 JSON, sorted keys, indent 2, trailing newline — "
        "`registries/p18-freeze/architecture-manifest.json` lists SHA-256 for indexed registries.\n",
    )

    md(
        "P1_8_APPROVED_DECISION_REGISTER.md",
        hdr("P1.8 Approved Decision Register", verdict)
        + "## Twelve active closure decisions (P1.7AF)\n\n"
        + table(["ID", "Option / disposition", "Status"], dec_rows)
        + "\n\n## Evidentiary registers (do not re-open without product change)\n\n"
        + "| Phase | Path | Count |\n|---|---|---|\n"
        + f"| P1.1A product | `registries/product-decisions.json` | {approved['sources']['productP11A']['decisionCount']} |\n"
        + f"| P1.3A engineering | `registries/p13/engineering-decisions.json` | {approved['sources']['engineeringP13A']['decisionCount']} |\n"
        + f"| P1.5A engineering | `registries/p15a/approved-engineering-decisions.json` | {approved['sources']['engineeringP15A']['decisionCount']} |\n"
        + f"| P1.6A security | `registries/p16a/approved-security-decisions.json` | {approved['sources']['securityP16A']['decisionCount']} |\n"
        + f"| P1.7A closure | `registries/p17a-closure/approved-decisions.json` | {approved['sources']['closureP17A']['decisionCount']} |\n"
        + f"| P1.7AF final | `registries/p17af/approved-final-decisions.json` | {approved['sources']['finalP17AF']['decisionCount']} |\n",
    )

    md(
        "P1_8_FINAL_COUNT_RECONCILIATION.md",
        hdr("P1.8 Final Count Reconciliation", verdict)
        + "## Derived final counts (baseline → final)\n\n"
        + table(["Metric", "Baseline", "Final"], recon_rows)
        + "\n\nPartial: `REQ-SHARED-STATE-EMPTY`. N/A: `REQ-SRC-RTL-NOORD` (with acceptance). Contract gaps: **0**.\n"
        + "\nRegistry: `registries/p18-freeze/final-count-reconciliation.json`.\n",
    )

    md(
        "P1_8_FUNCTIONAL_ARCHITECTURE_FREEZE.md",
        hdr("P1.8 Functional Architecture Freeze", verdict)
        + f"Capabilities **{counts['capabilities']}**, surfaces **{counts['surfaces']}**, requirements **{counts['requirements']}**. "
        "Company Workspace, five Moment types, Pulse/Moments/Life/Memory surfaces per approved HTML/DOCX sources. "
        "Shared application states: `registries/p17a-closure/shared-state-registry.json`.\n",
    )

    md(
        "P1_8_COMMAND_ARCHITECTURE_FREEZE.md",
        hdr("P1.8 Command Architecture Freeze", verdict)
        + f"**131** commands — **{counts['persistentCommands']}** persistent, **{counts['uiOnlyActions']}** UI-only N/A. "
        "Offline: 76 queueable + 10 dependency + 7 draft + 37 online = 130 persistent coverage. "
        "Registry: `registries/command-registry.json`; eligibility: `p17a-closure/offline-command-eligibility.json`.\n",
    )

    md(
        "P1_8_DATABASE_ARCHITECTURE_FREEZE.md",
        hdr("P1.8 Database Architecture Freeze", verdict)
        + f"**{counts['proposedTables']}** proposed tables, **{counts['relationships']}** relationships, "
        f"**{counts['constraints']}** constraints, **{counts['indexes']}** indexes in `registries/p13/`. "
        "Isolated `biz` namespace; no migration execution in P1.8; **V103 forbidden**. "
        "Proposed DDL outside active migration discovery until P2.2 authorization.\n",
    )

    md(
        "P1_8_API_ARCHITECTURE_FREEZE.md",
        hdr("P1.8 API Architecture Freeze", verdict)
        + f"**{counts['apiRoutesTotal']}** routes (**{counts['apiOperations']}** biz + **1** legacy quarantine). "
        "Canonical `/v1/biz` typed command path; OpenAPI merge deferred to implementation. "
        "No active Business route registration at runtime baseline.\n",
    )

    md(
        "P1_8_EVENT_AND_WORKER_FREEZE.md",
        hdr("P1.8 Event and Worker Freeze", verdict)
        + f"**{counts['domainEvents']}** domain events, **{counts['jobTypes']}** job types, "
        f"**{counts['schedulerDefinitions']}** scheduler jobs. Shared `momentra-outbox`; production verification "
        "remains gate `REL-PROD-HOLD-01`. No worker/queue activation in P1.8.\n",
    )

    md(
        "P1_8_INTELLIGENCE_ARCHITECTURE_FREEZE.md",
        hdr("P1.8 Intelligence Architecture Freeze", verdict)
        + f"**{counts['metrics']}** metrics, **{counts['widgets']}** widgets, **{counts['sourceDrilldowns']}** drilldowns. "
        "Permission-aware aggregation; no AI authoritative postings. Registry bundle: `registries/p15/`.\n",
    )

    md(
        "P1_8_SECURITY_ARCHITECTURE_FREEZE.md",
        hdr("P1.8 Security Architecture Freeze", verdict)
        + f"**{counts['permissions']}** canonical permissions; **{counts['emergencyPermissions']}** emergency permissions proposed. "
        "**{counts['auditEventTypes']}** audit event types; **{counts['threatScenariosFinal']}** threat controls after reconciliation. "
        "RLS deferred; application-layer authorization per P1.6A.\n",
    )

    md(
        "P1_8_OFFLINE_ARCHITECTURE_FREEZE.md",
        hdr("P1.8 Offline Architecture Freeze", verdict)
        + "Full durable queue approved (`DEC-P17A-OFFLINE-V1`). Per-class TTL Option C in `p17af` maps. "
        + f"ENG storage spike deferred — blocks `WP-OFF-02`/`WP-OFF-03` only. "
        "Contracts: `registries/p17a-closure/offline-*` + `p17af/command-authorization-class-map.json`.\n",
    )

    md(
        "P1_8_EMERGENCY_GOVERNANCE_FREEZE.md",
        hdr("P1.8 Emergency Governance Freeze", verdict)
        + "**activationEnabled=false**; export datasets **0**. SEC-P16A-* policies locked; notify gating Option B (`DEC-P17A-EG-NOTIFY-GATING`). "
        "Architecture approval ≠ feature activation.\n",
    )

    md(
        "P1_8_CLIENT_ARCHITECTURE_FREEZE.md",
        hdr("P1.8 Client Architecture Freeze", verdict)
        + "Cross-platform Android/iOS/Web Company Workspace shell; capability-driven actions; offline queue UX contracts in "
        "`p17a-closure/offline-acceptance-registry.json`. Visual SOURCE_GAP does not block architecture freeze.\n",
    )

    md(
        "P1_8_UNIFIED_TRACEABILITY_BASELINE.md",
        hdr("P1.8 Unified Traceability Baseline", verdict)
        + f"**{trace['nodeCount']}** nodes, **{trace['edgeCount']}** edges — `registries/p17/traceability-*`. "
        "Authorization overlay: `p18-freeze/traceability-index.json`. Retail order prohibition preserved as negative requirement.\n",
    )

    md(
        "P1_8_CANONICAL_INVARIANT_BASELINE.md",
        hdr("P1.8 Canonical Invariant Baseline", verdict)
        + f"**{inv['finalCount']}** canonical invariants (from 58 prior). Reconciliation: "
        "`registries/p17af/invariant-reconciliation.json`. Financial/inventory minima enforced in freeze validation.\n",
    )

    md(
        "P1_8_ACCEPTANCE_BASELINE.md",
        hdr("P1.8 Acceptance Baseline", verdict)
        + f"Historical source **{acc['historicalSourceAcceptance']}**, canonical **{acc['historicalCanonicalAcceptance']}**, "
        f"expanded unique **{acc['expandedCanonicalUnique']}** (+40 offline, +20 authz/notify). "
        f"P1.6 **{acc['p16ContractsPreserved']}** preserved; P1.6A mandatory **{acc['mandatoryP16A']}**. "
        "**All NOT_EXECUTED** — static registry integrity only in P1.8.\n",
    )

    md(
        "P1_8_IMPLEMENTATION_ROADMAP.md",
        hdr("P1.8 Implementation Roadmap", verdict)
        + f"Phases P2–P11 (**{counts['implementationPhases']}** phases), **{counts['workPackages']}** packages. "
        "Sequence: `registries/p17/implementation-phase-map.json`; authoritative package bodies: "
        "`p17af/work-package-reconciliation.json`.\n",
    )

    md(
        "P1_8_IMPLEMENTATION_DEPENDENCY_GRAPH.md",
        hdr("P1.8 Implementation Dependency Graph", verdict)
        + f"**{wp_graph['edgeCount']}** edges, **{len(wp_graph['cycles'])}** cycles.\n\n"
        + "```mermaid\nflowchart LR\n"
        + "  P21[WP-P2.1] --> P22[WP-P2.2] --> P23[WP-P2.3] --> P24[WP-P2.4]\n"
        + "  P24 --> P25[WP-P2.5] --> P26[WP-P2.6] --> P27[WP-P2.7]\n"
        + "  P27 --> P28[WP-P2.8] --> P29[WP-P2.9] --> P210[WP-P2.10]\n"
        + "```\n*DERIVED TECHNICAL — P2 critical path.*\n",
    )

    md(
        "P1_8_P2_FOUNDATION_HANDOVER.md",
        hdr("P1.8 P2 Foundation Handover", verdict)
        + "## P2.1–P2.10 ↔ canonical WP IDs\n\n"
        + table(["Proposed", "Canonical WP", "Title"], p2_rows)
        + "\n\nEntry: **WP-P2.1**; exit gate: **WP-P2.10**. "
        + p2["authorization"]
        + "\n\nBlocked offline persistence packages: `WP-OFF-02`, `WP-OFF-03` (storage spike only).\n",
    )

    mig = freeze_val["migrationReadiness"]
    md(
        "P1_8_P2_DATABASE_MIGRATION_READINESS.md",
        hdr("P1.8 P2 Database Migration Readiness", verdict)
        + f"Inspect only: `{mig['migrateScript']}` — buckets `{mig['migrationRoot']}`. "
        f"**{mig['v030Policy']}**. **{mig['v103Policy']}**. "
        "No migration files created in P1.8. Assign additive `biz` DDL to **WP-P2.2** after P2 authorization.\n",
    )

    md(
        "P1_8_P2_RUNTIME_INTEGRATION_READINESS.md",
        hdr("P1.8 P2 Runtime Integration Readiness", verdict)
        + "Reuse verified platform kit: `backend/typescript/src/platform/`, auth middleware, pg pool, command patterns in "
        "`src/modules/*` — **no runtime edits in P1.8**. Business module isolation targets **WP-P2.1**; legacy `/v1/business/*` quarantined.\n",
    )

    md(
        "P1_8_REGRESSION_BASELINE.md",
        hdr("P1.8 Regression Baseline", verdict)
        + "## Historical P0 Personal failures (not re-run)\n\n"
        + "Last verified: **3** Personal failures / **47** pass on scoped Personal+Group (50 tests) on shared DB — "
        "see `docs/business-rebuild/P0_B_REGRESSION_REPORT.md`. Group remained green. "
        "P2.10 must compare against this baseline without attributing new failures to pre-existing.\n",
    )

    md(
        "P1_8_RELEASE_READINESS_MATRIX.md",
        hdr("P1.8 Release Readiness Matrix", verdict)
        + "| Readiness surface | Freeze status |\n|---|---|\n"
        + "| Architecture freeze | **" + ("PASS" if not failures else "BLOCKED") + "** |\n"
        + "| P2 implementation | Ready to **request** authorization |\n"
        + "| Offline persistence impl | Blocked on storage spike |\n"
        + "| Client visual impl | Blocked on SOURCE_GAP |\n"
        + "| Emergency activation | Disabled (`activationEnabled=false`) |\n"
        + "| Production deployment | **Not ready** — gates open |\n\n"
        + "### Active release gates\n\n"
        + table(["Gate", "Status", "Class"], gate_rows),
    )

    md(
        "P1_8_RISK_REGISTER.md",
        hdr("P1.8 Risk Register", verdict)
        + table(["Risk", "Severity", "Work package"], risk_rows, limit=20)
        + "\n\nMachine-readable: `registries/p18-freeze/architecture-risk-registry.json`.\n",
    )

    md(
        "P1_8_ARCHITECTURE_CHANGE_CONTROL.md",
        hdr("P1.8 Architecture Change Control", verdict)
        + "Post-freeze categories: editorial, clarification, engineering, product, security/accounting — see "
        "`registries/p18-freeze/architecture-change-control.json`. "
        "Deviation template path recorded; manifest version bump rules per category.\n",
    )

    md(
        "P1_8_IMPLEMENTATION_AGENT_GUIDE.md",
        hdr("P1.8 Implementation Agent Guide", verdict)
        + "## Cursor / Claude Code agents\n\n"
        "1. Read `registries/p18-freeze/architecture-manifest.json` and assigned work package from `implementation-work-package-index.json`.\n"
        "2. Load only referenced canonical registries from `canonical-registry-index.json`.\n"
        "3. Verify dependency edges in `implementation-dependency-graph.json` before coding.\n"
        "4. Preserve runtime boundary at baseline SHA; **no** unauthorized migrations, **no** V103, **no** route registration without P2 auth.\n"
        "5. Record deviations via architecture change control; stop on contradictions.\n"
        "6. Add acceptance evidence — do not mark NOT_EXECUTED contracts as passed without tests.\n",
    )

    md(
        "P1_8_ARCHITECTURE_FREEZE_MANIFEST.md",
        hdr("P1.8 Architecture Freeze Manifest", verdict)
        + f"**Version:** `{ARCH_VERSION}`  \n"
        f"**Manifest SHA-256:** `{manifest_sha}`  \n"
        f"**Path:** `docs/business-rebuild/p1/registries/p18-freeze/architecture-manifest.json`  \n\n"
        "Suggested tag after authorized commit: `business-v1-architecture-freeze` (not created in P1.8).\n",
    )

    unrelated_note = ""
    if freeze_val.get("unrelatedUserChanges"):
        unrelated_note = (
            f"\n\n## Unrelated user changes preserved ({len(freeze_val['unrelatedUserChanges'])} apk-related lines)\n\n"
            "Listed in `freeze-validation-report.json` — excluded from proposed freeze commit.\n"
        )

    md(
        "P1_8_EXIT_GATE.md",
        hdr("P1.8 Exit Gate", verdict)
        + "## Criteria\n\n"
        + "| Check | Result |\n|---|---|\n"
        + f"| Registry integrity failures | **{len(failures)}** |\n"
        + f"| Architecture-blocking product decisions | **{counts['remainingArchitectureBlockingDecisions']}** |\n"
        + f"| Dependency cycles | **{counts['dependencyCycles']}** |\n"
        + f"| Unauthorized runtime changes (frds/, backend/src) | **{counts['unauthorizedRuntimeChanges']}** |\n"
        + f"| P2 foundation packages ready | **{counts['p2ReadyWorkPackages']}** |\n\n"
        + f"## Verdict\n\n**{verdict}**\n\n"
        + ("PASS permits **requesting** P2 implementation authorization; it does **not** authorize runtime implementation.\n" if "PASS — ARCHITECTURE" in verdict else "")
        + unrelated_note,
    )

    missing = [p for p in REQUIRED if not (P1 / p).is_file()]
    if missing:
        raise SystemExit(f"Missing markdown deliverables: {missing}")


if __name__ == "__main__":
    main()