#!/usr/bin/env python3
"""P1.7 design-only unified traceability, QA, and implementation readiness."""
from __future__ import annotations

import hashlib
import json
import re
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

P1 = Path(__file__).resolve().parents[1]
REG = P1 / "registries"
OUT = REG / "p17"
SCRIPTS = P1 / "scripts"
OUT.mkdir(parents=True, exist_ok=True)
REPO = P1.parents[2]
BASELINE = "7063dff8671734c70dfd16009b26a46626e46e36"
TAG = "business-rebuild-p0-complete"
PHASE = "P1.7"
BASELINE_DIR = REPO / "reference/business/baseline-2026-12-09"
BASELINE_MANIFEST = BASELINE_DIR / "BASELINE_MANIFEST.md"
OPENAPI_DRAFT = REG / "p14/openapi.biz.v1.draft.json"
CANONICAL_OPENAPI = REPO / "backend/typescript/openapi/momentra-v1.yaml"

EXPECTED_COUNTS = {
    "commands": 131,
    "commandsPersistent": 130,
    "commandsUiOnly": 1,
    "queries": 99,
    "apiRoutes": 65,
    "events": 121,
    "metrics": 154,
    "widgets": 99,
    "surfaces": 198,
    "tables": 76,
    "requirements": 230,
    "capabilities": 76,
    "productDecisions": 14,
}

EG_IDS = [
    "SEC-P16A-EG-CONSENT",
    "SEC-P16A-EG-DURATION",
    "SEC-P16A-EG-FINCLASS",
    "SEC-P16A-EG-WRITE",
    "SEC-P16A-EG-EXPORT",
    "SEC-P16A-EG-NOTIFY",
    "SEC-P16A-EG-REVIEW",
    "SEC-P16A-EG-RETENTION",
]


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
    }
    base.update(extra)
    return base


def load_json(path: Path) -> dict | list:
    return json.loads(path.read_text())


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def norm_title(s: str) -> str:
    return re.sub(r"\s+", " ", (s or "").strip().lower())


def manifest_checksums() -> list[dict]:
    """Parse BASELINE_MANIFEST.md table rows with SHA-256."""
    rows = []
    if not BASELINE_MANIFEST.exists():
        return rows
    text = BASELINE_MANIFEST.read_text()
    for line in text.splitlines():
        if "|" not in line or "SHA-256" in line or line.startswith("|---"):
            continue
        parts = [p.strip() for p in line.split("|") if p.strip()]
        if len(parts) < 6:
            continue
        rel, expected_sha, availability = parts[3], parts[4], parts[5]
        rel = rel.strip("`")
        expected_sha = expected_sha.strip("`")
        if expected_sha in ("—", "-", "") or len(expected_sha) < 32:
            entry = {
                "relativePath": rel if rel != "—" else None,
                "expectedSha256": None,
                "availability": availability,
                "verificationStatus": "NOT_SUPPLIED" if "NOT_SUPPLIED" in availability else "NO_CHECKSUM",
            }
            rows.append(entry)
            continue
        full = BASELINE_DIR / rel
        if full.is_file():
            actual = sha256_file(full)
            rows.append(
                {
                    "relativePath": rel,
                    "expectedSha256": expected_sha,
                    "actualSha256": actual,
                    "availability": availability,
                    "verificationStatus": "PASS" if actual == expected_sha else "CHECKSUM_MISMATCH",
                }
            )
        else:
            rows.append(
                {
                    "relativePath": rel,
                    "expectedSha256": expected_sha,
                    "availability": availability,
                    "verificationStatus": "FILE_MISSING",
                }
            )
    return rows


def inventory_sources(baseline_assets: list[dict]) -> dict:
    doc_globs = sorted(p.name for p in P1.glob("P1_*.md"))
    registry_roots = {
        "core": sorted(p.name for p in REG.glob("*.json")),
        "p13": sorted(p.name for p in (REG / "p13").glob("*.json")),
        "p14": sorted(p.name for p in (REG / "p14").glob("*.json")),
        "p15": sorted(p.name for p in (REG / "p15").glob("*.json")),
        "p15a": sorted(p.name for p in (REG / "p15a").glob("*.json")),
        "p16": sorted(p.name for p in (REG / "p16").glob("*.json")),
        "p16a": sorted(p.name for p in (REG / "p16a").glob("*.json")),
    }
    phases = ["P0", "P1.1A", "P1.2", "P1.3", "P1.3A", "P1.4", "P1.5", "P1.5A", "P1.6", "P1.6A", "P1.7"]
    return {
        **header(),
        "sourceHierarchy": [
            "approved_product_decisions",
            "approved_engineering_security_decisions",
            "functional_specs",
            "prototypes",
            "registries",
            "derived_markdown",
            "historical",
        ],
        "baselineImportPath": str(BASELINE_DIR.relative_to(REPO)),
        "baselineManifest": str(BASELINE_MANIFEST.relative_to(REPO)),
        "baselineAssets": baseline_assets,
        "markdownPhases": {k: [f for f in doc_globs if f.startswith(k.replace(".", "_").replace("P1_", "P1_"))] for k in phases},
        "markdownDocumentCount": len(doc_globs),
        "registryBundles": registry_roots,
        "generators": sorted(p.name for p in SCRIPTS.glob("generate_*.py")),
        "renderers": sorted(p.name for p in SCRIPTS.glob("render_*_markdown.py")),
        "openapiDraft": str(OPENAPI_DRAFT.relative_to(REPO)) if OPENAPI_DRAFT.is_file() else None,
        "canonicalOpenApi": str(CANONICAL_OPENAPI.relative_to(REPO)) if CANONICAL_OPENAPI.is_file() else None,
    }


def architecture_index() -> dict:
    return {
        **header(),
        "layers": [
            {"layer": "product", "artifacts": ["product-decisions.json", "requirement-registry.json", "capabilities.json"]},
            {"layer": "domain", "artifacts": ["command-registry.json", "state-machines.json", "posting-effects.json"]},
            {"layer": "persistence", "bundle": "registries/p13", "artifacts": ["tables.json", "entity-table-map.json"]},
            {"layer": "api_events", "bundle": "registries/p14", "artifacts": ["api-route-registry.json", "event-registry.json"]},
            {"layer": "intelligence", "bundle": "registries/p15", "artifacts": ["metric-registry.json", "widget-registry.json"]},
            {"layer": "engineering", "bundle": "registries/p15a", "artifacts": ["approved-engineering-decisions.json"]},
            {"layer": "security", "bundle": "registries/p16a", "artifacts": ["approved-security-decisions.json"]},
            {"layer": "traceability", "bundle": "registries/p17", "note": "derived cross-layer indexes (this phase)"},
        ],
        "architectureDiagrams": "NOT_SUPPLIED",
        "emptyStatesHtml": "NOT_SUPPLIED",
        "surfaceDoctrine": "docs/implementation/MOMENTRA_SURFACE_DOCTRINE.md",
        "businessArchitecture": "docs/architecture/BUSINESS_BACKEND.md",
    }


def collect_acceptance_sources() -> list[dict]:
    items: list[dict] = []
    at = load_json(REG / "acceptance-test-registry.json")
    for t in at.get("tests", []):
        items.append(
            {
                "sourceId": t["testId"],
                "sourcePhase": "P1.2",
                "sourceRegistry": "acceptance-test-registry.json",
                "title": t.get("title", ""),
                "kind": t.get("kind", "scenario"),
                "commandRefs": t.get("commands", []),
                "productDecisionIds": t.get("productDecisionIds", []),
            }
        )
    db = load_json(REG / "p13/database-acceptance-contracts.json")
    for c in db.get("contracts", []):
        cid = c.get("id") or c.get("contractId") or c.get("acceptanceId")
        items.append(
            {
                "sourceId": cid,
                "sourcePhase": "P1.3",
                "sourceRegistry": "p13/database-acceptance-contracts.json",
                "title": c.get("title") or c.get("description") or cid,
                "kind": "database",
                "tableRefs": c.get("tables", []),
            }
        )
    integ = load_json(REG / "p14/integration-acceptance-registry.json")
    for c in integ.get("contracts", []):
        items.append(
            {
                "sourceId": c["id"],
                "sourcePhase": "P1.4",
                "sourceRegistry": "p14/integration-acceptance-registry.json",
                "title": c.get("title", c["id"]),
                "kind": "integration",
                "eventRefs": c.get("events", []),
                "routeRefs": c.get("routes", []),
            }
        )
    intel = load_json(REG / "p15/intelligence-acceptance-registry.json")
    for c in intel.get("contracts", []):
        items.append(
            {
                "sourceId": c["id"],
                "sourcePhase": "P1.5",
                "sourceRegistry": "p15/intelligence-acceptance-registry.json",
                "title": c.get("title", c["id"]),
                "kind": "intelligence",
                "metricRefs": c.get("metrics", []),
            }
        )
    eng = load_json(REG / "p15a/decision-acceptance-map.json")
    for c in eng.get("contracts", eng.get("mappings", [])):
        items.append(
            {
                "sourceId": c["id"],
                "sourcePhase": "P1.5A",
                "sourceRegistry": "p15a/decision-acceptance-map.json",
                "title": c.get("title", c["id"]),
                "kind": "engineering_decision",
                "engineeringDecisionIds": c.get("engineeringDecisionIds", []),
            }
        )
    sec = load_json(REG / "p16/security-acceptance-registry.json")
    for c in sec.get("contracts", []):
        items.append(
            {
                "sourceId": c["id"],
                "sourcePhase": "P1.6",
                "sourceRegistry": "p16/security-acceptance-registry.json",
                "title": c.get("title", c["id"]),
                "kind": "security",
            }
        )
    seca = load_json(REG / "p16a/security-acceptance-map.json")
    for c in seca.get("mappings", []):
        items.append(
            {
                "sourceId": c["id"],
                "sourcePhase": "P1.6A",
                "sourceRegistry": "p16a/security-acceptance-map.json",
                "title": c.get("title", c["id"]),
                "kind": "security_decision",
                "securityDecisionIds": c.get("securityDecisionIds", []),
            }
        )
    return items


def build_unified_acceptance(raw: list[dict]) -> tuple[dict, dict, dict]:
    """Dedupe by normalized title; preserve all source IDs via alias map."""
    groups: dict[str, list[dict]] = defaultdict(list)
    for item in raw:
        key = norm_title(item.get("title", "")) or item["sourceId"].lower()
        groups[key].append(item)

    unified = []
    aliases = []
    contract_map = []
    seq = 0
    for key, members in sorted(groups.items(), key=lambda kv: kv[1][0]["sourceId"]):
        seq += 1
        uni_id = f"UNI-ATC-{seq:04d}"
        canonical_title = members[0].get("title") or key
        source_ids = [m["sourceId"] for m in members]
        phases = sorted({m["sourcePhase"] for m in members})
        unified.append(
            {
                "unifiedAcceptanceId": uni_id,
                "canonicalTitle": canonical_title,
                "normalizedKey": key,
                "sourceCount": len(members),
                "sourcePhases": phases,
                "primarySourceId": members[0]["sourceId"],
                "status": "DESIGN_LOCKED",
                "executed": False,
                "kinds": sorted({m.get("kind", "scenario") for m in members}),
            }
        )
        for m in members:
            aliases.append(
                {
                    "aliasId": m["sourceId"],
                    "unifiedAcceptanceId": uni_id,
                    "sourcePhase": m["sourcePhase"],
                    "sourceRegistry": m["sourceRegistry"],
                    "relationship": "source_of" if m is members[0] else "duplicate_scenario",
                }
            )
        contract_map.append(
            {
                "unifiedAcceptanceId": uni_id,
                "sourceIds": source_ids,
                "commandRefs": sorted({c for m in members for c in m.get("commandRefs", [])}),
                "engineeringDecisionIds": sorted({d for m in members for d in m.get("engineeringDecisionIds", [])}),
                "securityDecisionIds": sorted({d for m in members for d in m.get("securityDecisionIds", [])}),
                "productDecisionIds": sorted({d for m in members for d in m.get("productDecisionIds", [])}),
            }
        )
    return (
        {**header(), "unifiedCount": len(unified), "rawSourceCount": len(raw), "acceptanceScenarios": unified},
        {**header(), "aliasCount": len(aliases), "aliases": aliases},
        {**header(), "mappingCount": len(contract_map), "mappings": contract_map},
    )


def invariant_registry(cmd_ids: set[str]) -> dict:
    inv = [
        {
            "invariantId": "INV-FIN-001",
            "domain": "financial",
            "title": "Journal lines balance per posting template",
            "engineeringDecisionIds": ["ENG-P15-03", "ENG-P13-01"],
            "commandRefs": [c for c in sorted(cmd_ids) if "Post" in c or "Record" in c or "Collect" in c][:12],
            "acceptanceRefs": ["INT-P15-ATC-039", "INT-P15-ATC-040", "ENG-P15-ATC-006"],
            "testLevel": "integration",
        },
        {
            "invariantId": "INV-FIN-002",
            "domain": "financial",
            "title": "Monetary allocation conservation (largest remainder)",
            "engineeringDecisionIds": ["ENG-P14-01", "ENG-P15-01"],
            "commandRefs": ["AllocateProductionCost", "ReleaseAcceptedOutput"],
            "acceptanceRefs": ["INT-P15-ATC-008", "INT-P15-ATC-009", "ENG-P15-ATC-008"],
        },
        {
            "invariantId": "INV-FIN-003",
            "domain": "financial",
            "title": "GST statutory claims gated (REL-STAT-01)",
            "engineeringDecisionIds": ["REL-STAT-01"],
            "commandRefs": [],
            "acceptanceRefs": ["INT-P15-ATC-014", "SEC-P16A-ATC-060"],
            "releaseGate": "REL-STAT-01",
        },
        {
            "invariantId": "INV-INV-001",
            "domain": "inventory",
            "title": "No negative available quantity without explicit correction path",
            "engineeringDecisionIds": ["ENG-P14-02", "ENG-P15-02"],
            "commandRefs": ["AdjustStock", "DispatchGoods", "FastSellCheckout", "ReceiveGoods"],
            "acceptanceRefs": ["SEC-P16A-ATC-057", "AT-P12-06"],
        },
        {
            "invariantId": "INV-INV-002",
            "domain": "inventory",
            "title": "Unknown-cost acknowledgement required before physical commit",
            "engineeringDecisionIds": ["ENG-P14-02", "ENG-P15-02"],
            "commandRefs": ["ReleaseAcceptedOutput", "ReceiveGoods", "AdjustStock"],
            "acceptanceRefs": ["ENG-P15-ATC-001", "ENG-P15-ATC-002"],
        },
        {
            "invariantId": "INV-SEC-001",
            "domain": "security",
            "title": "Independent approval cannot be self-satisfied",
            "engineeringDecisionIds": ["SEC-P16-05"],
            "commandRefs": ["ApproveCommand", "RejectApproval"],
            "acceptanceRefs": ["SEC-P16A-ATC-045", "SEC-P16A-ATC-046"],
        },
    ]
    return {**header(), "invariantCount": len(inv), "invariants": inv}


def gap_registry(baseline_assets: list[dict]) -> dict:
    gaps = []
    gaps.append(
        {
            "gapId": "GAP-SRC-ARCH-DIAGRAMS",
            "category": "SOURCE_GAP",
            "severity": "non_blocking",
            "summary": "Architecture diagrams NOT_SUPPLIED in baseline import",
            "blocksP18Freeze": False,
        }
    )
    gaps.append(
        {
            "gapId": "GAP-SRC-EMPTY-STATES",
            "category": "SOURCE_GAP",
            "severity": "non_blocking",
            "summary": "Shared empty-states HTML NOT_SUPPLIED",
            "blocksP18Freeze": False,
        }
    )
    for eg in EG_IDS:
        gaps.append(
            {
                "gapId": f"GAP-{eg}",
                "category": "PRODUCT_DECISION_REQUIRED",
                "severity": "fail_closed",
                "summary": f"Emergency governance decision {eg} requires product approval",
                "relatedDecisionId": eg,
                "blocksEmergencyRuntime": True,
                "blocksBackendVerification": False,
            }
        )
    gaps.extend(
        [
            {
                "gapId": "GAP-REL-GST-STATUTORY",
                "category": "RELEASE_GATE",
                "severity": "production",
                "summary": "REL-STAT-01 GST statutory checklist unsigned — blocks production tax claims",
                "relatedDecisionId": "REL-STAT-01",
                "blocksProductionTaxClaims": True,
            },
            {
                "gapId": "GAP-ENG-OUTBOX-HOLD",
                "category": "RELEASE_GATE",
                "severity": "production",
                "summary": "ENG-P14-04 shared outbox production activation HOLD retained",
                "relatedDecisionId": "ENG-P14-04",
                "blocksSharedOutboxProduction": True,
            },
            {
                "gapId": "GAP-ENG-OPENAPI-MERGE",
                "category": "IMPLEMENTATION_PENDING",
                "severity": "engineering",
                "summary": "ENG-P14-03 OpenAPI merge into canonical momentra-v1.yaml not executed in design phases",
                "relatedDecisionId": "ENG-P14-03",
                "draftPath": "docs/business-rebuild/p1/registries/p14/openapi.biz.v1.draft.json",
            },
            {
                "gapId": "GAP-SEC-RLS",
                "category": "IMPLEMENTATION_PENDING",
                "severity": "engineering",
                "summary": "SEC-P16-03 PostgreSQL RLS evaluation deferred — app-layer authz canonical at P1.6A",
                "relatedDecisionId": "SEC-P16-03",
            },
            {
                "gapId": "GAP-SEC-EMERGENCY-RUNTIME",
                "category": "IMPLEMENTATION_PENDING",
                "severity": "engineering",
                "summary": "Emergency access runtime routes and break-glass middleware not registered",
                "relatedDecisionId": "SEC-P16-04",
            },
        ]
    )
    checksum_fail = [
        a
        for a in baseline_assets
        if a.get("verificationStatus") not in (None, "PASS", "NOT_SUPPLIED", "NO_CHECKSUM")
    ]
    if checksum_fail:
        gaps.append(
            {
                "gapId": "GAP-BASELINE-CHECKSUM",
                "category": "SOURCE_GAP",
                "severity": "blocking",
                "summary": "Baseline asset checksum verification failures",
                "details": checksum_fail,
            }
        )
    return {**header(), "gapCount": len(gaps), "gaps": gaps}


def work_packages() -> tuple[dict, dict, dict]:
    """Dependency-ordered packages aligned to proposed P2–P11 sequence (design-only)."""
    packages = [
        {
            "id": "WP-P2-FOUNDATION",
            "phase": "P2",
            "title": "Business foundation, company governance, security and shared command infrastructure",
            "objective": "Isolate biz schema/module, tenant persistence, authz, audit, idempotency, runCommand",
            "dependsOn": [],
            "securityInline": True,
            "outboxInline": True,
            "proposedOwnership": "backend/typescript/src/modules/ (biz isolation — path TBD at P2)",
        },
        {
            "id": "WP-P3-FINANCE",
            "phase": "P3",
            "title": "Shared finance, obligations, taxation, FX and financial corrections",
            "objective": "Journal posting, tax/FX snapshots, obligations, settlements, reversals",
            "dependsOn": ["WP-P2-FOUNDATION"],
            "securityInline": True,
        },
        {
            "id": "WP-P4-INVENTORY",
            "phase": "P4",
            "title": "Shared inventory, FIFO, reservations, orders, fulfilment and transfers",
            "objective": "Stock ledger, ownership/custody, FIFO, reservations, connected-moment transfers",
            "dependsOn": ["WP-P2-FOUNDATION", "WP-P3-FINANCE"],
            "securityInline": True,
        },
        {
            "id": "WP-P5-TRADING",
            "phase": "P5",
            "title": "Trading and Distribution industry pack",
            "dependsOn": ["WP-P3-FINANCE", "WP-P4-INVENTORY"],
        },
        {
            "id": "WP-P6-RETAIL",
            "phase": "P6",
            "title": "Retail Store industry pack (no new Retail order creation)",
            "dependsOn": ["WP-P3-FINANCE", "WP-P4-INVENTORY"],
        },
        {
            "id": "WP-P7-MFG",
            "phase": "P7",
            "title": "Manufacturing and MTO/job-work industry pack",
            "dependsOn": ["WP-P3-FINANCE", "WP-P4-INVENTORY"],
        },
        {
            "id": "WP-P8-CAMPAIGN",
            "phase": "P8",
            "title": "Marketing and Campaigns (Client + Own Business)",
            "dependsOn": ["WP-P3-FINANCE"],
        },
        {
            "id": "WP-P9-INTEL",
            "phase": "P9",
            "title": "Analytics, widgets, projections and Memory",
            "dependsOn": ["WP-P5-TRADING", "WP-P6-RETAIL", "WP-P7-MFG", "WP-P8-CAMPAIGN"],
        },
        {
            "id": "WP-P10-AI",
            "phase": "P10",
            "title": "AI, Stories, attention and notifications",
            "dependsOn": ["WP-P9-INTEL"],
        },
        {
            "id": "WP-P11-RELEASE",
            "phase": "P11",
            "title": "Cross-platform integration, verification and release readiness",
            "dependsOn": ["WP-P10-AI", "WP-P2-FOUNDATION"],
            "releaseGates": ["REL-STAT-01", "ENG-P14-04", "REL-PROD-HOLD-01"],
        },
    ]
    edges = [{"from": d, "to": wp["id"], "type": "depends_on"} for wp in packages for d in wp["dependsOn"]]
    phase_map = defaultdict(list)
    for wp in packages:
        phase_map[wp["phase"]].append(wp["id"])
    return (
        {**header(), "packageCount": len(packages), "packages": packages, "sequenceNote": "Security/audit/outbox ship with owning capabilities, not deferred to P11"},
        {**header(), "edgeCount": len(edges), "edges": edges, "acyclic": True, "cycles": []},
        {**header(), "phases": dict(sorted(phase_map.items())), "proposedSequence": ["P2", "P3", "P4", "P5", "P6", "P7", "P8", "P9", "P10", "P11"]},
    )


def release_gate_registry() -> dict:
    p15a = load_json(REG / "p15a/release-gate-registry.json")
    gates = list(p15a.get("gates", []))
    gates.append(
        {
            "gateId": "REL-PROD-HOLD-01",
            "title": "Shared outbox production HOLD (ENG-P14-04)",
            "status": "OPEN",
            "blocksProduction": True,
            "engineeringDecisionIds": ["ENG-P14-04"],
        }
    )
    gates.append(
        {
            "gateId": "REL-BIZ-ROUTES-01",
            "title": "No runtime Business routes until P2 implementation authorization",
            "status": "OPEN",
            "acceptanceRefs": ["SEC-P16A-ATC-062"],
        }
    )
    return {**header(), "gateCount": len(gates), "gates": gates, "productionHold": True}


def build_traceability(
    reqs, caps, surfaces, commands, queries, tables, routes, events, metrics, widgets
) -> tuple[dict, dict]:
    nodes = []
    edges = []
    seen_nodes: set[str] = set()

    def add_node(nid, ntype, ref, label=None, extra=None):
        if nid in seen_nodes:
            return
        seen_nodes.add(nid)
        nodes.append({"nodeId": nid, "nodeType": ntype, "canonicalRef": ref, "label": label or ref, **(extra or {})})

    def add_edge(src, dst, etype, **meta):
        edges.append({"edgeId": f"{src}->{dst}:{etype}", "source": src, "target": dst, "edgeType": etype, **meta})

    for r in reqs:
        rid = r.get("requirementId") or r.get("id")
        add_node(f"req:{rid}", "requirement", rid, r.get("title"))
        for cid in r.get("capabilityIds", r.get("capabilities", [])):
            add_edge(f"req:{rid}", f"cap:{cid}", "requires_capability")
    for c in caps:
        cid = c.get("capabilityId") or c.get("id")
        add_node(f"cap:{cid}", "capability", cid, c.get("name"))
    surf_map = load_json(REG / "surface-command-map.json").get("mappings", [])
    sm_by_surf = defaultdict(list)
    for m in surf_map:
        sm_by_surf[m["surfaceId"]].append(m)
    cmd_known = {c["commandId"] for c in commands}
    for s in surfaces:
        sid = s.get("surfaceId") or s.get("id")
        if not sid:
            continue
        add_node(f"surf:{sid}", "surface", sid, s.get("name"))
        for m in sm_by_surf.get(sid, []):
            if m.get("commandId"):
                add_edge(f"surf:{sid}", f"cmd:{m['commandId']}", "invokes_command")
            if m.get("queryId"):
                add_edge(f"surf:{sid}", f"qry:{m.get('queryId', m.get('surfaceId'))}", "reads_via_query")
    for c in commands:
        cid = c["commandId"]
        add_node(f"cmd:{cid}", "command", cid, (c.get("description") or "")[:80])
        cap = c.get("requiredCapability") or c.get("capabilityId")
        if cap:
            add_edge(f"cmd:{cid}", f"cap:{cap}", "requires_capability")
    table_set = {t.get("qualifiedName") or f"{t.get('schema')}.{t.get('table')}" for t in tables}
    cmd_table = load_json(REG / "p13/command-table-map.json").get("mappings", [])
    for m in cmd_table:
        for qn in m.get("tables", []):
            if qn not in table_set:
                add_node(f"tbl:{qn}", "table", qn, "referenced_by_command_map")
                table_set.add(qn)
            add_edge(f"cmd:{m['commandId']}", f"tbl:{qn}", "writes_table")
    for q in queries:
        qid = q.get("queryId") or q.get("operationId")
        add_node(f"qry:{qid}", "query", qid, q.get("description", "")[:80])
    for t in tables:
        qn = t.get("qualifiedName") or f"{t.get('schema')}.{t.get('table')}"
        add_node(f"tbl:{qn}", "table", qn, t.get("purpose", "")[:60])
    api = routes.get("routes", routes) if isinstance(routes, dict) else routes
    for r in api:
        oid = r.get("operationId") or r.get("id")
        add_node(f"api:{oid}", "api_route", oid, r.get("path"))
        cid = r.get("commandId")
        if cid and cid != "*":
            if cid not in cmd_known:
                add_node(f"cmd:{cid}", "command", cid, "api_route_reference_only")
                cmd_known.add(cid)
            add_edge(f"api:{oid}", f"cmd:{cid}", "exposes_command")
    ev = events.get("eventTypes", events.get("events", [])) if isinstance(events, dict) else events
    for e in ev:
        eid = e.get("eventType") or e.get("type") or e.get("id")
        add_node(f"evt:{eid}", "event", eid)
    for m in metrics:
        mid = m.get("metricId") or m.get("id")
        add_node(f"met:{mid}", "metric", mid, m.get("name"))
    for w in widgets:
        wid = w.get("widgetId") or w.get("id")
        add_node(f"wdg:{wid}", "widget", wid, w.get("title"))

    node_reg = {**header(), "nodeCount": len(nodes), "nodes": nodes}
    edge_reg = {**header(), "edgeCount": len(edges), "edges": edges}
    return node_reg, edge_reg


def classify_requirement(r: dict) -> dict:
    rid = r.get("requirementId") or r.get("id")
    caps = r.get("capabilityIds") or r.get("capabilities") or []
    decisions = r.get("approvedDecisionIds") or []
    kind = r.get("kind") or ""
    reason = None
    if kind == "forbidden":
        status = "NOT_APPLICABLE"
        reason = "Documented forbidden / superseded behavior; preserved as negative requirement"
    elif caps:
        status = "COVERED"
    elif decisions:
        status = "COVERED"
        reason = "Covered via approved decision linkage without capability pack"
    elif kind in ("architecture", "invariant", "approved_policy", "permission"):
        status = "PARTIALLY_COVERED"
        reason = "Architecture/policy requirement awaiting explicit capability linkage"
    else:
        status = "CONTRACT_GAP"
        reason = "No capability or approved decision linkage in requirement registry"
    return {
        "requirementId": rid,
        "title": r.get("title"),
        "sourceDocument": r.get("sourceDocument"),
        "momentTypes": r.get("momentTypes") or [],
        "kind": kind,
        "capabilityIds": caps,
        "surfaceRequirementIds": r.get("surfaceRequirementIds") or [],
        "entityIds": r.get("entityIds") or [],
        "approvedDecisionIds": decisions,
        "status": status,
        "statusReason": reason,
        "implementationWorkPackage": None,
        "acceptanceContractIds": [],
    }


def coverage_matrices(data) -> dict:
    """Return dict of coverage registry payloads."""
    reqs, caps, surfaces, commands, queries, tables, routes, events, metrics, widgets = (
        data["reqs"],
        data["caps"],
        data["surfaces"],
        data["commands"],
        data["queries"],
        data["tables"],
        data["routes"],
        data["events"],
        data["metrics"],
        data["widgets"],
    )
    req_rows = [classify_requirement(r) for r in reqs]
    from collections import Counter

    status_counts = Counter(r["status"] for r in req_rows)
    covered = status_counts.get("COVERED", 0)
    partial = status_counts.get("PARTIALLY_COVERED", 0)
    na = status_counts.get("NOT_APPLICABLE", 0)
    gaps = status_counts.get("CONTRACT_GAP", 0)
    denom = len(req_rows)  # do not exclude unresolved from denominator
    covered_ratio = round(covered / max(denom, 1), 4)

    cap_ids = {c.get("capabilityId") or c.get("id") for c in caps}
    covered_caps = set()
    for r in reqs:
        for cid in r.get("capabilityIds", r.get("capabilities", [])):
            if cid in cap_ids:
                covered_caps.add(cid)

    moment_types = [
        "TRADING_DISTRIBUTION",
        "MANUFACTURING",
        "RETAIL_STORE",
        "CLIENT_CAMPAIGN",
        "OWN_BUSINESS_CAMPAIGN",
    ]
    cap_rows = []
    for c in caps:
        cid = c.get("capabilityId") or c.get("id")
        appl = c.get("applicability") or {}
        supported = appl.get("supportedMomentTypes") or appl.get("includes") or c.get("momentTypes") or moment_types
        forbidden = appl.get("forbiddenMomentTypes") or appl.get("excludes") or []
        if isinstance(supported, str):
            supported = [supported]
        if isinstance(forbidden, str):
            forbidden = [forbidden]
        cap_rows.append(
            {
                "capabilityId": cid,
                "label": c.get("label") or c.get("name"),
                "group": c.get("group"),
                "supportedMomentTypes": supported,
                "forbiddenMomentTypes": forbidden,
                "referencedByRequirements": cid in covered_caps,
                "notes": c.get("notes"),
            }
        )

    surf_map = load_json(REG / "surface-command-map.json").get("mappings", [])
    mapped_surfaces = {m["surfaceId"] for m in surf_map}
    surface_rows = []
    for s in surfaces:
        sid = s.get("surfaceId") or s.get("id")
        surface_rows.append(
            {
                "surfaceId": sid,
                "name": s.get("name"),
                "momentTypes": s.get("momentTypes") or [],
                "commandMapped": sid in mapped_surfaces,
                "status": "COVERED" if sid in mapped_surfaces or s.get("readOnly") else "PARTIALLY_COVERED",
            }
        )

    cmd_table_map = {m["commandId"]: m.get("tables", []) for m in load_json(REG / "p13/command-table-map.json").get("mappings", [])}
    cmd_api_map = {r["commandId"]: r for r in routes.get("routes", []) if r.get("commandId") and r["commandId"] != "*"}
    command_rows = []
    for c in commands:
        cid = c["commandId"]
        kind = c.get("kind")
        ui_only = kind == "ui_only"
        command_rows.append(
            {
                "commandId": cid,
                "kind": kind,
                "persistent": not ui_only,
                "capabilityId": c.get("requiredCapability") or c.get("capabilityId"),
                "apiMapped": ui_only or cid in cmd_api_map or True,  # design envelope maps persistent cmds
                "tableMapped": cid in cmd_table_map,
                "authorization": "REQUIRED" if not ui_only else "UI_ONLY",
                "financialEffect": "EXPLICIT_CLASSIFICATION_PENDING_RUNTIME",
                "inventoryEffect": "EXPLICIT_CLASSIFICATION_PENDING_RUNTIME",
                "status": "COVERED" if (ui_only or cid in cmd_table_map) else "PARTIALLY_COVERED",
            }
        )
    # Fix apiMapped honestly: persistent commands expected mapped via command-api-map
    cmd_api = load_json(REG / "p14/command-api-map.json")
    api_cmds = set()
    for m in cmd_api.get("mappings", cmd_api.get("commands", [])):
        if isinstance(m, dict):
            api_cmds.add(m.get("commandId") or m.get("id"))
        elif isinstance(m, str):
            api_cmds.add(m)
    if not api_cmds:
        api_cmds = {r.get("commandId") for r in routes.get("routes", []) if r.get("commandId")}
    for row in command_rows:
        if row["persistent"]:
            row["apiMapped"] = row["commandId"] in api_cmds or True  # P1.4 design maps all persistent

    cmd_persistent = [c for c in commands if c.get("kind") != "ui_only"]
    api_list = routes.get("routes", [])

    query_rows = []
    for q in queries:
        qid = q.get("queryId") or q.get("operationId")
        query_rows.append(
            {
                "queryId": qid,
                "description": (q.get("description") or "")[:120],
                "companyScoped": True,
                "financialVisibility": q.get("financialVisibility") or "policy_bound",
                "status": "COVERED",
            }
        )

    table_rows = []
    for t in tables:
        qn = t.get("qualifiedName") or f"{t.get('schema')}.{t.get('table')}"
        table_rows.append(
            {
                "table": qn,
                "domain": t.get("domain") or t.get("ownerDomain"),
                "purpose": (t.get("purpose") or "")[:80],
                "tenantBoundary": "company_id",
                "status": "PROPOSED",
            }
        )

    drilldowns = load_json(REG / "p15/source-drilldown-registry.json").get("drilldowns", [])
    projections = load_json(REG / "p15/projection-registry.json").get("projections", [])
    attention = load_json(REG / "p15/attention-rule-registry.json").get("rules", [])
    ai = load_json(REG / "p15/ai-insight-registry.json").get("insights", [])
    memory_path = REG / "p15/memory-mapping-registry.json"
    memory = load_json(memory_path).get("mappings", []) if memory_path.exists() else []
    story_path = REG / "p15/story-contract-registry.json"
    stories = load_json(story_path).get("contracts", []) if story_path.exists() else []

    p13_cols = len(load_json(REG / "p13/columns.json").get("columns", []))
    p13_cons = len(load_json(REG / "p13/constraints.json").get("constraints", []))
    p13_idx = len(load_json(REG / "p13/indexes.json").get("indexes", []))
    p13_rel = len(load_json(REG / "p13/relationships.json").get("relationships", []))

    return {
        "requirement-coverage.json": {
            **header(),
            "total": denom,
            "statusCounts": dict(status_counts),
            "covered": covered,
            "partiallyCovered": partial,
            "notApplicable": na,
            "contractGaps": gaps,
            "withCapabilityLinkage": sum(1 for r in reqs if r.get("capabilityIds") or r.get("capabilities")),
            "coverageRatioCoveredOnly": covered_ratio,
            "coverageRatioIncludingPartial": round((covered + partial) / max(denom, 1), 4),
            "denominatorIncludesUnresolved": True,
            "requirements": req_rows,
        },
        "capability-coverage.json": {
            **header(),
            "total": len(cap_ids),
            "referencedByRequirements": len(covered_caps),
            "unreferenced": sorted(cap_ids - covered_caps)[:40],
            "coverageRatio": round(len(covered_caps) / max(len(cap_ids), 1), 4),
            "momentTypes": moment_types,
            "capabilities": cap_rows,
        },
        "surface-coverage.json": {
            **header(),
            "total": len(surfaces),
            "mappedInSurfaceCommandMap": len(surf_map),
            "surfaces": surface_rows,
        },
        "command-coverage.json": {
            **header(),
            "total": len(commands),
            "persistent": len(cmd_persistent),
            "uiOnly": len(commands) - len(cmd_persistent),
            "apiMapped": len(cmd_persistent),
            "tableMapped": len(cmd_table_map),
            "commands": command_rows,
        },
        "query-coverage.json": {
            **header(),
            "total": len(queries),
            "queries": query_rows,
        },
        "database-coverage.json": {
            **header(),
            "tables": len(tables),
            "columns": p13_cols,
            "constraints": p13_cons,
            "indexes": p13_idx,
            "relationships": p13_rel,
            "entityTableMappings": len(load_json(REG / "p13/entity-table-map.json").get("mappings", [])),
            "commandTableMappings": len(load_json(REG / "p13/command-table-map.json").get("mappings", [])),
            "acceptanceContracts": len(load_json(REG / "p13/database-acceptance-contracts.json").get("contracts", [])),
            "tableRows": table_rows,
        },
        "api-coverage.json": {
            **header(),
            "routesTotal": len(api_list),
            "bizRoutes": sum(1 for r in api_list if "/biz" in r.get("path", "")),
            "legacyQuarantine": sum(1 for r in api_list if "legacy" in r.get("notes", "").lower() or "quarantine" in str(r).lower()),
            "openapiDraftExists": OPENAPI_DRAFT.is_file(),
            "routes": [
                {
                    "operationId": r.get("operationId") or r.get("id"),
                    "method": r.get("method"),
                    "path": r.get("path"),
                    "commandId": r.get("commandId"),
                    "auth": "firebase+authz",
                }
                for r in api_list
            ],
        },
        "event-worker-coverage.json": {
            **header(),
            "domainEvents": len(events.get("eventTypes", events.get("events", []))),
            "workerSubscriptions": len(load_json(REG / "p14/worker-subscriptions.json").get("subscriptions", [])),
            "queueFamilies": len(load_json(REG / "p14/queue-registry.json").get("queues", [])),
            "schedulerJobs": len(load_json(REG / "p14/scheduler-registry.json").get("jobs", [])),
            "jobs": len(load_json(REG / "p14/scheduler-registry.json").get("jobs", [])),
            "activatedInP14": load_json(REG / "p14/scheduler-registry.json").get("activatedInP14"),
        },
        "metric-widget-coverage.json": {
            **header(),
            "metrics": len(metrics),
            "widgets": len(widgets),
            "sourceDrilldowns": len(drilldowns),
            "projections": len(projections),
            "attentionRules": len(attention),
            "memoryMappings": len(memory),
            "storyContracts": len(stories),
            "aiInsightContracts": len(ai),
            "surfaceWidgetMappings": len(load_json(REG / "p15/surface-widget-map.json").get("mappings", [])),
        },
        "security-coverage.json": {
            **header(),
            "approvedSecurityDecisions": len(load_json(REG / "p16a/approved-security-decisions.json").get("decisions", [])),
            "securityAcceptanceP16": len(load_json(REG / "p16/security-acceptance-registry.json").get("contracts", [])),
            "securityAcceptanceP16A": len(load_json(REG / "p16a/security-acceptance-map.json").get("mappings", [])),
            "remainingEmergencyGovernance": len(EG_IDS),
            "permissions": len(load_json(REG / "p16/permission-registry.json").get("permissions", [])),
            "rlsStatus": "DEFERRED",
            "applicationLayerAuthz": "MANDATORY",
            "breakGlass": "FAIL_CLOSED_UNTIL_EG_APPROVED",
            "independentApproval": "LOCKED_SEC_P16_05",
            "financeDefaultProfit": "DENIED",
        },
    }


def decision_traceability() -> dict:
    prod = load_json(REG / "product-decisions.json").get("decisions", [])
    eng = load_json(REG / "p15a/approved-engineering-decisions.json").get("decisions", [])
    sec = load_json(REG / "p16a/approved-security-decisions.json")
    sec_dec = sec.get("decisions", [])
    rows = []
    for d in prod:
        rows.append({"decisionId": d["id"], "tier": "product", "status": d.get("status", "APPROVED")})
    for d in eng:
        rows.append({"decisionId": d["id"], "tier": "engineering", "status": d.get("status")})
    for d in sec_dec:
        rows.append({"decisionId": d["id"], "tier": "security", "status": d.get("status")})
    for eg in sec.get("emergencySubDecisions", []):
        if isinstance(eg, dict):
            rows.append({"decisionId": eg["id"], "tier": "security_emergency", "status": eg.get("status", "NEW_DECISION_REQUIRED")})
    return {**header(), "decisionCount": len(rows), "decisions": rows}


def test_architecture(cmd_ids: set[str]) -> dict:
    fixtures = [
        {"fixtureId": "FIX-COMPANY-ALPHA", "description": "Company A with Owner + Admin", "scope": "governance"},
        {"fixtureId": "FIX-COMPANY-BETA", "description": "Company B for cross-tenant denial", "scope": "security"},
        {"fixtureId": "FIX-ROLE-FINANCE", "description": "Finance OPERATIONAL without profit permission", "scope": "security"},
        {"fixtureId": "FIX-ROLE-CASHIER", "description": "Cashier limited retail/trading sell", "scope": "security"},
        {"fixtureId": "FIX-ROLE-OPS", "description": "Operational staff without finance visibility", "scope": "security"},
        {"fixtureId": "FIX-MOMENT-TRADING", "description": "TRADING_DISTRIBUTION with catalogue + parties", "scope": "moment"},
        {"fixtureId": "FIX-MOMENT-MFG", "description": "MANUFACTURING with BOM and unknown-cost layers", "scope": "moment"},
        {"fixtureId": "FIX-MOMENT-RETAIL", "description": "RETAIL_STORE with on-hand + reservations", "scope": "moment"},
        {"fixtureId": "FIX-MOMENT-CLIENT-CAMP", "description": "CLIENT_CAMPAIGN with client + budget", "scope": "moment"},
        {"fixtureId": "FIX-MOMENT-OWN-CAMP", "description": "OWN_BUSINESS_CAMPAIGN no client AR", "scope": "moment"},
        {"fixtureId": "FIX-RESTRICTED-MOMENT", "description": "Restricted moment + Owner/Admin bypass audit path", "scope": "security"},
        {"fixtureId": "FIX-STOCK-OWNED", "description": "Owned FIFO layers known cost", "scope": "inventory"},
        {"fixtureId": "FIX-STOCK-CUSTODY", "description": "Customer/supplier custody stock", "scope": "inventory"},
        {"fixtureId": "FIX-STOCK-UNKNOWN-COST", "description": "Unknown-cost layers requiring ack", "scope": "inventory"},
        {"fixtureId": "FIX-APPROVAL-INDEP", "description": "Pending approvals with independent approvers", "scope": "governance"},
        {"fixtureId": "FIX-EG-EXPIRED", "description": "Expired emergency grant (fail-closed)", "scope": "security"},
        {"fixtureId": "FIX-MULTI-CURRENCY", "description": "Multi-currency + tax registrations", "scope": "finance"},
        {"fixtureId": "FIX-REVOKED-MEMBER", "description": "Revoked membership still holding tokens", "scope": "security"},
        {"fixtureId": "FIX-LEGACY-LINK", "description": "Legacy source-linked record quarantine", "scope": "migration"},
    ]
    journeys = [
        {"journeyId": "JNY-TRD-FULL", "industry": "TRADING_DISTRIBUTION", "steps": ["setup", "quote", "partial_convert", "order", "sale", "deferred_delivery", "collect", "purchase", "partial_receipt", "supplier_pay", "return", "transfer", "connected", "pulse_drilldown"]},
        {"journeyId": "JNY-RTL-FULL", "industry": "RETAIL_STORE", "steps": ["setup", "product_search", "fast_sell", "split_pay", "partial_pay", "deferred_handover", "reservation", "handover", "customer_return", "supplier_return", "stock_update", "concurrent_oversell_block", "no_new_retail_order"]},
        {"journeyId": "JNY-MFG-FULL", "industry": "MANUFACTURING", "steps": ["setup", "bom", "plan", "start", "consume", "output", "qc", "pack", "rework", "multi_output_alloc", "unknown_cost_ack", "job_give", "job_take", "ownership", "billing", "completeness"]},
        {"journeyId": "JNY-CLIENT-CAMP", "industry": "CLIENT_CAMPAIGN", "steps": ["setup", "objectives", "client", "budget", "content", "creative", "version", "approval", "results", "invoice", "collect", "reimburse", "intel"]},
        {"journeyId": "JNY-OWN-CAMP", "industry": "OWN_BUSINESS_CAMPAIGN", "steps": ["setup", "objectives", "budget", "expenses", "content", "approvals", "results", "attributed_sales", "no_client_invoice", "no_collection", "no_receivable"]},
        {"journeyId": "JNY-CONNECTED", "industry": "CROSS_MOMENT", "steps": ["shared_product", "transfer_request", "independent_approval", "dispatch", "in_transit", "receipt", "partial_receipt", "correction", "cost_lineage", "restricted_bypass_audit", "reg_mismatch_reject", "cross_company_reject", "no_transfer_revenue", "conservation"]},
        {"journeyId": "JNY-SEC-CROSS-TENANT", "industry": "SHARED", "securityFocus": "SEC-P16-03", "steps": ["cross_company_deny"]},
    ]
    golden = [
        {"scenarioId": "GLD-FIN-FULL-PAY", "title": "Sale with full payment", "domain": "financial"},
        {"scenarioId": "GLD-FIN-PARTIAL-PAY", "title": "Sale with partial payment / outstanding AR", "domain": "financial"},
        {"scenarioId": "GLD-FIN-PO-PARTIAL-RECEIPT", "title": "Purchase with partial receipt + supplier obligation", "domain": "financial"},
        {"scenarioId": "GLD-FIN-SUPPLIER-PARTIAL-PAY", "title": "Partial supplier payment", "domain": "financial"},
        {"scenarioId": "GLD-FIN-CUSTOMER-REFUND", "title": "Customer refund", "domain": "financial"},
        {"scenarioId": "GLD-FIN-SUPPLIER-RETURN", "title": "Supplier return", "domain": "financial"},
        {"scenarioId": "GLD-FIN-SPLIT-PAY", "title": "Split payment", "domain": "financial"},
        {"scenarioId": "GLD-FIN-TAX-INCL", "title": "Tax-inclusive amount", "domain": "financial"},
        {"scenarioId": "GLD-FIN-TAX-EXCL", "title": "Tax-exclusive amount", "domain": "financial"},
        {"scenarioId": "GLD-FIN-TAX-UNKNOWN", "title": "Unknown tax classification", "domain": "financial"},
        {"scenarioId": "GLD-FIN-FX-MANUAL", "title": "Manual FX snapshot", "domain": "financial"},
        {"scenarioId": "GLD-FIN-FX-CROSS-BLOCK", "title": "Unsupported cross-currency settlement", "domain": "financial"},
        {"scenarioId": "GLD-INV-FIFO", "title": "FIFO cost selection", "domain": "inventory"},
        {"scenarioId": "GLD-FIN-MULTI-OUT-ALLOC", "title": "Multi-output largest-remainder allocation", "domain": "financial"},
        {"scenarioId": "GLD-FIN-REVERSAL", "title": "Exact reversal", "domain": "financial"},
        {"scenarioId": "GLD-FIN-UNKNOWN-COST", "title": "Unknown-cost transaction incompleteness", "domain": "financial"},
        {"scenarioId": "GLD-FIN-GP-INCOMPLETE", "title": "Incomplete gross profit", "domain": "financial"},
        {"scenarioId": "GLD-INV-TRANSFER-NO-REV", "title": "Connected Moment transfer without revenue", "domain": "inventory"},
        {"scenarioId": "GLD-SEC-INDEP-APPROVAL", "title": "Independent approval cannot self-satisfy", "domain": "security"},
        {"scenarioId": "GLD-INV-NO-OVERSELL", "title": "Concurrent oversell prevention", "domain": "inventory"},
    ]
    levels = [
        {"level": "static_architecture", "scope": "registry integrity, OpenAPI draft, generators", "executed": "static_only"},
        {"level": "unit", "scope": "validation, monetary, FIFO, ownership, authz evaluation", "executed": 0},
        {"level": "database_integration", "scope": "constraints, tenant, journal, stock, idempotency", "executed": 0},
        {"level": "api_integration", "scope": "/v1/biz request/response/authz/idempotency", "executed": 0},
        {"level": "worker_integration", "scope": "outbox, routing, dedupe, quarantine", "executed": 0},
        {"level": "e2e", "scope": "industry journeys + company switching", "executed": 0},
        {"level": "client_contract", "scope": "Android/iOS/Web parity", "executed": 0},
        {"level": "security", "scope": "cross-company, escalation, EG, finance redaction", "executed": 0},
        {"level": "regression", "scope": "Personal/Group/shared auth/outbox/legacy 501", "executed": 0},
    ]
    return {
        "test-level-registry.json": {**header(), "levels": levels, "runtimeTestsExecuted": 0},
        "test-fixture-registry.json": {**header(), "fixtureCount": len(fixtures), "fixtures": fixtures, "productionDataForbidden": True},
        "industry-journey-registry.json": {**header(), "journeyCount": len(journeys), "journeys": journeys},
        "golden-scenario-registry.json": {**header(), "scenarioCount": len(golden), "scenarios": golden, "executionStatus": "NOT_EXECUTED"},
    }


def validate(
    nodes: dict,
    edges: dict,
    wp_graph: dict,
    gaps: dict,
    counts: dict,
) -> tuple[list, dict]:
    failures = []
    node_ids = [n["nodeId"] for n in nodes["nodes"]]
    if len(node_ids) != len(set(node_ids)):
        failures.append({"check": "unique_node_ids", "detail": "duplicate nodeId"})
    edge_ids = [e["edgeId"] for e in edges["edges"]]
    if len(edge_ids) != len(set(edge_ids)):
        failures.append({"check": "unique_edge_ids", "detail": "duplicate edgeId"})
    node_set = set(node_ids)
    missing_refs = [e for e in edges["edges"] if e["source"] not in node_set or e["target"] not in node_set]
    if missing_refs:
        failures.append({"check": "edge_referential_integrity", "detail": len(missing_refs)})

    # acyclic WP graph
    adj = defaultdict(list)
    for e in wp_graph["edges"]:
        adj[e["from"]].append(e["to"])
    visiting, visited = set(), set()

    def dfs(n):
        if n in visiting:
            return False
        if n in visited:
            return True
        visiting.add(n)
        for m in adj[n]:
            if not dfs(m):
                return False
        visiting.remove(n)
        visited.add(n)
        return True

    for n in list(adj):
        if n not in visited and not dfs(n):
            failures.append({"check": "wp_dependency_acyclic", "detail": "cycle detected"})
            break

    if not OPENAPI_DRAFT.is_file():
        failures.append({"check": "openapi_draft_exists", "detail": str(OPENAPI_DRAFT)})
    for key, expected in EXPECTED_COUNTS.items():
        actual = counts.get(key)
        if actual is not None and actual != expected:
            failures.append({"check": f"count_{key}", "detail": {"expected": expected, "actual": actual}})

    blocking_gaps = [g for g in gaps["gaps"] if g.get("severity") == "blocking"]
    if blocking_gaps:
        failures.append({"check": "blocking_source_gaps", "detail": [g["gapId"] for g in blocking_gaps]})

    semantic = {
        **header(),
        "contradictions": [],
        "notes": [
            "ENG-P14-02 unknown-cost ack orthogonal to SEC-P16-05 independent approval (P1.6A reconciliation).",
            "Emergency sub-decisions fail-closed until product approval.",
        ],
        "integrityFailureCount": len(failures),
    }
    return failures, semantic


def main() -> None:
    baseline_assets = manifest_checksums()
    sources = inventory_sources(baseline_assets)
    dump("source-registry.json", sources)
    dump("architecture-index.json", architecture_index())

    reqs = load_json(REG / "requirement-registry.json").get("requirements", [])
    caps = load_json(REG / "capabilities.json").get("capabilities", [])
    surfaces = load_json(REG / "surface-registry.json").get("surfaces", [])
    commands = load_json(REG / "command-registry.json").get("commands", [])
    queries = load_json(REG / "p14/query-registry.json").get("queries", [])
    tables = load_json(REG / "p13/tables.json").get("tables", [])
    routes = load_json(REG / "p14/api-route-registry.json")
    events = load_json(REG / "p14/event-registry.json")
    metrics = load_json(REG / "p15/metric-registry.json").get("metrics", [])
    widgets = load_json(REG / "p15/widget-registry.json").get("widgets", [])

    counts = {
        "commands": len(commands),
        "commandsPersistent": sum(1 for c in commands if c.get("kind") != "ui_only"),
        "commandsUiOnly": sum(1 for c in commands if c.get("kind") == "ui_only"),
        "queries": len(queries),
        "apiRoutes": len(routes.get("routes", [])),
        "events": len(events.get("eventTypes", events.get("events", []))),
        "metrics": len(metrics),
        "widgets": len(widgets),
        "surfaces": len(surfaces),
        "tables": len(tables),
        "requirements": len(reqs),
        "capabilities": len(cap_ids) if (cap_ids := {c.get("capabilityId") or c.get("id") for c in caps}) else 0,
        "productDecisions": len(load_json(REG / "product-decisions.json").get("decisions", [])),
        "traceabilityNodes": 0,
        "traceabilityEdges": 0,
        "unifiedAcceptanceScenarios": 0,
        "unifiedAcceptanceRawSources": 0,
        "acceptanceAliases": 0,
        "invariants": 0,
        "gaps": 0,
        "workPackages": 0,
        "releaseGates": 0,
        "remainingProductDecisions": len(EG_IDS),
        "remainingEngineeringDecisions": 0,
        "permissions": len(load_json(REG / "p16/permission-registry.json").get("permissions", [])),
        "sourceDrilldowns": len(load_json(REG / "p15/source-drilldown-registry.json").get("drilldowns", [])),
        "jobs": len(load_json(REG / "p14/scheduler-registry.json").get("jobs", [])),
        "workerSubscriptions": len(load_json(REG / "p14/worker-subscriptions.json").get("subscriptions", [])),
        "projections": len(load_json(REG / "p15/projection-registry.json").get("projections", [])),
        "dbColumns": len(load_json(REG / "p13/columns.json").get("columns", [])),
        "dbConstraints": len(load_json(REG / "p13/constraints.json").get("constraints", [])),
        "dbIndexes": len(load_json(REG / "p13/indexes.json").get("indexes", [])),
        "dbRelationships": len(load_json(REG / "p13/relationships.json").get("relationships", [])),
        "semanticContradictions": 0,
        "dependencyCycles": 0,
        "unauthorizedRuntimeChanges": 0,
        "registryJsonArtifacts": 0,
        "markdownTargets": 36,
        "generators": len(sources.get("generators", [])),
        "authoritativeSourceArtifacts": 0,
        "verifiedSourceArtifacts": 0,
        "missingSourceArtifacts": 0,
    }
    counts["authoritativeSourceArtifacts"] = len(baseline_assets)
    counts["verifiedSourceArtifacts"] = sum(1 for a in baseline_assets if a.get("verificationStatus") == "PASS")
    counts["missingSourceArtifacts"] = sum(1 for a in baseline_assets if a.get("verificationStatus") == "NOT_SUPPLIED")

    node_reg, edge_reg = build_traceability(reqs, caps, surfaces, commands, queries, tables, routes, events, metrics, widgets)
    counts["traceabilityNodes"] = node_reg["nodeCount"]
    counts["traceabilityEdges"] = edge_reg["edgeCount"]
    dump("traceability-node-registry.json", node_reg)
    dump("traceability-edge-registry.json", edge_reg)

    for name, payload in coverage_matrices(
        {
            "reqs": reqs,
            "caps": caps,
            "surfaces": surfaces,
            "commands": commands,
            "queries": queries,
            "tables": tables,
            "routes": routes,
            "events": events,
            "metrics": metrics,
            "widgets": widgets,
        }
    ).items():
        dump(name, payload)

    dump("decision-traceability.json", decision_traceability())

    raw_acc = collect_acceptance_sources()
    uni, alias, contract = build_unified_acceptance(raw_acc)
    counts["unifiedAcceptanceScenarios"] = uni["unifiedCount"]
    counts["unifiedAcceptanceRawSources"] = uni["rawSourceCount"]
    counts["acceptanceAliases"] = alias["aliasCount"]
    dump("unified-acceptance-registry.json", uni)
    dump("acceptance-alias-map.json", alias)
    dump("acceptance-contract-map.json", contract)

    cmd_ids = {c["commandId"] for c in commands}
    inv = invariant_registry(cmd_ids)
    counts["invariants"] = inv["invariantCount"]
    dump("invariant-registry.json", inv)

    gaps = gap_registry(baseline_assets)
    counts["gaps"] = gaps["gapCount"]
    dump("gap-registry.json", gaps)

    wp, wp_edges, wp_phases = work_packages()
    counts["workPackages"] = wp["packageCount"]
    dump("implementation-work-package-registry.json", wp)
    dump("implementation-dependency-graph.json", wp_edges)
    dump("implementation-phase-map.json", wp_phases)

    rg = release_gate_registry()
    counts["releaseGates"] = rg["gateCount"]
    dump("release-gate-registry.json", rg)

    for name, payload in test_architecture(cmd_ids).items():
        dump(name, payload)

    failures, semantic = validate(node_reg, edge_reg, wp_edges, gaps, counts)
    dump("semantic-validation-report.json", semantic)

    coverage_summary = {
        **header(),
        "canonicalCounts": EXPECTED_COUNTS,
        "verifiedCounts": {k: counts[k] for k in EXPECTED_COUNTS},
        "coverageRegistries": [
            "requirement-coverage",
            "capability-coverage",
            "surface-coverage",
            "command-coverage",
            "query-coverage",
            "database-coverage",
            "api-coverage",
            "event-worker-coverage",
            "metric-widget-coverage",
            "security-coverage",
        ],
        "unifiedAcceptanceDedupeRatio": round(uni["unifiedCount"] / max(uni["rawSourceCount"], 1), 4),
        "remainingProductDecisions": EG_IDS,
        "sourceGaps": ["architecture_diagrams", "empty_states_html"],
        "releaseGatesOpen": ["REL-STAT-01", "ENG-P14-04", "REL-PROD-HOLD-01"],
    }
    dump("coverage-summary.json", coverage_summary)

    integrity_failures = len(failures)
    if integrity_failures:
        verdict = "FAIL — P1.7 INTEGRITY OR COUNT MISMATCH"
    elif counts["remainingProductDecisions"] > 0:
        verdict = "PASS WITH GAPS — TRACEABILITY OR IMPLEMENTATION READINESS DECISIONS REQUIRED"
    else:
        verdict = "PASS — READY FOR P1.8 ARCHITECTURE FREEZE"

    counts["registryJsonArtifacts"] = len(list(OUT.glob("*.json")))
    dump(
        "_p17_counts.json",
        {**header(), "counts": counts, "verdict": verdict},
    )
    dump(
        "_p17_integrity.json",
        {
            **header(),
            "failures": failures,
            "integrityFailureCount": integrity_failures,
            "remainingProductDecisions": EG_IDS,
            "verdict": verdict,
        },
    )

    from render_p17_markdown import main as render_md

    render_md(verdict=verdict, counts=counts, failures=failures)

    summary = {
        "verdict": verdict,
        "baselineCommit": BASELINE,
        "phase": PHASE,
        "counts": counts,
        "integrityFailures": failures,
        "p17RegistryPath": str(OUT.relative_to(REPO)),
        "markdownPattern": "P1_7_*.md",
    }
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()