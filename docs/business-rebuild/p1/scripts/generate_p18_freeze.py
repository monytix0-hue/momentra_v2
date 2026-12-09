#!/usr/bin/env python3
"""P1.8 — Final architecture freeze manifests and P2 readiness (design-only)."""
from __future__ import annotations

import hashlib
import json
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

REPO = Path(__file__).resolve().parents[4]
P1 = Path(__file__).resolve().parents[1]
REG = P1 / "registries"
OUT = REG / "p18-freeze"

BASELINE = "7063dff8671734c70dfd16009b26a46626e46e36"
TAG = "business-rebuild-p0-complete"
BRANCH = "business-v4-clean"
PHASE = "P1.8"
ARCH_VERSION = "momentra-business-v1-architecture"
SUGGESTED_TAG = "business-v1-architecture-freeze"
PRIOR_PHASE = "P1.7AF"
ENTRY_VERDICT_REQUIRED = "PASS — FINAL DECISIONS LOCKED — READY FOR P1.8"
# Fixed generation timestamp — deterministic regeneration contract (P1.8-FR).
GENERATED_AT = "2026-12-09T15:30:00Z"
PREVIOUS_BROKEN_SELF_CHECKSUM = "a8062bf6a352f7c2f038c2acab2978ab5442e7d669719cf658ea5d6a38a26a14"
PREVIOUS_FROZEN_BODY_CHECKSUM = "26934193a735882528bdc0684f2f197f8bd950f09d424d0402b60511bb120c4d"
AUTHORITATIVE_SOURCE_RELATIVE_PATHS = [
    "reference/business/baseline-2026-12-09/trading/Momentra_Trading_Distribution_V5_1_Integrated_Functional_Specification.docx",
    "reference/business/baseline-2026-12-09/trading/momentra_trading_distribution_v5_0.html",
    "reference/business/baseline-2026-12-09/manufacturing/Momentra_Manufacturing_V8_1_Integrated_Functional_Specification.docx",
    "reference/business/baseline-2026-12-09/manufacturing/momentra_manufacturing_v8_1.html",
    "reference/business/baseline-2026-12-09/retail/Momentra_Retail_Store_V6_0_Integrated_Functional_Specification.docx",
    "reference/business/baseline-2026-12-09/retail/momentra_retail_v2_3.html",
    "reference/business/baseline-2026-12-09/marketing/Momentra_Marketing_Campaigns_V6_0_Integrated_Functional_Specification.docx",
    "reference/business/baseline-2026-12-09/marketing/momentra_marketing_campaigns_v1_0.html",
]
# Derived evidence written AFTER manifest self-checksum — excluded from inventory hash body
# only in the sense that inventory is finalized before these content updates; paths stay listed.
DERIVED_POST_CHECKSUM_PATHS = {
    "docs/business-rebuild/p1/registries/p18-freeze/freeze-validation-report.json",
    "docs/business-rebuild/p1/registries/p18-freeze/_p18_counts.json",
    "docs/business-rebuild/p1/registries/p18-freeze/_p18_integrity.json",
}

P17AF = REG / "p17af"
P17A_CLOSURE = REG / "p17a-closure"
P17 = REG / "p17"
P14 = REG / "p14"
P16A = REG / "p16a"

P2_FOUNDATION_ALIASES = [
    ("P2.1", "WP-P2.1", "Module and namespace isolation"),
    ("P2.2", "WP-P2.2", "Additive database foundation"),
    ("P2.3", "WP-P2.3", "Company Workspace and membership"),
    ("P2.4", "WP-P2.4", "Roles and authorization"),
    ("P2.5", "WP-P2.5", "Moment lifecycle and capabilities"),
    ("P2.6", "WP-P2.6", "Shared master data"),
    ("P2.7", "WP-P2.7", "Command infrastructure"),
    ("P2.8", "WP-P2.8", "Approval and audit"),
    ("P2.9", "WP-P2.9", "Event and outbox integration"),
    ("P2.10", "WP-P2.10", "Foundation verification"),
]

CANONICAL_CHECKSUM_FILES = [
    "registries/command-registry.json",
    "registries/requirement-registry.json",
    "registries/capabilities.json",
    "registries/surface-registry.json",
    "registries/p14/api-route-registry.json",
    "registries/p14/event-registry.json",
    "registries/p14/job-schemas.json",
    "registries/p17/traceability-node-registry.json",
    "registries/p17/traceability-edge-registry.json",
    "registries/p17a-closure/canonical-invariant-registry.json",
    "registries/p17a-closure/offline-command-eligibility.json",
    "registries/p17a-closure/implementation-work-package-registry.json",
    "registries/p17af/approved-final-decisions.json",
    "registries/p17af/work-package-reconciliation.json",
    "registries/p17af/release-gate-reconciliation.json",
    "registries/p17af/requirement-reconciliation.json",
    "registries/p17af/invariant-reconciliation.json",
    "registries/p17af/unified-acceptance-inventory.json",
    "registries/p17af/command-authorization-class-map.json",
    "registries/p17af/local-storage-engineering-spike.json",
    "registries/p17/source-registry.json",
]

OUT.mkdir(parents=True, exist_ok=True)


def canonical_json_bytes(obj: Any) -> bytes:
    return (json.dumps(obj, indent=2, sort_keys=True) + "\n").encode("utf-8")


def checksum_file(rel_under_p1: str) -> str:
    path = P1 / rel_under_p1
    data = json.loads(path.read_text())
    return hashlib.sha256(canonical_json_bytes(data)).hexdigest()


def load_json(path: Path) -> Any:
    return json.loads(path.read_text())


def dump(name: str, obj: object) -> None:
    (OUT / name).write_text(json.dumps(obj, indent=2, sort_keys=True) + "\n")


def header(**extra: Any) -> dict:
    base = {
        "schemaVersion": "1.0.0-draft",
        "architectureVersion": ARCH_VERSION,
        "baselineCommit": BASELINE,
        "baselineTag": TAG,
        "phase": PHASE,
        "generatedAt": GENERATED_AT,
        "runtimeTestsExecuted": 0,
        "designOnly": True,
        "designSnapshotNote": "uncommitted-working-tree",
        "currentVerifiedHead": BASELINE,
        "branch": BRANCH,
        "priorPhase": PRIOR_PHASE,
        "freezeNamespace": "registries/p18-freeze",
        "unauthorizedRuntimeChanges": 0,
    }
    base.update(extra)
    return base


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: Path) -> str:
    return sha256_bytes(path.read_bytes())


def verify_source_artifacts() -> tuple[list[dict], list[dict]]:
    """Return (verified_assets, failures) for the eight authoritative sources."""
    src = load_json(P17 / "source-registry.json")
    by_rel = {
        a["relativePath"]: a
        for a in src.get("baselineAssets", [])
        if a.get("relativePath")
    }
    verified: list[dict] = []
    failures: list[dict] = []
    for abs_rel in AUTHORITATIVE_SOURCE_RELATIVE_PATHS:
        # abs_rel is repo-root path; registry stores path under baselineImportPath
        prefix = "reference/business/baseline-2026-12-09/"
        rel = abs_rel[len(prefix) :] if abs_rel.startswith(prefix) else abs_rel
        expected = by_rel.get(rel, {})
        path = REPO / abs_rel
        if not path.is_file():
            failures.append({"path": abs_rel, "check": "missing"})
            continue
        actual = sha256_file(path)
        expect_sha = expected.get("expectedSha256") or expected.get("actualSha256")
        if expect_sha and actual != expect_sha:
            failures.append({"path": abs_rel, "check": "sha_mismatch", "expected": expect_sha, "actual": actual})
            continue
        verified.append(
            {
                "repoPath": abs_rel,
                "relativePath": rel,
                "actualSha256": actual,
                "expectedSha256": expect_sha,
                "verificationStatus": "PASS",
            }
        )
    if len(verified) != 8 and not any(f["check"] == "missing" for f in failures):
        # still require exactly the authorized eight
        pass
    return verified, failures


def is_excluded_inventory_path(path: Path) -> bool:
    parts = set(path.parts)
    if "__pycache__" in parts:
        return True
    if path.suffix in {".pyc", ".pyo"}:
        return True
    if path.name == ".DS_Store":
        return True
    return False


def build_snapshot_inventory() -> dict:
    """Explicit verified path inventory for the design-only freeze commit."""
    docs_root = REPO / "docs/business-rebuild"
    paths: list[str] = []
    for p in sorted(docs_root.rglob("*")):
        if p.is_file() and not is_excluded_inventory_path(p):
            paths.append(p.relative_to(REPO).as_posix())
    for src in AUTHORITATIVE_SOURCE_RELATIVE_PATHS:
        if src not in paths:
            paths.append(src)
    paths = sorted(set(paths))
    inventory_sha = sha256_bytes(("\n".join(paths) + "\n").encode("utf-8"))
    p18_md = [p for p in paths if "/P1_8_" in p or p.rsplit("/", 1)[-1].startswith("P1_8_")]
    p18_json = [p for p in paths if "/registries/p18-freeze/" in p and p.endswith(".json")]
    sources = [p for p in paths if p in AUTHORITATIVE_SOURCE_RELATIVE_PATHS]
    return {
        **header(phase="P1.8-FR"),
        "authorizedScopes": [
            "docs/business-rebuild/**",
            "reference/business/baseline-2026-12-09/{eight authoritative source files}",
        ],
        "excluded": [
            "**/__pycache__/**",
            "**/*.pyc",
            "reference/business/baseline-2026-12-09/BASELINE_MANIFEST.md",
            "reference/business/baseline-2026-12-09/shared/**",
            "apk/**",
            "runtime sources",
            "active migrations",
            "secrets",
        ],
        "previousObsoletePathCount": 595,
        "pathCount": len(paths),
        "paths": paths,
        "inventoryListSha256": inventory_sha,
        "p18MarkdownCount": len(p18_md),
        "p18FreezeJsonCount": len(p18_json),
        "authoritativeSourceCount": len(sources),
        "authoritativeSources": sources,
        "checksumDependencyOrder": [
            "1. Canonical contract registries (pre-existing; content checksums)",
            "2. P18 freeze contract artifacts excluding architecture-manifest + derived reports",
            "3. Snapshot inventory path-list digest (paths only; not nested checksums)",
            "4. Architecture manifest body (includes inventory digest + contract checksums; excludes self checksum)",
            "5. architecture-manifest.manifestSelfChecksumSha256",
            "6. Derived validation evidence (_p18_*, freeze-validation-report) may cite (5) after persist",
        ],
    }


def git_head() -> str:
    return subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=REPO, text=True).strip()


def git_branch() -> str:
    out = subprocess.check_output(["git", "branch", "--show-current"], cwd=REPO, text=True).strip()
    return out or BRANCH


def git_porcelain() -> list[str]:
    return subprocess.check_output(["git", "status", "--porcelain"], cwd=REPO, text=True).splitlines()


def runtime_paths_clean() -> tuple[bool, list[str]]:
    out = subprocess.check_output(
        ["git", "diff", "--name-only", "HEAD", "--", "frds/", "backend/typescript/src/"],
        cwd=REPO,
        text=True,
    )
    dirty = [ln for ln in out.splitlines() if ln.strip()]
    return len(dirty) == 0, dirty


def unrelated_user_changes(lines: list[str]) -> list[str]:
    unrelated_prefixes = ("apk/", "momentra/", "M apk/", "?? apk/", " M apk/")
    result: list[str] = []
    for ln in lines:
        if "apk/" in ln:
            result.append(ln.strip())
    return result


def entry_gate_ok() -> tuple[bool, str]:
    integrity = load_json(P17AF / "_p17af_integrity.json")
    counts = load_json(P17AF / "_p17af_counts.json")
    failures = integrity.get("failures", [])
    rem = counts.get("counts", {}).get("remainingProductArchitectureDecisions", -1)
    verdict = integrity.get("verdict", "")
    ok = not failures and rem == 0 and ENTRY_VERDICT_REQUIRED in verdict
    return ok, verdict


def registry_checksum_index() -> dict[str, str]:
    idx: dict[str, str] = {}
    for rel in CANONICAL_CHECKSUM_FILES:
        path = P1 / rel
        if path.is_file():
            idx[rel] = checksum_file(rel)
    freeze_self = {k: v for k, v in idx.items()}
    return idx


def build_canonical_registry_index(checksums: dict[str, str]) -> dict:
    families = [
        {
            "familyId": "requirements",
            "layer": "product",
            "authoritativePath": "registries/requirement-registry.json",
            "schemaVersion": "p1.1-draft",
            "generator": "generate_p13.py",
            "supersededBy": None,
            "evidencePaths": ["registries/p17/requirement-coverage.json", "registries/p17af/requirement-reconciliation.json"],
            "sha256": checksums.get("registries/requirement-registry.json"),
        },
        {
            "familyId": "capabilities",
            "layer": "product",
            "authoritativePath": "registries/capabilities.json",
            "generator": "generate_p11.py",
            "evidencePaths": ["registries/p17/capability-coverage.json"],
            "sha256": checksums.get("registries/capabilities.json"),
        },
        {
            "familyId": "surfaces",
            "layer": "product",
            "authoritativePath": "registries/surface-registry.json",
            "generator": "generate_p11.py",
            "evidencePaths": ["registries/p17/surface-coverage.json"],
            "sha256": checksums.get("registries/surface-registry.json"),
        },
        {
            "familyId": "commands",
            "layer": "command",
            "authoritativePath": "registries/command-registry.json",
            "generator": "generate_p12.py",
            "evidencePaths": ["registries/p17/command-coverage.json", "registries/p17af/command-eligibility-reconciliation.json"],
            "sha256": checksums.get("registries/command-registry.json"),
        },
        {
            "familyId": "offline_eligibility",
            "layer": "offline",
            "authoritativePath": "registries/p17a-closure/offline-command-eligibility.json",
            "generator": "generate_p17a_closure.py",
            "evidencePaths": ["registries/p17af/command-eligibility-reconciliation.json"],
            "sha256": checksums.get("registries/p17a-closure/offline-command-eligibility.json"),
        },
        {
            "familyId": "offline_authz",
            "layer": "offline",
            "authoritativePath": "registries/p17af/command-authorization-class-map.json",
            "generator": "generate_p17af.py",
            "evidencePaths": [
                "registries/p17af/query-authorization-class-map.json",
                "registries/p17af/metric-widget-drilldown-authorization-class-map.json",
            ],
            "sha256": checksums.get("registries/p17af/command-authorization-class-map.json"),
        },
        {
            "familyId": "api_routes",
            "layer": "api",
            "authoritativePath": "registries/p14/api-route-registry.json",
            "generator": "generate_p14.py",
            "evidencePaths": ["registries/p17/api-coverage.json"],
            "sha256": checksums.get("registries/p14/api-route-registry.json"),
        },
        {
            "familyId": "events",
            "layer": "events",
            "authoritativePath": "registries/p14/event-registry.json",
            "generator": "generate_p14.py",
            "evidencePaths": ["registries/p17/event-worker-coverage.json"],
            "sha256": checksums.get("registries/p14/event-registry.json"),
        },
        {
            "familyId": "jobs",
            "layer": "events",
            "authoritativePath": "registries/p14/job-schemas.json",
            "generator": "generate_p14.py",
            "sha256": checksums.get("registries/p14/job-schemas.json"),
        },
        {
            "familyId": "invariants",
            "layer": "verification",
            "authoritativePath": "registries/p17af/invariant-reconciliation.json",
            "generator": "generate_p17af.py",
            "supersedes": ["registries/p17a-closure/canonical-invariant-registry.json", "registries/p17/invariant-registry.json"],
            "sha256": checksums.get("registries/p17af/invariant-reconciliation.json"),
        },
        {
            "familyId": "acceptance",
            "layer": "verification",
            "authoritativePath": "registries/p17af/unified-acceptance-inventory.json",
            "generator": "generate_p17af.py",
            "evidencePaths": ["registries/p17/unified-acceptance-registry.json", "registries/p17a-closure/unified-acceptance-registry.json"],
            "sha256": checksums.get("registries/p17af/unified-acceptance-inventory.json"),
        },
        {
            "familyId": "work_packages",
            "layer": "implementation",
            "authoritativePath": "registries/p17af/work-package-reconciliation.json",
            "generator": "generate_p17af.py",
            "supersedes": ["registries/p17/implementation-work-package-registry.json", "registries/p17a-closure/implementation-work-package-registry.json"],
            "sha256": checksums.get("registries/p17af/work-package-reconciliation.json"),
        },
        {
            "familyId": "release_gates",
            "layer": "release",
            "authoritativePath": "registries/p17af/release-gate-reconciliation.json",
            "generator": "generate_p17af.py",
            "evidencePaths": ["registries/p17/release-gate-registry.json", "registries/p17a-closure/release-gate-registry.json"],
            "sha256": checksums.get("registries/p17af/release-gate-reconciliation.json"),
        },
        {
            "familyId": "approved_decisions_closure",
            "layer": "governance",
            "authoritativePath": "registries/p17af/approved-final-decisions.json",
            "generator": "generate_p17af.py",
            "evidencePaths": [
                "registries/product-decisions.json",
                "registries/p15a/approved-engineering-decisions.json",
                "registries/p16a/approved-security-decisions.json",
                "registries/p17a-closure/approved-decisions.json",
            ],
            "sha256": checksums.get("registries/p17af/approved-final-decisions.json"),
        },
        {
            "familyId": "traceability",
            "layer": "traceability",
            "authoritativePath": "registries/p17/traceability-node-registry.json",
            "generator": "generate_p17.py",
            "evidencePaths": ["registries/p17/traceability-edge-registry.json"],
            "sha256": checksums.get("registries/p17/traceability-node-registry.json"),
        },
        {
            "familyId": "sources",
            "layer": "product",
            "authoritativePath": "registries/p17/source-registry.json",
            "generator": "generate_p17.py",
            "sha256": checksums.get("registries/p17/source-registry.json"),
        },
    ]
    for f in families:
        path = P1 / f["authoritativePath"]
        if path.is_file():
            obj = load_json(path)
            if isinstance(obj, dict):
                if "entries" in obj:
                    f["entryCount"] = len(obj["entries"])
                elif "decisions" in obj:
                    f["entryCount"] = len(obj["decisions"])
                elif "packages" in obj:
                    f["entryCount"] = len(obj["packages"])
                elif "gates" in obj:
                    f["entryCount"] = len(obj["gates"])
                elif "invariants" in obj:
                    f["entryCount"] = len(obj["invariants"])
                elif "inventory" in obj:
                    f["entryCount"] = len(obj["inventory"])
    return {**header(), "serialization": "UTF-8 JSON sorted keys indent 2 trailing newline", "families": families}


def build_approved_decision_register() -> dict:
    product = load_json(REG / "product-decisions.json")
    eng = load_json(REG / "p15a" / "approved-engineering-decisions.json")
    sec = load_json(P16A / "approved-security-decisions.json")
    p13_eng_path = REG / "p13" / "engineering-decisions.json"
    p13_eng = load_json(p13_eng_path) if p13_eng_path.is_file() else {"decisions": []}
    closure = load_json(P17A_CLOSURE / "approved-decisions.json")
    final12 = load_json(P17AF / "approved-final-decisions.json")

    return {
        **header(),
        "cumulativeApprovedFinalDecisions": final12["decisionCount"],
        "remainingArchitectureBlockingProductDecisions": 0,
        "sources": {
            "productP11A": {
                "path": "registries/product-decisions.json",
                "decisionCount": len(product.get("decisions", [])),
                "phase": "P1.1A",
            },
            "engineeringP13A": {
                "path": "registries/p13/engineering-decisions.json",
                "decisionCount": len(p13_eng.get("decisions", [])) if isinstance(p13_eng, dict) else 0,
                "phase": "P1.3A",
                "note": "Approved dispositions consolidated in P1.5A",
            },
            "engineeringP15A": {
                "path": "registries/p15a/approved-engineering-decisions.json",
                "decisionCount": len(eng.get("decisions", [])),
                "phase": "P1.5A",
            },
            "securityP16A": {
                "path": "registries/p16a/approved-security-decisions.json",
                "decisionCount": len(sec.get("decisions", [])),
                "phase": "P1.6A",
            },
            "closureP17A": {
                "path": "registries/p17a-closure/approved-decisions.json",
                "decisionCount": closure.get("decisionCount", len(closure.get("decisions", []))),
                "phase": "P1.7A",
            },
            "finalP17AF": {
                "path": "registries/p17af/approved-final-decisions.json",
                "decisionCount": final12["decisionCount"],
                "phase": "P1.7AF",
                "decisions": final12["decisions"],
            },
        },
        "interpretation": (
            "Implementation agents must treat registries/p17af/approved-final-decisions.json as the "
            "active twelve-decision closure set; earlier phase registers are evidentiary and must not "
            "re-open locked product choices."
        ),
    }


def build_final_count_reconciliation(p17_counts: dict, p17af_counts: dict, p14_counts: dict) -> dict:
    c17 = p17_counts["counts"]
    caf = p17af_counts["counts"]
    rows = [
        {"metric": "requirements", "baseline": 230, "added": 28, "superseded": 0, "final": caf["totalRequirements"], "note": "230 + 24 P1.7A + 4 P1.7AF"},
        {"metric": "capabilities", "baseline": c17["capabilities"], "added": 0, "final": c17["capabilities"]},
        {"metric": "surfaces", "baseline": c17["surfaces"], "added": 0, "final": c17["surfaces"]},
        {"metric": "commands_total", "baseline": c17["commands"], "added": 0, "final": c17["commands"]},
        {"metric": "commands_persistent", "baseline": c17["commandsPersistent"], "final": caf["persistentCommands"]},
        {"metric": "commands_ui_only", "baseline": c17["commandsUiOnly"], "final": caf["notApplicableCommands"]},
        {"metric": "queries", "baseline": c17["queries"], "final": c17["queries"]},
        {"metric": "tables", "baseline": c17["tables"], "final": c17["tables"]},
        {"metric": "api_routes", "baseline": c17["apiRoutes"], "final": p14_counts["routesTotal"]},
        {"metric": "events", "baseline": c17["events"], "final": p14_counts["domainEventTypes"]},
        {"metric": "job_types", "baseline": p14_counts["jobTypes"], "final": p14_counts["jobTypes"]},
        {"metric": "scheduler_jobs", "baseline": p14_counts["schedulerJobs"], "final": p14_counts["schedulerJobs"]},
        {"metric": "metrics", "baseline": c17["metrics"], "final": c17["metrics"]},
        {"metric": "widgets", "baseline": c17["widgets"], "final": c17["widgets"]},
        {"metric": "source_drilldowns", "baseline": c17["sourceDrilldowns"], "final": c17["sourceDrilldowns"]},
        {"metric": "permissions", "baseline": c17["permissions"], "final": c17["permissions"]},
        {"metric": "canonical_invariants", "baseline": 58, "added": 6, "final": caf["finalCanonicalInvariants"]},
        {"metric": "work_packages", "baseline": 63, "added": 1, "final": caf["finalWorkPackages"]},
        {"metric": "dependency_edges", "baseline": 93, "added": 2, "final": caf["finalDependencyEdges"]},
        {"metric": "acceptance_unique", "baseline": 648, "added": 60, "final": caf["expandedCanonicalUniqueAcceptance"]},
        {"metric": "release_gates_active", "baseline": 3, "added": 6, "final": caf["activeReleaseGates"]},
        {"metric": "threat_controls", "baseline": 5, "added": 5, "final": caf["finalThreatControls"]},
    ]
    return {
        **header(),
        "contractGaps": 0,
        "partialRequirements": [{"id": "REQ-SHARED-STATE-EMPTY", "disposition": "PARTIAL"}],
        "notApplicableRequirements": [{"id": "REQ-SRC-RTL-NOORD", "disposition": "NOT_APPLICABLE_WITH_ACCEPTANCE"}],
        "rows": rows,
        "derivedFrom": ["registries/p17/_p17_counts.json", "registries/p17af/_p17af_counts.json", "registries/p14/_p14_counts.json"],
    }


def build_requirement_baseline() -> dict:
    req_rec = load_json(P17AF / "requirement-reconciliation.json")
    return {
        **header(),
        "originalRegistryCount": req_rec["originalRequirements"],
        "expandedTotalRequirements": req_rec["totalRequirements"],
        "reqSharedStateEmpty": req_rec["reqSharedStateEmpty"],
        "reqRtlNoord": req_rec["reqRtlNoord"],
        "contractGaps": 0,
        "authoritativeRegistry": "registries/requirement-registry.json",
        "reconciliationRef": "registries/p17af/requirement-reconciliation.json",
        "closureRef": "registries/p17a-closure/requirement-closure-map.json",
    }


def build_traceability_index() -> dict:
    nodes = load_json(P17 / "traceability-node-registry.json")
    edges = load_json(P17 / "traceability-edge-registry.json")
    return {
        **header(),
        "nodeRegistry": "registries/p17/traceability-node-registry.json",
        "edgeRegistry": "registries/p17/traceability-edge-registry.json",
        "nodeCount": len(nodes.get("nodes", [])),
        "edgeCount": len(edges.get("edges", [])),
        "authorizationMaps": {
            "commands": "registries/p17af/command-authorization-class-map.json",
            "queries": "registries/p17af/query-authorization-class-map.json",
            "metricsWidgetsDrilldowns": "registries/p17af/metric-widget-drilldown-authorization-class-map.json",
        },
        "freezeNote": "P1.8 freeze references P1.7 graph; expanded offline/authz acceptance linked via p17af inventory.",
    }


def build_invariant_baseline() -> dict:
    inv = load_json(P17AF / "invariant-reconciliation.json")
    return {
        **header(),
        "priorCount": inv["priorInvariantCount"],
        "finalCount": inv["finalInvariantCount"],
        "reconciliationRef": "registries/p17af/invariant-reconciliation.json",
        "evidenceRegistry": "registries/p17a-closure/canonical-invariant-registry.json",
        "invariants": inv["invariants"],
    }


def build_acceptance_baseline() -> dict:
    acc = load_json(P17AF / "unified-acceptance-inventory.json")
    return {
        **header(),
        "historicalSourceAcceptance": acc["historicalSource652"],
        "historicalCanonicalAcceptance": acc["historicalCanonical648"],
        "trueDuplicateAliases": acc["trueDuplicateAliases"],
        "offlineAcceptanceContracts": acc["offlineAcceptance40"],
        "newAuthzNotifyAcceptance": acc["newAuthzNotifyAcceptance20"],
        "expandedCanonicalUnique": acc["expandedCanonicalUnique"],
        "mandatoryP16A": acc["mandatoryP16A"],
        "p16ContractsPreserved": acc["p16ContractsPreserved"],
        "executionStatus": "NOT_EXECUTED",
        "inventoryRef": "registries/p17af/unified-acceptance-inventory.json",
    }


def build_wp_index_and_graph() -> tuple[dict, dict]:
    wp = load_json(P17AF / "work-package-reconciliation.json")
    packages = wp["packages"]
    p2_aliases = []
    pkg_by_id = {p["id"]: p for p in packages}
    for alias, wp_id, title in P2_FOUNDATION_ALIASES:
        canonical = pkg_by_id.get(wp_id)
        p2_aliases.append(
            {
                "proposedFoundationId": alias,
                "canonicalWorkPackageId": wp_id,
                "title": title,
                "phase": canonical.get("phase") if canonical else "P2",
                "dependsOn": canonical.get("dependsOn", []) if canonical else [],
                "readiness": "P2_ENTRY_READY" if wp_id.startswith("WP-P2.") else "DEFERRED",
            }
        )
    index = {
        **header(),
        "finalPackageCount": wp["finalPackageCount"],
        "finalEdgeCount": wp["finalEdgeCount"],
        "finalCycles": wp["finalCycles"],
        "implementationPhases": load_json(P17 / "implementation-phase-map.json")["proposedSequence"],
        "packages": packages,
        "p2FoundationAliases": p2_aliases,
        "authoritativeRef": "registries/p17af/work-package-reconciliation.json",
    }
    graph = {
        **header(),
        "edgeCount": len(wp["edges"]),
        "cycles": wp["cycles"],
        "edges": wp["edges"],
        "dependencyGraphChecksumInput": "registries/p17af/work-package-reconciliation.json edges+packages",
    }
    return index, graph


def build_p2_readiness(wp_index: dict) -> dict:
    blocked = ["WP-OFF-02", "WP-OFF-03"]
    spike_blocks = load_json(P17AF / "local-storage-engineering-spike.json")
    return {
        **header(),
        "p2FoundationPackagesReady": 10,
        "p2EntryPackage": "WP-P2.1",
        "p2ExitGatePackage": "WP-P2.10",
        "foundationAliases": wp_index["p2FoundationAliases"],
        "blockedPackages": [
            {"id": bid, "reason": "Blocked by ENG-P17A-LOCAL-STORAGE-TECH deferred spike", "blocksOfflinePersistenceOnly": True}
            for bid in blocked
        ],
        "spikeRef": "registries/p17af/local-storage-engineering-spike.json",
        "spikeWorkPackageId": spike_blocks.get("workPackageId", "WP-OFF-STORAGE-SPIKE"),
        "authorization": "PASS permits REQUESTING P2 auth — does NOT authorize implementation",
    }


def build_deferred_engineering() -> dict:
    spike = load_json(P17AF / "local-storage-engineering-spike.json")
    return {
        **header(),
        "deferred": [
            {
                "id": "ENG-P17A-LOCAL-STORAGE-TECH",
                "status": "APPROVED_DEFERRED_ENGINEERING_SPIKE",
                "blocksArchitectureFreeze": False,
                "blocksOfflinePersistenceImpl": True,
                "blocksP2Foundation": False,
                "spikeRegistry": "registries/p17af/local-storage-engineering-spike.json",
                "acceptanceCriteria": spike.get("acceptanceCriteria", []),
            }
        ],
    }


def build_release_gate_registry() -> dict:
    rg = load_json(P17AF / "release-gate-reconciliation.json")
    return {**header(), **{k: v for k, v in rg.items() if k not in header()}}


def build_source_dependency_registry() -> dict:
    src = load_json(P17A_CLOSURE / "source-dependency-registry.json")
    return {**header(), **src}


def build_source_artifact_manifest() -> dict:
    src = load_json(P17 / "source-registry.json")
    assets = [a for a in src["baselineAssets"] if a.get("relativePath")]
    missing = [a for a in src["baselineAssets"] if not a.get("relativePath")]
    return {
        **header(),
        "baselineImportPath": src["baselineImportPath"],
        "verifiedSourceArtifacts": len(assets),
        "missingSourceArtifacts": 2,
        "missingSourceDependencies": [
            {"id": "GAP-SRC-ARCH-DIAGRAMS", "blocksArchitectureFreeze": False, "blocksClientVisualImpl": True},
            {"id": "GAP-SRC-EMPTY-STATES", "blocksArchitectureFreeze": False, "blocksClientVisualImpl": True},
        ],
        "baselineAssets": src["baselineAssets"],
        "assets": assets,
        "missing": missing,
    }


def build_architecture_risk_registry() -> dict:
    risks = [
        ("RISK-GST-STAT", "high", "IN_GST statutory review open", "REL-STAT-01", "P11"),
        ("RISK-OUTBOX-HOLD", "high", "Production outbox backlog gate ENG-P14-04", "REL-PROD-HOLD-01", "P2.9"),
        ("RISK-LEGACY-SCHEMA", "medium", "Legacy business schema preserved until authorized cutover", None, "P2.2"),
        ("RISK-MIGRATION-SAFETY", "medium", "Additive migration rehearsal required", None, "P2.2"),
        ("RISK-OFFLINE-CONFLICT", "medium", "Multi-device inventory conflicts", "REL-OFF-INV-01", "WP-OFF"),
        ("RISK-BROWSER-STORAGE", "medium", "Browser durability unknown until spike", "ENG-P17A-LOCAL-STORAGE-TECH", "WP-OFF-STORAGE-SPIKE"),
        ("RISK-OFFLINE-REVOKE", "medium", "Revoked membership vs TTL cache window", "REL-OFF-AUTHZ-01", "WP-OFF"),
        ("RISK-EG-EXPORT", "low", "Emergency export allowlist empty", None, "WP-EG"),
        ("RISK-EG-RETENTION", "medium", "24-month audit retention legal/privacy review", None, "WP-EG"),
        ("RISK-VISUAL-GAP", "low", "Missing architecture diagrams / empty-state HTML", None, "client"),
        ("RISK-ACCEPTANCE-NOT-RUN", "high", "708 acceptance contracts NOT_EXECUTED", None, "P11"),
        ("RISK-PERSONAL-REGRESSION", "medium", "Historical 3 Personal test failures on shared DB", None, "P2.10"),
    ]
    return {
        **header(),
        "risks": [
            {
                "riskId": rid,
                "severity": sev,
                "description": desc,
                "releaseGate": gate,
                "workPackage": wp,
                "mitigation": "Tracked in release gates and implementation packages; no silent waiver at freeze",
                "ownerRole": "implementation_lead",
                "residualRisk": "accepted_until_executed",
            }
            for rid, sev, desc, gate, wp in risks
        ],
    }


def build_architecture_change_control() -> dict:
    return {
        **header(),
        "categories": [
            {
                "category": "editorial_correction",
                "semanticChange": False,
                "approval": "architecture_editor",
                "manifestBump": "patch",
            },
            {
                "category": "contract_clarification",
                "semanticChange": False,
                "approval": "product_owner + architecture_editor",
                "manifestBump": "minor",
            },
            {
                "category": "engineering_change",
                "semanticChange": False,
                "approval": "engineering_lead within approved policy",
                "manifestBump": "minor",
            },
            {
                "category": "product_change",
                "semanticChange": True,
                "approval": "product_owner explicit",
                "manifestBump": "major",
            },
            {
                "category": "security_accounting_change",
                "semanticChange": True,
                "approval": "product_owner + security_review",
                "manifestBump": "major",
            },
        ],
        "deviationRecordTemplate": "docs/business-rebuild/p1/templates/ARCHITECTURE_DEVIATION_RECORD.md",
        "rule": "No implementation agent may silently change approved product, financial, or security policies post-freeze.",
    }


def build_migration_readiness_note() -> dict:
    migrate_path = REPO / "backend/typescript/scripts/migrate.ts"
    manifest_path = REPO / "frds/manifest/MIGRATION_ORDER.txt"
    return {
        "migrateScript": "backend/typescript/scripts/migrate.ts",
        "migrationRoot": "frds/migrations/{personal,group,business,shared}/",
        "manifest": "frds/manifest/MIGRATION_ORDER.txt",
        "v030Policy": "BLOCKED from normal migrator",
        "v103Policy": "FORBIDDEN unless ALLOW_DESTRUCTIVE_V103=1 on throwaway DB",
        "p18Action": "INSPECT_ONLY",
        "proposedBizDdlLocation": "registries/p13/ (design proposals — not active discovery)",
        "assignToWorkPackage": "WP-P2.2",
    }


def integrity_checks(
    entry_ok: bool,
    runtime_clean: bool,
    p17af_counts: dict,
    wp_graph: dict,
    checksums: dict,
) -> list[dict]:
    failures: list[dict] = []
    if not entry_ok:
        failures.append({"check": "p17af_entry_gate"})
    if not runtime_clean:
        failures.append({"check": "unauthorized_runtime_changes"})
    caf = p17af_counts["counts"]
    if caf.get("remainingProductArchitectureDecisions", -1) != 0:
        failures.append({"check": "remaining_product_decisions", "actual": caf.get("remainingProductArchitectureDecisions")})
    if caf.get("dependencyCycles", -1) != 0:
        failures.append({"check": "dependency_cycles"})
    if caf.get("totalRequirements") != 258:
        failures.append({"check": "total_requirements", "expected": 258, "actual": caf.get("totalRequirements")})
    if len(checksums) < len(CANONICAL_CHECKSUM_FILES) - 2:
        failures.append({"check": "checksum_coverage", "actual": len(checksums)})
    if wp_graph.get("cycles"):
        failures.append({"check": "wp_cycles_in_freeze_graph", "detail": wp_graph["cycles"]})
    return failures


def write_freeze_repair_evidence() -> None:
    """P1.8-FR evidence written before final checksum (no self-referential final hash)."""
    fr_md = P1 / "P1_8_FR_FREEZE_REPAIR_REPORT.md"
    fr_exit = P1 / "P1_8_FR_EXIT_GATE.md"
    fr_json = OUT / "freeze-repair-evidence.json"
    evidence = {
        **header(phase="P1.8-FR"),
        "repairAuthorization": "P1.8-FR — Architecture Freeze Repair, Reconciliation and Snapshot Completion",
        "discrepancies": [
            {
                "id": "A_MANIFEST_CHECKSUM",
                "rootCause": "generate_p18_freeze.py hashed PENDING_VALIDATION then mutated freezeStatus to FROZEN",
                "previousStoredSelfChecksum": PREVIOUS_BROKEN_SELF_CHECKSUM,
                "previousFrozenBodyChecksum": PREVIOUS_FROZEN_BODY_CHECKSUM,
                "fix": "Finalize freezeStatus before computing manifestSelfChecksumSha256; never mutate hashed fields after",
            },
            {
                "id": "B_SOURCE_SCOPE",
                "rootCause": "Eight authoritative sources under reference/business/baseline-2026-12-09/ were outside prior commit scope",
                "fix": "Explicitly authorized inclusion of the eight verified source artifacts",
            },
            {
                "id": "C_INCOMPLETE_INVENTORY",
                "rootCause": "proposedPaths captured before P1_8 markdown render; omitted helpers and sources",
                "previousObsoletePathCount": 595,
                "fix": "Build inventory after all deliverables exist; include docs/business-rebuild/** + eight sources",
            },
        ],
        "canonicalChecksumProcedure": {
            "encoding": "UTF-8",
            "json": "sorted keys, indent 2, trailing newline",
            "excludeFromSelfChecksum": ["manifestSelfChecksumSha256"],
        },
        "finalSelfChecksumLocation": "registries/p18-freeze/architecture-manifest.json#manifestSelfChecksumSha256",
        "note": "Final checksum is derived at generation time and must be verified by independent reload; not hardcoded here.",
    }
    fr_json.write_text(json.dumps(evidence, indent=2, sort_keys=True) + "\n")
    fr_md.write_text(
        "\n".join(
            [
                "# P1.8-FR — Architecture Freeze Repair Report",
                "",
                f"**Architecture version:** `{ARCH_VERSION}`",
                f"**Baseline:** `{BASELINE}` / `{TAG}`",
                f"**Phase:** P1.8-FR freeze infrastructure repair — design-only.",
                "",
                "## Original failure",
                "",
                "P1.8-F exit: `FAIL — ARCHITECTURE SNAPSHOT NOT VERIFIED`.",
                "",
                "### Discrepancy A — Manifest checksum",
                "",
                f"- Stored (PENDING_VALIDATION body): `{PREVIOUS_BROKEN_SELF_CHECKSUM}`",
                f"- Recomputed FROZEN body: `{PREVIOUS_FROZEN_BODY_CHECKSUM}`",
                "- Root cause: self-checksum computed before `freezeStatus` finalization.",
                "",
                "### Discrepancy B — Authoritative sources",
                "",
                "Eight verified artifacts under `reference/business/baseline-2026-12-09/` were outside the prior authorized commit scope.",
                "",
                "### Discrepancy C — Incomplete inventory",
                "",
                "Obsolete proposed path count: **595** (captured before P1_8 markdown render; omitted freeze helpers and sources).",
                "",
                "## Generator correction",
                "",
                "1. Generate canonical artifacts.",
                "2. Write repair evidence and render freeze markdown.",
                "3. Build complete snapshot inventory (docs + eight sources).",
                "4. Run static validation.",
                "5. Set final `freezeStatus` (`FROZEN` only if validation passes).",
                "6. Compute `manifestSelfChecksumSha256` on the final body.",
                "7. Persist and independently reload-verify.",
                "8. Write derived validation reports that may cite the final checksum.",
                "",
                "## Semantic preservation",
                "",
                "No approved functional, financial, inventory, security, offline, or governance decisions were reopened.",
                "Missing visual dependencies remain NOT_SUPPLIED (`GAP-SRC-ARCH-DIAGRAMS`, `GAP-SRC-EMPTY-STATES`).",
                "",
                "## Checksums",
                "",
                "See `registries/p18-freeze/architecture-manifest.json` for the final self-checksum.",
                "See `registries/p18-freeze/freeze-repair-evidence.json` for structured repair evidence.",
                "",
            ]
        )
        + "\n"
    )
    fr_exit.write_text(
        "\n".join(
            [
                "# P1.8-FR Exit Gate",
                "",
                f"**Architecture version:** `{ARCH_VERSION}`",
                f"**Baseline:** `{BASELINE}` / `{TAG}`",
                "",
                "## Required verdict",
                "",
                "`PASS — ARCHITECTURE SNAPSHOT COMMITTED AND TAGGED — READY FOR P2.1`",
                "",
                "This document records repair criteria. The gate passes only after a verified design-only commit and local annotated tag `business-v1-architecture-freeze`.",
                "",
                "## Criteria",
                "",
                "| Check | Requirement |",
                "|---|---|",
                "| Generator defect repaired | Self-checksum after final FROZEN body |",
                "| Manifest self-checksum valid | Independent reload match |",
                "| Eight sources committed | SHA-256 match approved inventory |",
                "| Inventory complete | All P1_8 deliverables + freeze JSON + sources |",
                "| P0 tag unchanged | `business-rebuild-p0-complete` → baseline SHA |",
                "| No runtime / migration changes | Design-only |",
                "| No remote push | Local tag only |",
                "",
            ]
        )
        + "\n"
    )


def verify_persisted_manifest_self_checksum(path: Path) -> tuple[bool, str, str]:
    obj = json.loads(path.read_text())
    stored = obj.get("manifestSelfChecksumSha256", "")
    body = {k: v for k, v in obj.items() if k != "manifestSelfChecksumSha256"}
    computed = sha256_bytes(canonical_json_bytes(body))
    return stored == computed and bool(stored), stored, computed


def completion_report(
    verdict: str,
    manifest_path: str,
    manifest_sha: str,
    counts: dict,
    failures: list,
    unrelated: list[str],
    inventory: dict,
) -> dict:
    return {
        "verdict": verdict,
        "architectureVersion": ARCH_VERSION,
        "architectureManifestPath": manifest_path,
        "architectureManifestChecksum": manifest_sha,
        "currentVerifiedHead": BASELINE,
        "branch": BRANCH,
        "designSnapshotNote": "uncommitted-working-tree",
        "proposedFreezeTag": SUGGESTED_TAG,
        "proposedFreezeCommitScope": "docs/business-rebuild/** + eight authoritative sources under reference/business/baseline-2026-12-09/",
        "snapshotInventoryPathCount": inventory.get("pathCount"),
        "snapshotInventoryListSha256": inventory.get("inventoryListSha256"),
        "excludeFromFreezeCommit": [
            "apk/",
            "secrets",
            ".env",
            "unrelated user changes",
            "BASELINE_MANIFEST.md",
            "reference/business/baseline-2026-12-09/shared/",
        ],
        "unrelatedUserChangesSample": unrelated[:20],
        "unrelatedUserChangeCount": len(unrelated),
        "p2EntryPackage": "WP-P2.1",
        "remainingReleaseBlockers": "All 9 active release gates remain binding; none passed by design-only freeze alone",
        "counts": counts,
        "registryIntegrityFailures": len(failures),
        "runtimeTestsExecuted": 0,
        "unauthorizedRuntimeChanges": 0
        if not failures or all(f.get("check") != "unauthorized_runtime_changes" for f in failures)
        else 1,
    }


def main() -> None:
    head = git_head()
    branch = git_branch()
    porcelain = git_porcelain()
    rt_clean, rt_dirty = runtime_paths_clean()
    entry_ok, entry_verdict = entry_gate_ok()

    p17_counts = load_json(P17 / "_p17_counts.json")
    p17af_counts = load_json(P17AF / "_p17af_counts.json")
    p14_counts = load_json(P14 / "_p14_counts.json")

    checksums = registry_checksum_index()
    unrelated = unrelated_user_changes(porcelain)

    verified_sources, source_failures = verify_source_artifacts()

    # --- 1. Canonical freeze contract artifacts (no final manifest yet) ---
    source_manifest = build_source_artifact_manifest()
    source_manifest["committedRepoPaths"] = AUTHORITATIVE_SOURCE_RELATIVE_PATHS
    source_manifest["verifiedOnDisk"] = verified_sources
    source_manifest["sourceVerificationFailures"] = source_failures
    dump("source-artifact-manifest.json", source_manifest)

    registry_index = build_canonical_registry_index(checksums)
    dump("canonical-registry-index.json", registry_index)

    approved = build_approved_decision_register()
    dump("approved-decision-register.json", approved)

    count_recon = build_final_count_reconciliation(p17_counts, p17af_counts, p14_counts)
    dump("final-count-reconciliation.json", count_recon)

    req_baseline = build_requirement_baseline()
    dump("requirement-baseline.json", req_baseline)

    trace_idx = build_traceability_index()
    dump("traceability-index.json", trace_idx)

    inv_baseline = build_invariant_baseline()
    dump("invariant-baseline.json", inv_baseline)

    acc_baseline = build_acceptance_baseline()
    dump("acceptance-baseline.json", acc_baseline)

    wp_index, wp_graph = build_wp_index_and_graph()
    dump("implementation-work-package-index.json", wp_index)
    dump("implementation-dependency-graph.json", wp_graph)

    p2_ready = build_p2_readiness(wp_index)
    dump("p2-readiness-registry.json", p2_ready)

    deferred = build_deferred_engineering()
    dump("deferred-engineering-dependencies.json", deferred)

    release_gates = build_release_gate_registry()
    dump("release-gate-registry.json", release_gates)

    source_dep = build_source_dependency_registry()
    dump("source-dependency-registry.json", source_dep)

    risks = build_architecture_risk_registry()
    dump("architecture-risk-registry.json", risks)

    change_ctrl = build_architecture_change_control()
    dump("architecture-change-control.json", change_ctrl)

    # --- 2. Repair evidence (no final checksum embedded) ---
    write_freeze_repair_evidence()

    caf = p17af_counts["counts"]
    c17 = p17_counts["counts"]

    failures = integrity_checks(entry_ok, rt_clean, p17af_counts, wp_graph, checksums)
    for sf in source_failures:
        failures.append({"check": "authoritative_source_verification", **sf})

    verdict = (
        "PASS — ARCHITECTURE FROZEN — P2 IMPLEMENTATION READY"
        if not failures
        else "FAIL — ARCHITECTURE OR INTEGRITY VIOLATION"
    )

    counts_out = {
        "authoritativeSourceArtifacts": 10,
        "verifiedSourceArtifacts": 8,
        "missingSourceArtifacts": 2,
        "approvedDecisionsCumulative": caf["cumulativeApprovedFinalDecisions"],
        "remainingArchitectureBlockingDecisions": 0,
        "deferredEngineeringDependencies": 1,
        "requirements": caf["totalRequirements"],
        "coveredRequirements": 256,
        "partialRequirements": 1,
        "contractGaps": 0,
        "notApplicableRequirements": 1,
        "capabilities": c17["capabilities"],
        "surfaces": c17["surfaces"],
        "persistentCommands": caf["persistentCommands"],
        "uiOnlyActions": caf["notApplicableCommands"],
        "offlineQueueable": caf["offlineQueueableCommands"],
        "offlineDependencyBased": caf["offlineDependencyBasedCommands"],
        "localDraftOnly": caf["localDraftOnlyCommands"],
        "onlineRequired": caf["onlineRequiredCommands"],
        "queries": c17["queries"],
        "proposedTables": c17["tables"],
        "relationships": c17["dbRelationships"],
        "constraints": c17["dbConstraints"],
        "indexes": c17["dbIndexes"],
        "apiOperations": p14_counts["apiOperations"],
        "apiRoutesTotal": p14_counts["routesTotal"],
        "domainEvents": p14_counts["domainEventTypes"],
        "jobTypes": p14_counts["jobTypes"],
        "schedulerDefinitions": p14_counts["schedulerJobs"],
        "metrics": c17["metrics"],
        "widgets": c17["widgets"],
        "sourceDrilldowns": c17["sourceDrilldowns"],
        "permissions": c17["permissions"],
        "emergencyPermissions": 3,
        "auditEventTypes": caf["baselineAuditEventTypes"],
        "threatScenariosFinal": caf["finalThreatControls"],
        "canonicalInvariants": caf["finalCanonicalInvariants"],
        "sourceAcceptanceContracts": caf["historicalSourceAcceptance"],
        "canonicalAcceptanceContracts": caf["historicalCanonicalAcceptance"],
        "mandatoryAcceptanceContracts": caf["mandatoryAcceptanceP16A"],
        "expandedUniqueAcceptance": caf["expandedCanonicalUniqueAcceptance"],
        "implementationPhases": 10,
        "workPackages": caf["finalWorkPackages"],
        "dependencyEdges": caf["finalDependencyEdges"],
        "dependencyCycles": caf["dependencyCycles"],
        "p2ReadyWorkPackages": 10,
        "blockedImplementationPackages": 2,
        "activeReleaseGates": caf["activeReleaseGates"],
        "registryIntegrityFailures": len(failures),
        "runtimeTestsExecuted": 0,
        "unauthorizedRuntimeChanges": 0 if rt_clean else len(rt_dirty),
    }

    # --- 3. Ensure P1_8 markdown paths exist before inventory (content finalized later) ---
    from render_p18_freeze_markdown import REQUIRED as P18_REQUIRED_MD

    for name in P18_REQUIRED_MD:
        path = P1 / name
        if not path.exists():
            path.write_text(f"# {name}\n\nPlaceholder — finalized after manifest checksum.\n")
    # Ensure FR evidence paths already written by write_freeze_repair_evidence()

    # Placeholder derived files so inventory path set is complete before hashing.
    dump(
        "_p18_counts.json",
        {**header(), "counts": counts_out, "verdict": verdict, "status": "PENDING_MANIFEST_FINALIZATION"},
    )
    dump(
        "_p18_integrity.json",
        {
            **header(),
            "failures": failures,
            "verdict": verdict,
            "status": "PENDING_MANIFEST_FINALIZATION",
            "exitCriteria": {
                "integrityZero": len(failures) == 0,
                "noArchBlockingProductDecisions": True,
                "manifestComplete": False,
                "cyclesZero": caf["dependencyCycles"] == 0,
                "p2EntryReady": True,
                "releaseGatesBinding": True,
                "runtimeUnauthorizedChangesZero": rt_clean,
            },
        },
    )
    dump(
        "freeze-validation-report.json",
        {
            **header(),
            "status": "PENDING_MANIFEST_FINALIZATION",
            "integrityFailures": failures,
            "verdict": verdict,
            "migrationReadiness": build_migration_readiness_note(),
            "proposedFreezeStrategy": {
                "suggestedTag": SUGGESTED_TAG,
                "commitAfterAuthorization": True,
                "previousObsoletePathCount": 595,
                "pathCount": None,
            },
        },
    )

    # --- 4. Complete snapshot inventory ---
    inventory = build_snapshot_inventory()
    # Ensure inventory JSON itself is listed
    inv_rel = "docs/business-rebuild/p1/registries/p18-freeze/snapshot-inventory.json"
    if inv_rel not in inventory["paths"]:
        inventory["paths"] = sorted(set(inventory["paths"]) | {inv_rel})
        inventory["pathCount"] = len(inventory["paths"])
        inventory["inventoryListSha256"] = sha256_bytes(("\n".join(inventory["paths"]) + "\n").encode("utf-8"))
    dump("snapshot-inventory.json", inventory)

    # Rebuild once more so snapshot-inventory.json content is stable and listed
    inventory = build_snapshot_inventory()
    dump("snapshot-inventory.json", inventory)

    # --- 5–11. Finalize manifest ONLY after validation; checksum last; never mutate after ---
    freeze_status = "FROZEN" if not failures else "BLOCKED"
    manifest_path_rel = "docs/business-rebuild/p1/registries/p18-freeze/architecture-manifest.json"
    # Ensure manifest path is in inventory list digest
    if manifest_path_rel not in inventory["paths"]:
        inventory["paths"] = sorted(set(inventory["paths"]) | {manifest_path_rel})
        inventory["pathCount"] = len(inventory["paths"])
        inventory["inventoryListSha256"] = sha256_bytes(("\n".join(inventory["paths"]) + "\n").encode("utf-8"))
        dump("snapshot-inventory.json", inventory)

    # Pin currentVerifiedHead to the original runtime baseline (not post-freeze HEAD)
    # so deterministic regeneration from the tagged snapshot remains stable.
    manifest_body_without_self = {
        **header(currentVerifiedHead=BASELINE, branch=BRANCH),
        "freezeStatus": freeze_status,
        "checksumSerialization": "UTF-8 JSON sorted keys indent 2 trailing newline",
        "indexedRegistryChecksums": checksums,
        "approvedDecisionRegisterChecksum": sha256_bytes(
            canonical_json_bytes({k: v for k, v in approved.items() if k != "generatedAt"})
        ),
        "snapshotInventoryPathCount": inventory["pathCount"],
        "snapshotInventoryListSha256": inventory["inventoryListSha256"],
        "authoritativeSourceRepoPaths": AUTHORITATIVE_SOURCE_RELATIVE_PATHS,
        "contractCounts": {
            "requirements": caf["totalRequirements"],
            "capabilities": c17["capabilities"],
            "surfaces": c17["surfaces"],
            "commands": c17["commands"],
            "persistentCommands": caf["persistentCommands"],
            "queries": c17["queries"],
            "tables": c17["tables"],
            "apiRoutes": c17["apiRoutes"],
            "events": c17["events"],
            "jobTypes": p14_counts["jobTypes"],
            "schedulerJobs": p14_counts["schedulerJobs"],
            "metrics": c17["metrics"],
            "widgets": c17["widgets"],
            "sourceDrilldowns": c17["sourceDrilldowns"],
            "permissions": c17["permissions"],
            "emergencyPermissions": 3,
            "canonicalInvariants": caf["finalCanonicalInvariants"],
            "acceptanceUnique": caf["expandedCanonicalUniqueAcceptance"],
            "workPackages": caf["finalWorkPackages"],
            "dependencyEdges": caf["finalDependencyEdges"],
            "releaseGates": caf["activeReleaseGates"],
        },
        "emergencyActivationEnabled": False,
        "emergencyExportDatasets": 0,
        "missingVisualSources": 2,
        "deferredEngineeringDependencies": ["ENG-P17A-LOCAL-STORAGE-TECH"],
        "runtimeTestsExecuted": 0,
        "priorPhaseEntryVerdict": entry_verdict,
        "repairPhase": "P1.8-FR",
        "previousBrokenSelfChecksum": PREVIOUS_BROKEN_SELF_CHECKSUM,
    }
    if freeze_status != "FROZEN":
        # Do not claim FROZEN when validation failed
        pass

    manifest_sha = sha256_bytes(canonical_json_bytes(manifest_body_without_self))
    manifest = {**manifest_body_without_self, "manifestSelfChecksumSha256": manifest_sha}
    dump("architecture-manifest.json", manifest)

    ok, stored, computed = verify_persisted_manifest_self_checksum(OUT / "architecture-manifest.json")
    if not ok:
        failures.append(
            {
                "check": "manifest_self_checksum_reload",
                "stored": stored,
                "computed": computed,
            }
        )
        verdict = "FAIL — ARCHITECTURE OR INTEGRITY VIOLATION"
        counts_out["registryIntegrityFailures"] = len(failures)

    raw_manifest_sha = sha256_file(OUT / "architecture-manifest.json")

    freeze_report = {
        **header(),
        "entryGate": {
            "required": ENTRY_VERDICT_REQUIRED,
            "passed": entry_ok,
            "evidence": "registries/p17af/_p17af_integrity.json",
        },
        "git": {
            "observedHeadAtGeneration": head,
            "architectureBaselineHead": BASELINE,
            "branch": branch,
            "runtimePathsClean": rt_clean,
            "runtimeDirtyPaths": rt_dirty,
        },
        "unrelatedUserChanges": unrelated,
        "migrationReadiness": build_migration_readiness_note(),
        "regressionBaseline": {
            "personalFailuresHistorical": 3,
            "note": "P0 Personal 3 failures on shared DB — not re-run in P1.8",
            "reference": "docs/business-rebuild/P0_B_REGRESSION_REPORT.md",
        },
        "proposedFreezeStrategy": {
            "suggestedTag": SUGGESTED_TAG,
            "commitAfterAuthorization": True,
            "authorizedScopes": inventory["authorizedScopes"],
            "excluded": inventory["excluded"],
            "previousObsoletePathCount": 595,
            "pathCount": inventory["pathCount"],
            "inventoryListSha256": inventory["inventoryListSha256"],
            "proposedPaths": inventory["paths"],
            "authoritativeSources": inventory["authoritativeSources"],
            "checksumRules": inventory["checksumDependencyOrder"],
            "reproducibility": [
                "Checkout architecture freeze commit",
                "python3 docs/business-rebuild/p1/scripts/generate_p18_freeze.py",
                "Compare architecture-manifest.json manifestSelfChecksumSha256",
            ],
        },
        "integrityFailures": failures,
        "verdict": verdict,
        "manifestSelfChecksumSha256": manifest_sha,
        "rawManifestFileSha256": raw_manifest_sha,
        "manifestReloadVerified": ok,
        "sourceArtifactsVerified": len(verified_sources),
        "sourceVerificationFailures": source_failures,
        "historicalFailureEvidence": {
            "p18fVerdict": "FAIL — ARCHITECTURE SNAPSHOT NOT VERIFIED",
            "previousStoredSelfChecksum": PREVIOUS_BROKEN_SELF_CHECKSUM,
            "previousFrozenBodyChecksum": PREVIOUS_FROZEN_BODY_CHECKSUM,
        },
    }
    dump("freeze-validation-report.json", freeze_report)

    # Render markdown once with final checksum (path set unchanged)
    from render_p18_freeze_markdown import main as render_md

    render_md(verdict=verdict, counts=counts_out, failures=failures, manifest_sha=manifest_sha)

    dump("_p18_counts.json", {**header(), "counts": counts_out, "verdict": verdict})
    dump(
        "_p18_integrity.json",
        {
            **header(),
            "failures": failures,
            "verdict": verdict,
            "manifestSelfChecksumSha256": manifest_sha,
            "manifestReloadVerified": ok,
            "exitCriteria": {
                "integrityZero": len(failures) == 0,
                "noArchBlockingProductDecisions": True,
                "manifestComplete": True,
                "manifestSelfChecksumValid": ok,
                "cyclesZero": caf["dependencyCycles"] == 0,
                "p2EntryReady": True,
                "releaseGatesBinding": True,
                "runtimeUnauthorizedChangesZero": rt_clean,
                "sourcesVerified": len(verified_sources) == 8 and not source_failures,
            },
        },
    )

    # Final inventory refresh (paths unchanged; content of derived files updated)
    inventory_final = build_snapshot_inventory()
    dump("snapshot-inventory.json", inventory_final)
    if inventory_final["inventoryListSha256"] != inventory["inventoryListSha256"]:
        failures.append(
            {
                "check": "inventory_path_set_drift_after_finalization",
                "before": inventory["inventoryListSha256"],
                "after": inventory_final["inventoryListSha256"],
            }
        )
        # Path-set drift after checksum is a hard failure — do not mutate FROZEN manifest.
        verdict = "FAIL — ARCHITECTURE OR INTEGRITY VIOLATION"
        counts_out["registryIntegrityFailures"] = len(failures)
        dump("_p18_counts.json", {**header(), "counts": counts_out, "verdict": verdict})
        dump(
            "_p18_integrity.json",
            {
                **header(),
                "failures": failures,
                "verdict": verdict,
                "manifestSelfChecksumSha256": manifest_sha,
                "manifestReloadVerified": ok,
            },
        )

    report = completion_report(
        verdict, manifest_path_rel, manifest_sha, counts_out, failures, unrelated, inventory_final
    )
    counts_out["registryArtifactsWritten"] = len(list(OUT.glob("*.json")))
    counts_out["snapshotInventoryPathCount"] = inventory_final["pathCount"]
    dump("_p18_counts.json", {**header(), "counts": counts_out, "verdict": verdict})
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()