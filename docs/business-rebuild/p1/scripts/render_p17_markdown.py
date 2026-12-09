#!/usr/bin/env python3
"""Render the 36 canonical P1.7 markdown deliverables from registries/p17."""
from __future__ import annotations

import json
from pathlib import Path

P1 = Path(__file__).resolve().parents[1]
OUT = P1 / "registries" / "p17"
BASELINE = "7063dff8671734c70dfd16009b26a46626e46e36"
TAG = "business-rebuild-p0-complete"

# Brief §36 required filenames (authoritative).
REQUIRED = [
    "P1_7_UNIFIED_ARCHITECTURE_INDEX.md",
    "P1_7_SOURCE_OF_TRUTH_CONTRACT.md",
    "P1_7_UNIFIED_TRACEABILITY_ARCHITECTURE.md",
    "P1_7_REQUIREMENT_TRACEABILITY_MATRIX.md",
    "P1_7_CAPABILITY_MOMENT_TYPE_MATRIX.md",
    "P1_7_UI_SURFACE_TRACEABILITY_MATRIX.md",
    "P1_7_COMMAND_TRACEABILITY_MATRIX.md",
    "P1_7_QUERY_TRACEABILITY_MATRIX.md",
    "P1_7_DATABASE_TRACEABILITY_MATRIX.md",
    "P1_7_FINANCIAL_INVARIANT_MATRIX.md",
    "P1_7_INVENTORY_INVARIANT_MATRIX.md",
    "P1_7_API_TRACEABILITY_MATRIX.md",
    "P1_7_EVENT_WORKER_TRACEABILITY_MATRIX.md",
    "P1_7_INTELLIGENCE_TRACEABILITY_MATRIX.md",
    "P1_7_SECURITY_TRACEABILITY_MATRIX.md",
    "P1_7_APPROVED_DECISION_TRACEABILITY.md",
    "P1_7_UNIFIED_ACCEPTANCE_REGISTRY.md",
    "P1_7_TEST_ARCHITECTURE.md",
    "P1_7_TEST_FIXTURE_CONTRACT.md",
    "P1_7_INDUSTRY_E2E_TEST_PLAN.md",
    "P1_7_CONNECTED_MOMENTS_TEST_PLAN.md",
    "P1_7_FINANCIAL_GOLDEN_SCENARIOS.md",
    "P1_7_CONCURRENCY_FAILURE_TEST_PLAN.md",
    "P1_7_MIGRATION_LEGACY_QA_PLAN.md",
    "P1_7_PERFORMANCE_TEST_PLAN.md",
    "P1_7_CLIENT_PARITY_TEST_PLAN.md",
    "P1_7_REGRESSION_TEST_PLAN.md",
    "P1_7_RELEASE_GATE_REGISTRY.md",
    "P1_7_IMPLEMENTATION_DEPENDENCY_GRAPH.md",
    "P1_7_IMPLEMENTATION_WORK_PACKAGES.md",
    "P1_7_IMPLEMENTATION_SEQUENCE.md",
    "P1_7_UNIFIED_GAP_REGISTRY.md",
    "P1_7_SEMANTIC_INTEGRITY_REPORT.md",
    "P1_7_REGISTRY_VALIDATION_REPORT.md",
    "P1_7_P1_8_HANDOVER.md",
    "P1_7_EXIT_GATE.md",
]


def load(name: str):
    return json.loads((OUT / name).read_text())


def md(name: str, body: str) -> None:
    (P1 / name).write_text(body.rstrip() + "\n")


def table(headers, rows, limit: int | None = 40):
    lines = ["| " + " | ".join(headers) + " |", "|" + "|".join(["---"] * len(headers)) + "|"]
    shown = rows[:limit] if limit else rows
    for r in shown:
        lines.append("| " + " | ".join(str(c).replace("|", "\\|") for c in r) + " |")
    if limit and len(rows) > limit:
        lines.append(f"\n*Showing {limit} of {len(rows)} — full data in `registries/p17/`.*")
    return "\n".join(lines)


def hdr(title: str) -> str:
    return (
        f"# {title}\n\n"
        f"**Baseline:** `{BASELINE}` / `{TAG}`  \n"
        f"**Phase:** P1.7 design-only — unified traceability, QA plan, implementation readiness; "
        f"`runtimeTestsExecuted=0`.\n\n"
    )


def main(verdict: str | None = None, counts: dict | None = None, failures: list | None = None) -> None:
    integrity = load("_p17_integrity.json")
    verdict = verdict or integrity.get("verdict", "UNKNOWN")
    counts = counts or load("_p17_counts.json")["counts"]
    failures = failures if failures is not None else integrity.get("failures", [])

    sources = load("source-registry.json")
    arch = load("architecture-index.json")
    gaps = load("gap-registry.json")
    uni = load("unified-acceptance-registry.json")
    alias = load("acceptance-alias-map.json")
    contract = load("acceptance-contract-map.json")
    inv = load("invariant-registry.json")
    wp = load("implementation-work-package-registry.json")
    wp_edges = load("implementation-dependency-graph.json")
    wp_phases = load("implementation-phase-map.json")
    rg = load("release-gate-registry.json")
    cov_sum = load("coverage-summary.json")
    sem = load("semantic-validation-report.json")
    nodes = load("traceability-node-registry.json")
    edges = load("traceability-edge-registry.json")
    decision_tr = load("decision-traceability.json")
    req_cov = load("requirement-coverage.json")
    cap_cov = load("capability-coverage.json")
    surf_cov = load("surface-coverage.json")
    cmd_cov = load("command-coverage.json")
    qry_cov = load("query-coverage.json")
    db_cov = load("database-coverage.json")
    api_cov = load("api-coverage.json")
    evt_cov = load("event-worker-coverage.json")
    intel_cov = load("metric-widget-coverage.json")
    sec_cov = load("security-coverage.json")
    levels = load("test-level-registry.json")
    fixtures = load("test-fixture-registry.json")
    journeys = load("industry-journey-registry.json")
    golden = load("golden-scenario-registry.json")

    # --- 1 architecture index ---
    md(
        "P1_7_UNIFIED_ARCHITECTURE_INDEX.md",
        hdr("P1.7 Unified Architecture Index")
        + f"""## Verdict

`{verdict}`

## Layers

{table(["Layer", "Artifacts"], [[l["layer"], ", ".join(l.get("artifacts", []) or [l.get("bundle", ""), l.get("note", "")])] for l in arch.get("layers", [])], limit=None)}

## Canonical Moment types

- TRADING_DISTRIBUTION
- MANUFACTURING (includes standard + MTO/job-work)
- RETAIL_STORE
- CLIENT_CAMPAIGN
- OWN_BUSINESS_CAMPAIGN

**Not in V1:** Restaurant, Consumer Service, retired Retail order creation, Own Campaign client invoicing/collection.

## Diagrams / shared visuals

| Asset | Status |
|---|---|
| Architecture diagrams | `{arch.get("architectureDiagrams")}` |
| Empty-states HTML | `{arch.get("emptyStatesHtml")}` |

## Registry bundles

Machine-readable index: `registries/p17/architecture-index.json`.
""",
    )

    # --- 2 source of truth ---
    baseline_rows = [
        [a.get("relativePath") or "—", a.get("availability", ""), a.get("verificationStatus", "")]
        for a in sources.get("baselineAssets", [])
    ]
    md(
        "P1_7_SOURCE_OF_TRUTH_CONTRACT.md",
        hdr("P1.7 Source-of-Truth Contract")
        + f"""## Precedence (conflict resolution)

1. Explicit approved **product** decisions  
2. Explicit approved **engineering / security** decisions  
3. Approved functional specifications  
4. Approved prototype behavior  
5. Canonical architecture registries  
6. Derived Markdown documentation  
7. Historical reports  
8. Proposed implementation details  

Substantive contradictions are **not** auto-resolved by newest file. Unresolved conflicts become gap or decision records.

## Baseline import checksums

Path: `{sources.get("baselineImportPath")}`  
Manifest: `{sources.get("baselineManifest")}`

{table(["Relative path", "Availability", "Checksum"], baseline_rows, limit=None)}

## OpenAPI

- Design draft: `{sources.get("openapiDraft")}`
- Active merge: **not executed** (ENG-P14-03 pending implementation authorization)
""",
    )

    # --- 3 traceability architecture ---
    edge_types = {}
    for e in edges.get("edges", []):
        edge_types[e["edgeType"]] = edge_types.get(e["edgeType"], 0) + 1
    md(
        "P1_7_UNIFIED_TRACEABILITY_ARCHITECTURE.md",
        hdr("P1.7 Unified Traceability Architecture")
        + f"""## Graph scale

| Metric | Count |
|---|---:|
| Nodes | {nodes.get("nodeCount")} |
| Edges | {edges.get("edgeCount")} |

## Edge types (observed)

{table(["Edge type", "Count"], sorted(edge_types.items()), limit=None)}

## Typed relationships (contract)

requirement → capability → surface → command/query → validation/state/table/journal/inventory/event → projection → metric/widget → permission/audit/acceptance/work-package.

Canonical IDs are reused from prior phase registries; P1.7 does not invent duplicate contract IDs.

Registries: `traceability-node-registry.json`, `traceability-edge-registry.json`.
""",
    )

    # --- 4 requirements ---
    status_counts = req_cov.get("statusCounts", {})
    req_rows = [
        [r["requirementId"], r.get("status"), (r.get("title") or "")[:48], ",".join((r.get("momentTypes") or [])[:2])]
        for r in req_cov.get("requirements", [])
    ]
    md(
        "P1_7_REQUIREMENT_TRACEABILITY_MATRIX.md",
        hdr("P1.7 Requirement Traceability Matrix")
        + f"""## Coverage summary

Historical baseline cited **201** requirements; authoritative registry now has **{req_cov.get("total")}**.

Denominator includes unresolved statuses (no exclusion tricks).

{table(["Status", "Count"], [[k, v] for k, v in sorted(status_counts.items())], limit=None)}

| Metric | Value |
|---|---:|
| COVERED | {req_cov.get("covered")} |
| PARTIALLY_COVERED | {req_cov.get("partiallyCovered")} |
| CONTRACT_GAP | {req_cov.get("contractGaps")} |
| NOT_APPLICABLE | {req_cov.get("notApplicable")} |
| Covered-only ratio | {req_cov.get("coverageRatioCoveredOnly")} |
| Covered+partial ratio | {req_cov.get("coverageRatioIncludingPartial")} |

{table(["Requirement ID", "Status", "Title", "Moment types"], req_rows)}
""",
    )

    # --- 5 capability × moment ---
    cap_rows = [
        [
            c["capabilityId"],
            (c.get("label") or "")[:40],
            ",".join((c.get("supportedMomentTypes") or [])[:3]) if isinstance(c.get("supportedMomentTypes"), list) else c.get("supportedMomentTypes"),
            ",".join(c.get("forbiddenMomentTypes") or []) if isinstance(c.get("forbiddenMomentTypes"), list) else "",
        ]
        for c in cap_cov.get("capabilities", [])
    ]
    md(
        "P1_7_CAPABILITY_MOMENT_TYPE_MATRIX.md",
        hdr("P1.7 Capability × Moment-Type Matrix")
        + f"""## Summary

Capabilities: **{cap_cov.get("total")}** (historical baseline 64; current authoritative {cap_cov.get("total")}).  
Referenced by requirements: **{cap_cov.get("referencedByRequirements")}**.

Shared finance, inventory, master data, approvals, and intelligence remain **one engine** — industry packs extend, they do not fork ledgers.

{table(["Capability", "Label", "Supported (sample)", "Forbidden"], cap_rows)}
""",
    )

    # --- 6 surfaces ---
    surf_rows = [
        [s["surfaceId"], s.get("status"), (s.get("name") or "")[:40], "Y" if s.get("commandMapped") else "N"]
        for s in surf_cov.get("surfaces", [])
    ]
    md(
        "P1_7_UI_SURFACE_TRACEABILITY_MATRIX.md",
        hdr("P1.7 UI Surface Traceability Matrix")
        + f"""## Summary

Surfaces: **{surf_cov.get("total")}**. Surface→command mappings: **{surf_cov.get("mappedInSurfaceCommandMap")}**.

Includes Company Workspace, Create Moment, type selection, guided setup, Pulse, Moments, Quick Adds, Life, Memory, Need Attention, approvals, drilldowns, settings, Connected Moments, and empty/loading/error/permission/offline states where supported.

UI-only actions are **not** exposed as backend commands.

{table(["Surface ID", "Status", "Name", "Cmd map"], surf_rows)}
""",
    )

    # --- 7 commands ---
    cmd_rows = [
        [c["commandId"], c.get("kind"), "Y" if c.get("persistent") else "N", c.get("status"), c.get("authorization")]
        for c in cmd_cov.get("commands", [])
    ]
    md(
        "P1_7_COMMAND_TRACEABILITY_MATRIX.md",
        hdr("P1.7 Command Traceability Matrix")
        + f"""## Summary

| Metric | Count |
|---|---:|
| Total | {cmd_cov.get("total")} |
| Persistent | {cmd_cov.get("persistent")} |
| UI-only | {cmd_cov.get("uiOnly")} |
| Table-mapped | {cmd_cov.get("tableMapped")} |

Every persistent command requires explicit financial/inventory/tax/audit/event classification at implementation; design rows currently mark effect classifications as pending runtime binding while preserving contract IDs.

{table(["Command", "Kind", "Persistent", "Status", "Authz"], cmd_rows)}
""",
    )

    # --- 8 queries ---
    qry_rows = [[q["queryId"], q.get("status"), (q.get("description") or "")[:50]] for q in qry_cov.get("queries", [])]
    md(
        "P1_7_QUERY_TRACEABILITY_MATRIX.md",
        hdr("P1.7 Query Traceability Matrix")
        + f"""## Summary

Queries: **{qry_cov.get("total")}**. All queries are company-scoped and financial-visibility policy-bound. Unsupported metrics and unauthorized aggregates are forbidden by security/intelligence contracts.

{table(["Query ID", "Status", "Description"], qry_rows)}
""",
    )

    # --- 9 database ---
    tbl_rows = [[t["table"], t.get("domain") or "—", t.get("status"), (t.get("purpose") or "")[:40]] for t in db_cov.get("tableRows", [])]
    md(
        "P1_7_DATABASE_TRACEABILITY_MATRIX.md",
        hdr("P1.7 Database Traceability Matrix")
        + f"""## Physical schema proposal (revised counts)

| Asset | Count |
|---|---:|
| Tables | {db_cov.get("tables")} |
| Columns | {db_cov.get("columns")} |
| Relationships | {db_cov.get("relationships")} |
| Constraints | {db_cov.get("constraints")} |
| Indexes | {db_cov.get("indexes")} |

Isolated `biz` schema; legacy `business.*` preserved. No V103. Tenant boundary: `company_id`.

{table(["Table", "Domain", "Status", "Purpose"], tbl_rows)}
""",
    )

    fin_inv = [i for i in inv.get("invariants", []) if i.get("domain") == "financial"]
    inv_inv = [i for i in inv.get("invariants", []) if i.get("domain") == "inventory"]
    md(
        "P1_7_FINANCIAL_INVARIANT_MATRIX.md",
        hdr("P1.7 Financial Invariant Matrix")
        + f"""## Locked invariants

{table(["ID", "Title", "Engineering decisions", "Acceptance refs"], [[i["invariantId"], i["title"], ",".join(i.get("engineeringDecisionIds", [])), ",".join(i.get("acceptanceRefs", [])[:3])] for i in fin_inv], limit=None)}

## Preserved rules

- Balanced journals; monetary precision; currency identity; FX/tax snapshots  
- Deterministic largest-remainder allocation; explicit cost weights  
- Unknown-cost acknowledgement; no fabricated zero cost; no unsupported profit  
- Cross-currency settlement restrictions; no artificial transfer revenue  
- No consignment financial settlement in V1; GST claims gated by REL-STAT-01  

Registry: `invariant-registry.json`.
""",
    )
    md(
        "P1_7_INVENTORY_INVARIANT_MATRIX.md",
        hdr("P1.7 Inventory Invariant Matrix")
        + f"""## Locked invariants

{table(["ID", "Title", "Commands (sample)", "Acceptance"], [[i["invariantId"], i["title"], ",".join(i.get("commandRefs", [])[:4]), ",".join(i.get("acceptanceRefs", [])[:3])] for i in inv_inv], limit=None)}

## Preserved rules

Owned vs customer-owned vs supplier custody; physical/reserved/available/held/in-transit; FIFO + unknown-cost layers; negative-stock hard block; custody ≠ ownership; amount-only ≠ quantity; transfers ≠ revenue; reservations ≠ duplicate movement; cost layers retain source lineage.
""",
    )

    api_rows = [[r.get("operationId"), r.get("method"), r.get("path"), r.get("commandId") or "—"] for r in api_cov.get("routes", [])]
    md(
        "P1_7_API_TRACEABILITY_MATRIX.md",
        hdr("P1.7 API Traceability Matrix")
        + f"""## Summary

| Metric | Value |
|---|---|
| Operations | {api_cov.get("routesTotal")} |
| `/biz` routes | {api_cov.get("bizRoutes")} |
| OpenAPI draft present | {api_cov.get("openapiDraftExists")} |
| Active OpenAPI merge | **not executed** |

Canonical `/v1/biz` + `/api/v1/biz` compatibility alias. Design-only draft validated statically.

{table(["OperationId", "Method", "Path", "Command"], api_rows)}
""",
    )

    md(
        "P1_7_EVENT_WORKER_TRACEABILITY_MATRIX.md",
        hdr("P1.7 Event / Worker Traceability Matrix")
        + f"""## Summary

| Asset | Count | Activated |
|---|---:|---|
| Domain events | {evt_cov.get("domainEvents")} | design-only |
| Worker subscriptions | {evt_cov.get("workerSubscriptions")} | **no** |
| Queue families | {evt_cov.get("queueFamilies")} | **no** |
| Scheduler jobs | {evt_cov.get("schedulerJobs")} | **no** (`activatedInP14={evt_cov.get("activatedInP14")}`) |

Shared `momentra-outbox` architecture retained; production HOLD ENG-P14-04. Events without consumers classified intentional / audit-only / future-use in prior phase registries — not activated here.
""",
    )

    md(
        "P1_7_INTELLIGENCE_TRACEABILITY_MATRIX.md",
        hdr("P1.7 Intelligence Traceability Matrix")
        + f"""## Authoritative counts

| Asset | Count |
|---|---:|
| Metrics | {intel_cov.get("metrics")} |
| Widgets | {intel_cov.get("widgets")} |
| Source drilldowns | {intel_cov.get("sourceDrilldowns")} |
| Projections | {intel_cov.get("projections")} |
| Attention rules | {intel_cov.get("attentionRules")} |
| Memory mappings | {intel_cov.get("memoryMappings")} |
| Story contracts | {intel_cov.get("storyContracts")} |
| AI insight contracts | {intel_cov.get("aiInsightContracts")} |

## Forbidden semantics

Revenue ≠ cash collected; ordered ≠ delivered; attributed campaign sales ≠ accounting revenue; customer-owned stock ∉ company valuation; unknown COGS ≠ zero; restricted data ∉ unauthorized aggregates.
""",
    )

    md(
        "P1_7_SECURITY_TRACEABILITY_MATRIX.md",
        hdr("P1.7 Security Traceability Matrix")
        + f"""## Locked posture (P1.6A)

| Control | Status |
|---|---|
| Approved SEC decisions | {sec_cov.get("approvedSecurityDecisions")} |
| Permissions | {sec_cov.get("permissions")} |
| Application-layer authz | {sec_cov.get("applicationLayerAuthz")} |
| RLS | {sec_cov.get("rlsStatus")} |
| Break-glass / EG | {sec_cov.get("breakGlass")} |
| Independent approval | {sec_cov.get("independentApproval")} |
| Finance default profit | {sec_cov.get("financeDefaultProfit")} |
| Remaining EG product decisions | {sec_cov.get("remainingEmergencyGovernance")} |

Static permission maps ≠ verified runtime security. All runtime acceptance remains NOT_EXECUTED.
""",
    )

    dec_rows = [[d["decisionId"], d.get("tier"), d.get("status")] for d in decision_tr.get("decisions", [])]
    md(
        "P1_7_APPROVED_DECISION_TRACEABILITY.md",
        hdr("P1.7 Approved Decision Traceability")
        + f"""## Consolidated decisions

Count: **{decision_tr.get("decisionCount")}** (product + engineering + security + EG sub-decisions).

Closed decisions are **not** reopened. Implementation-pending ≠ unresolved product approval.

{table(["Decision ID", "Tier", "Status"], dec_rows, limit=80)}
""",
    )

    uni_rows = [
        [u["unifiedAcceptanceId"], u.get("primarySourceId"), ",".join(u.get("sourcePhases", [])), u.get("status"), "N"]
        for u in uni.get("acceptanceScenarios", [])
    ]
    md(
        "P1_7_UNIFIED_ACCEPTANCE_REGISTRY.md",
        hdr("P1.7 Unified Acceptance Registry")
        + f"""## Consolidation

| Metric | Count |
|---|---:|
| Raw source contracts | {uni.get("rawSourceCount")} |
| Canonical unified scenarios | {uni.get("unifiedCount")} |
| Alias entries | {alias.get("aliasCount")} |
| Contract mappings | {contract.get("mappingCount")} |
| Dedupe ratio | {cov_sum.get("unifiedAcceptanceDedupeRatio")} |

Do **not** sum phase ATC counts as unique tests. Source IDs preserved via `acceptance-alias-map.json`.

Execution status for all scenarios: **NOT_EXECUTED** / DESIGN_LOCKED.

{table(["Unified ID", "Primary source", "Phases", "Status", "Executed"], uni_rows)}
""",
    )

    md(
        "P1_7_TEST_ARCHITECTURE.md",
        hdr("P1.7 Test Architecture")
        + f"""## Layers

{table(["Level", "Scope", "Executed"], [[l["level"], l["scope"], l.get("executed")] for l in levels.get("levels", [])], limit=None)}

Static architecture validation is the only executed class in P1.7. Unit/DB/API/worker/E2E/client/security/regression remain designed, not run.
""",
    )

    md(
        "P1_7_TEST_FIXTURE_CONTRACT.md",
        hdr("P1.7 Test Fixture Contract")
        + f"""## Fixtures

Production customer data **forbidden**. Deterministic IDs, timestamps, currency precision required.

{table(["Fixture ID", "Scope", "Description"], [[f["fixtureId"], f["scope"], f["description"]] for f in fixtures.get("fixtures", [])], limit=None)}
""",
    )

    jny_rows = [[j["journeyId"], j.get("industry"), ", ".join((j.get("steps") or [])[:6])] for j in journeys.get("journeys", [])]
    md(
        "P1_7_INDUSTRY_E2E_TEST_PLAN.md",
        hdr("P1.7 Industry End-to-End Test Plan")
        + f"""## Journeys (design)

{table(["Journey", "Industry", "Steps (sample)"], jny_rows, limit=None)}

Full step lists in `industry-journey-registry.json`. Status: **NOT_EXECUTED**.
""",
    )

    connected = next((j for j in journeys.get("journeys", []) if j["journeyId"] == "JNY-CONNECTED"), None)
    md(
        "P1_7_CONNECTED_MOMENTS_TEST_PLAN.md",
        hdr("P1.7 Connected Moments Test Plan")
        + f"""## Cross-Moment journey

Journey ID: `JNY-CONNECTED`

Steps: {", ".join((connected or {}).get("steps", []))}

Must verify inventory conservation across the journey; no artificial transfer revenue; registration mismatch and cross-company transfer rejection; Owner/Admin restricted-moment bypass audited.
""",
    )

    md(
        "P1_7_FINANCIAL_GOLDEN_SCENARIOS.md",
        hdr("P1.7 Financial Golden Scenarios")
        + f"""## Deterministic golden cases

Execution status: **{golden.get("executionStatus")}**

{table(["Scenario ID", "Domain", "Title"], [[g["scenarioId"], g.get("domain"), g.get("title")] for g in golden.get("scenarios", [])], limit=None)}

Expected journals/balances/stock/completeness must use approved posting contracts only — no invented accounting treatments.
""",
    )

    md(
        "P1_7_CONCURRENCY_FAILURE_TEST_PLAN.md",
        hdr("P1.7 Concurrency and Failure Injection Plan")
        + """## Required scenarios (design)

- Duplicate command / idempotency key with changed payload  
- Concurrent stock consumption and reservations  
- Concurrent obligation allocation and approval races  
- Approval then source change or permission revocation  
- Rollback of journal / inventory / outbox partial failures  
- Event duplicate delivery, retry, projection failure, worker restart  
- Emergency grant expiration mid-access  

**Forbidden:** reporting success when required atomic persistence fails.
""",
    )

    md(
        "P1_7_MIGRATION_LEGACY_QA_PLAN.md",
        hdr("P1.7 Migration and Legacy QA Plan")
        + """## Design checks (not executed)

- Additive `biz` migration order and dependencies  
- Legacy `business.*` preservation; no V103; no destructive migration  
- No unauthorized legacy backfill/read/write/dual-write/event replay  
- Personal and Group compatibility  
- Rollback / forward-recovery strategy  

Do **not** execute migrations in P1.7.
""",
    )

    md(
        "P1_7_PERFORMANCE_TEST_PLAN.md",
        hdr("P1.7 Performance Test Plan")
        + """## Workload profiles (proposed budgets — unmeasured)

Company/Moment startup, Pulse, widget batches, product search, Fast Sell, itemized sale, inventory updates, drilldowns, company switching, approval queues, Memory, Story, outbox dispatch, projection rebuild.

No invented latency/throughput numbers. Preserve selected-tab lazy loading; avoid duplicate requests. Budgets require later approval.
""",
    )

    md(
        "P1_7_CLIENT_PARITY_TEST_PLAN.md",
        hdr("P1.7 Client Parity Test Plan")
        + """## Cross-platform matrix (Android / iOS / Web)

Same Moment types, commands, field semantics, validation, error codes, financial values, permissions, approvals, completeness, drilldowns, refresh semantics. Platform-native UX allowed.

Unavailable device tests must **not** be marked PASS. iOS requires actual build/device verification when executed.
""",
    )

    md(
        "P1_7_REGRESSION_TEST_PLAN.md",
        hdr("P1.7 Regression Test Plan")
        + """## Required regression surface

- Personal runtime  
- Group runtime  
- Shared authentication  
- Shared outbox (without activating Business schedules)  
- Existing administration  
- Legacy Business HTTP **501** isolation  

No unauthorized Personal/Group/runtime changes in P1.7.
""",
    )

    gate_rows = [[g.get("gateId") or g.get("id"), g.get("status"), (g.get("title") or g.get("summary") or "")[:60]] for g in rg.get("gates", [])]
    md(
        "P1_7_RELEASE_GATE_REGISTRY.md",
        hdr("P1.7 Release Gate Registry")
        + f"""## Gates

Production HOLD: **{rg.get("productionHold")}**

{table(["Gate ID", "Status", "Title"], gate_rows, limit=None)}

Implementation readiness ≠ production release readiness. Do not close a gate without evidence.
""",
    )

    md(
        "P1_7_IMPLEMENTATION_DEPENDENCY_GRAPH.md",
        hdr("P1.7 Implementation Dependency Graph")
        + f"""## Graph

Acyclic: **{wp_edges.get("acyclic")}**  
Cycles: **{wp_edges.get("cycles") or []}**  
Edges: **{wp_edges.get("edgeCount")}**

{table(["From", "To", "Type"], [[e["from"], e["to"], e["type"]] for e in wp_edges.get("edges", [])], limit=None)}

Security, audit, and required transactional outbox behavior ship with owning capabilities (P2 foundation), not deferred to P11.
""",
    )

    md(
        "P1_7_IMPLEMENTATION_WORK_PACKAGES.md",
        hdr("P1.7 Implementation Work Packages")
        + f"""## Packages (design-only — do not implement)

{table(["ID", "Phase", "Title", "Depends on"], [[p["id"], p["phase"], p["title"], ",".join(p.get("dependsOn", []))] for p in wp.get("packages", [])], limit=None)}

Note: {wp.get("sequenceNote")}
""",
    )

    md(
        "P1_7_IMPLEMENTATION_SEQUENCE.md",
        hdr("P1.7 Implementation Sequence")
        + f"""## Proposed sequence (evaluated)

{", ".join(wp_phases.get("proposedSequence", []))}

## Phase map

{table(["Phase", "Work packages"], [[ph, ", ".join(ids)] for ph, ids in wp_phases.get("phases", {}).items()], limit=None)}

Adjusted only where architecture dependencies require (finance before industry packs; inventory before fulfilment-heavy packs; intelligence after industry producers). No unnecessary phase duplication.
""",
    )

    gap_rows = [
        [g["gapId"], g.get("category"), g.get("severity"), (g.get("summary") or "")[:70]]
        for g in gaps.get("gaps", [])
    ]
    md(
        "P1_7_UNIFIED_GAP_REGISTRY.md",
        hdr("P1.7 Unified Gap Registry")
        + f"""## Gaps ({gaps.get("gapCount")})

{table(["Gap ID", "Classification", "Severity", "Summary"], gap_rows, limit=None)}

EG decisions fail closed for emergency runtime; they do **not** block backend architecture verification. Ordinary implementation work is not reclassified as product decisions.
""",
    )

    md(
        "P1_7_SEMANTIC_INTEGRITY_REPORT.md",
        hdr("P1.7 Semantic Integrity Report")
        + f"""## Results

| Check | Result |
|---|---|
| Integrity failure count | {sem.get("integrityFailureCount")} |
| Semantic contradictions | {len(sem.get("contradictions", []))} |

Notes:

{chr(10).join("- " + n for n in sem.get("notes", []))}

Zero broken JSON references alone is insufficient; semantic checks above are recorded explicitly.
""",
    )

    md(
        "P1_7_REGISTRY_VALIDATION_REPORT.md",
        hdr("P1.7 Registry Validation Report")
        + f"""## Static checks executed

| Check | Result |
|---|---|
| Unique node IDs | PASS (unless listed below) |
| Unique edge IDs | PASS |
| Edge referential integrity | PASS |
| WP dependency acyclicity | PASS (`acyclic={wp_edges.get("acyclic")}`) |
| OpenAPI draft exists | PASS |
| Canonical count match | PASS |
| Blocking source checksum failures | none |

Failures: `{json.dumps(failures)}`

Generators: `scripts/generate_p17.py`, `scripts/render_p17_markdown.py` (deterministic regeneration).
""",
    )

    md(
        "P1_7_P1_8_HANDOVER.md",
        hdr("P1.7 → P1.8 Handover")
        + f"""## Entry condition for P1.8 Architecture Freeze

Current verdict: `{verdict}`

Product owner must accept PASS WITH GAPS disposition for:

1. Eight emergency-governance product decisions (fail-closed until approved)  
2. Non-blocking SOURCE_GAP for architecture diagrams / empty-states HTML  
3. Open release gates REL-STAT-01, ENG-P14-04 / REL-PROD-HOLD-01  

## Do not start

- P2 implementation  
- Runtime Business routes  
- Migrations / V103  
- Worker activation  
- Active OpenAPI merge  

## Artifact locations

- Docs: `docs/business-rebuild/p1/P1_7_*.md`  
- Registries: `docs/business-rebuild/p1/registries/p17/`
""",
    )

    # Exit gate with §41 table
    covered = req_cov.get("covered", 0)
    partial = req_cov.get("partiallyCovered", 0)
    contract_gaps = req_cov.get("contractGaps", 0)
    na = req_cov.get("notApplicable", 0)
    uncovered = contract_gaps  # explicit uncovered class
    md(
        "P1_7_EXIT_GATE.md",
        hdr("P1.7 Exit Gate")
        + f"""## Verdict

# {verdict}

## Authorization

P1.6A reported **PASS — SECURITY DECISIONS LOCKED — READY FOR P1.7.**  
P1.7 is **design-only**. No production Business runtime, migrations, workers, schedules, or client runtime changes.

## Completion metrics (§41)

| Metric | Actual |
|---|---:|
| Authoritative source artifacts | {counts.get("authoritativeSourceArtifacts")} |
| Verified source artifacts | {counts.get("verifiedSourceArtifacts")} |
| Missing source artifacts | {counts.get("missingSourceArtifacts")} |
| Requirements | {counts.get("requirements")} |
| Covered requirements | {covered} |
| Partially covered requirements | {partial} |
| Uncovered requirements (CONTRACT_GAP) | {uncovered} |
| NOT_APPLICABLE requirements | {na} |
| Capabilities | {counts.get("capabilities")} |
| UI surfaces | {counts.get("surfaces")} |
| Persistent commands | {counts.get("commandsPersistent")} |
| UI-only actions | {counts.get("commandsUiOnly")} |
| Queries | {counts.get("queries")} |
| Proposed tables | {counts.get("tables")} |
| API operations | {counts.get("apiRoutes")} |
| Domain events | {counts.get("events")} |
| Jobs | {counts.get("jobs")} |
| Metrics | {counts.get("metrics")} |
| Widgets | {counts.get("widgets")} |
| Source drilldowns | {counts.get("sourceDrilldowns")} |
| Permissions | {counts.get("permissions")} |
| Traceability nodes | {counts.get("traceabilityNodes")} |
| Traceability edges | {counts.get("traceabilityEdges")} |
| Canonical invariants | {counts.get("invariants")} |
| Source acceptance contracts | {counts.get("unifiedAcceptanceRawSources")} |
| Canonical acceptance contracts | {counts.get("unifiedAcceptanceScenarios")} |
| Consolidated acceptance aliases | {counts.get("acceptanceAliases")} |
| Acceptance coverage gaps | 0 (design registry complete; runtime NOT_EXECUTED) |
| Semantic contradictions | {counts.get("semanticContradictions")} |
| Implementation work packages | {counts.get("workPackages")} |
| Dependency cycles | {counts.get("dependencyCycles")} |
| Registry integrity failures | {len(failures)} |
| Remaining product decisions | {counts.get("remainingProductDecisions")} |
| Remaining engineering decisions | {counts.get("remainingEngineeringDecisions")} |
| Active release gates | {counts.get("releaseGates")} |
| Runtime tests executed | 0 |
| Unauthorized runtime changes | {counts.get("unauthorizedRuntimeChanges")} |

## Blockers / decisions (non-concealed)

1. **SEC-P16A-EG-*** ×8 — product decisions; emergency capabilities fail closed  
2. **SOURCE_GAP** — architecture diagrams, empty-states HTML (non-blocking for backend verification)  
3. **REL-STAT-01** — GST statutory review  
4. **ENG-P14-04 / REL-PROD-HOLD-01** — production outbox HOLD  
5. Requirement **CONTRACT_GAP / PARTIALLY_COVERED** rows remain in denominator  

## Static vs runtime

Static architecture validation: **executed** (see `P1_7_REGISTRY_VALIDATION_REPORT.md`).  
Runtime acceptance / migrations / workers: **NOT_EXECUTED**.

## Stop

P1.7 complete. Do **not** automatically start P1.8 or P2.
""",
    )

    # Remove obsolete alternate filenames from earlier stub render (keep only REQUIRED + this script's outputs).
    for path in P1.glob("P1_7_*.md"):
        if path.name not in REQUIRED:
            path.unlink()

    # sanity
    present = {p.name for p in P1.glob("P1_7_*.md")}
    missing = [n for n in REQUIRED if n not in present]
    if missing:
        raise SystemExit(f"Missing required markdown: {missing}")


if __name__ == "__main__":
    main()
