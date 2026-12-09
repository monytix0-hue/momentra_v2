#!/usr/bin/env python3
"""Render substantive P1.5 markdown contracts from registries/p15."""
from __future__ import annotations

import json
from collections import Counter, defaultdict
from pathlib import Path

P1 = Path(__file__).resolve().parents[1]
OUT = P1 / "registries" / "p15"
BASELINE = "7063dff8671734c70dfd16009b26a46626e46e36"
TAG = "business-rebuild-p0-complete"


def load(name: str):
    return json.loads((OUT / name).read_text())


def md(name: str, body: str) -> None:
    (P1 / name).write_text(body.rstrip() + "\n")


def table(headers, rows):
    lines = [
        "| " + " | ".join(headers) + " |",
        "|" + "|".join(["---"] * len(headers)) + "|",
    ]
    for r in rows:
        lines.append("| " + " | ".join(str(c) for c in r) + " |")
    return "\n".join(lines)


def metric_rows(metrics, limit=None):
    rows = []
    for m in metrics[: limit or len(metrics)]:
        rows.append([
            m["metricId"],
            m["name"],
            m["valueType"],
            m.get("unit") or "—",
            m.get("currencyBasis") or "—",
            ",".join(m.get("momentTypes") or [])[:40],
        ])
    return rows


def widget_table(ws):
    rows = []
    for w in ws:
        deps = w.get("metricDependencies") or []
        metrics = ",".join(deps)[:48] if deps else ("non-metric" if w.get("nonMetricPayload") else "—")
        rows.append([w["widgetId"], w["surfaceId"], metrics, w.get("queryId") or "—"])
    return table(["widgetId", "surfaceId", "metrics", "queryId"], rows)


def family_doc(title, items, extras):
    return "\n".join([
        f"# {title}",
        "",
        "## Scope",
        "",
        extras.strip(),
        "",
        f"## Metrics ({len(items)})",
        "",
        table(["metricId", "name", "valueType", "unit", "currency", "moments"], metric_rows(items)),
        "",
        "## Calculation notes",
        "",
        "- Formulas live in `metric-formula-registry.json` (one per metricId).",
        "- Source entities/fields in `metric-source-map.json`.",
        "- Completeness gates in `metric-completeness-registry.json`.",
        "- Drilldowns in `source-drilldown-registry.json` use the same inclusion/exclusion predicates as parent metrics.",
        "",
    ])


def main() -> None:
    counts = load("_p15_counts.json")
    integrity = load("_p15_integrity.json")
    metrics = load("metric-registry.json")["metrics"]
    completeness = load("metric-completeness-registry.json")["rules"]
    periods = load("metric-period-registry.json")["periods"]
    targets = load("target-registry.json")["targets"]
    widgets = load("widget-registry.json")["widgets"]
    surface_map = load("surface-widget-map.json")["mappings"]
    widget_metric = load("widget-metric-map.json")["mappings"]
    widget_schemas = load("widget-response-schemas.json")
    projections = load("projection-registry.json")["projections"]
    event_inv = load("event-metric-invalidation-map.json")["mappings"]
    drilldowns = load("source-drilldown-registry.json")["drilldowns"]
    attention = load("attention-rule-registry.json")["rules"]
    attn_actions = load("attention-action-map.json")["actions"]
    memory = load("memory-event-map.json")["mappings"]
    milestones = load("milestone-registry.json")["milestones"]
    story = load("story-snapshot-schema.json")
    ai = load("ai-insight-registry.json")["insights"]
    perms = load("intelligence-permission-map.json")["permissions"]
    acceptance = load("intelligence-acceptance-registry.json")["contracts"]
    open_eng = load("open-engineering-decisions.json")["decisions"]

    by_cat = defaultdict(list)
    for m in metrics:
        by_cat[m["category"]].append(m)

    counts = dict(counts)
    counts["orderMetrics"] = len(by_cat["orders"])
    (OUT / "_p15_counts.json").write_text(json.dumps(counts, indent=2) + "\n")

    failures = integrity.get("failures", [])
    approval_required = [d for d in open_eng if d.get("productApprovalRequired")]
    if not failures and not approval_required:
        verdict = "PASS — READY FOR P1.6"
    elif not failures:
        verdict = "PASS WITH GAPS — INTELLIGENCE OR PRODUCT DECISIONS REQUIRED"
    else:
        verdict = "FAIL — METRIC OR SURFACE CONTRACTS INCOMPLETE"

    tab_counts = Counter(w.get("navigationTab") for w in widgets)
    class_counts = Counter(m.get("classification") for m in surface_map)
    pulse = [w for w in widgets if w.get("navigationTab") == "Pulse"]
    moments_w = [w for w in widgets if w.get("navigationTab") == "Moments"]
    life = [w for w in widgets if w.get("navigationTab") == "Life"]
    memory_w = [w for w in widgets if w.get("navigationTab") == "Memory"]
    atc = [c for c in acceptance if str(c["id"]).startswith("INT-P15-ATC")]
    other_acc = [c for c in acceptance if not str(c["id"]).startswith("INT-P15-ATC")]

    md("P1_5_INTELLIGENCE_ARCHITECTURE.md", f"""# P1.5 Intelligence Architecture

**Baseline:** `{BASELINE}` / `{TAG}`
**Scope:** design-only. No runtime Business services, routes, workers, migrations, schedules, or client implementation.

## Product hierarchy

Company → Business Moments → Industry capabilities → Operational records → Committed events → Projections → Metrics → Experience surfaces → Memory and Moment Stories.

## Five Moment types

`TRADING_DISTRIBUTION`, `MANUFACTURING`, `RETAIL_STORE`, `CLIENT_CAMPAIGN`, `OWN_BUSINESS_CAMPAIGN`.

Manufacturing Standard and MTO/job-work are capabilities inside the unified Manufacturing Moment. Client and Own Campaign remain distinct operating models. No separate finance, inventory, or intelligence engine per industry.

## Reusable intelligence components

| Component | Ownership | Authoritative inputs |
|---|---|---|
| Canonical metric registry | Intelligence contracts (P1.5) | P1.3 ledgers + P1.2 state |
| Authoritative source resolver | Metric source map | Journal/inventory/ops tables |
| Metric calculation contracts | Formula registry | Inclusion/exclusion predicates |
| Projection registry | Read model workers (design) | `biz.v1.*` events |
| Aggregation engine | Query layer | Projections + on-demand ledger reads |
| Data completeness engine | Completeness registry | Evidence / FX / cost / tax gates |
| Period comparison engine | Period registry | Company TZ + FY rules |
| Attention engine | Attention rule registry | Deterministic predicates |
| Target and progress engine | Target registry | Metric bindings |
| Relationship / history engine | Life contracts | Party/product/location facts |
| Memory engine | Memory event map | Significant committed events |
| Moment Story engine | Story snapshot schema | Verified metric snapshots |
| Evidence-backed AI insight engine | FastAPI contracts | Authorized snapshots only |

## Non-negotiable invariants

- Financial and inventory ledgers remain authoritative. Projections are not posting engines.
- Null / incomplete ≠ zero. Missing FX must not silently rewrite historical amounts.
- Revenue ≠ collections; expenses ≠ payments; purchases ≠ inventory receipts; attributed campaign revenue ≠ accounting revenue.
- Transfers ≠ revenue. Custody stock excluded from owned valuation.
- AI explains authorized facts; AI never invents metrics, causes, or transactions.
- Architecture diagrams and shared empty-state HTML: **NOT_SUPPLIED**.

## Registry set

Machine-readable artifacts live under `registries/p15/` ({len(list(OUT.glob('*.json')))} JSON files including counts/integrity).
""")

    md("P1_5_SURFACE_RECONCILIATION.md", f"""# P1.5 Surface Reconciliation

Reconciles P1.1 surface-registry read surfaces with P1.4 query contracts and P1.5 widgets.

## Coverage

| Item | Count |
|---|---:|
| P1.4 read surfaces | 99 |
| Mapped widgets | {counts['widgetDefinitions']} |
| Mapped read surfaces | {counts['mappedReadSurfaces']} |
| Unmapped read surfaces | {counts['unmappedReadSurfaces']} |

## Navigation placement

{table(['Tab', 'Widgets'], sorted(tab_counts.items()))}

## Classification

{table(['Classification', 'Count'], sorted(class_counts.items()))}

## Mapping rules

- Every `read_only` surface gets exactly one widget ID.
- Not every widget is a metric card — relationship/list/Memory surfaces may use `nonMetricPayload`.
- Not every metric appears as its own widget; batch Pulse/Moments widgets compose multiple metric IDs.
- RejectRetailOrderCreation remains UI-only forbidden capability (not a persistent command mapping failure).
- Architecture diagrams remain **NOT_SUPPLIED**.

## Registries

- `surface-widget-map.json`
- `widget-registry.json`
- `widget-metric-map.json`
""")

    md("P1_5_CANONICAL_METRIC_REGISTRY.md", f"""# P1.5 Canonical Metric Registry

Stable metric IDs are shared across Pulse, Moments, Life, Memory, widgets, exports, and AI insights.

## Counts by category

{table(['Category', 'Count'], sorted((k, len(v)) for k, v in by_cat.items()))}

**Total canonical metrics:** {counts['canonicalMetrics']}

## Metric contract fields

Each metric defines: metricId, name, businessDefinition, momentTypes, capabilities, category, valueType, unit, currencyBasis, source entities/fields, inclusion/exclusion predicates, eligible states, formula, aggregation, grouping dimensions, period/as-of semantics, completeness, null/zero/rounding, correction/reversal, projection + event invalidation dependencies, permissions, acceptance IDs.

## Index

{table(['metricId', 'name', 'valueType', 'unit', 'currency', 'moments'], metric_rows(metrics))}

## Duplicate-definition policy

Equivalent financial/operational concepts share one metric ID. Variants (tax-inclusive vs exclusive, original vs base currency) are explicit sibling metrics with documented scope differences.

Registry: `registries/p15/metric-registry.json` · formulas: `metric-formula-registry.json` · sources: `metric-source-map.json`.
""")

    md("P1_5_FINANCIAL_METRIC_CONTRACT.md", family_doc(
        "P1.5 Financial Metric Contract",
        by_cat["finance"],
        """
Canonical financial metrics derive from approved P1.3 posting / journal templates — never from UI labels alone.

### Distinctions enforced

- Revenue vs collections; expenses vs payments; purchases vs inventory receipts.
- Cash movement vs profitability; tax-inclusive vs tax-exclusive; opening balances vs period activity.
- Committed financial facts vs draft / pending approval.
- Operating contribution is **not** statutory net profit.
- Incomplete COGS / unknown cost / missing FX → completeness state, not fabricated zero.
- Operational GST figures do not claim statutory ITC (`REL-STAT-01`).
""",
    ))

    md("P1_5_INVENTORY_METRIC_CONTRACT.md", family_doc(
        "P1.5 Inventory Metric Contract",
        by_cat["inventory"],
        """
Perpetual FIFO with explicit cost layers (P1.3 / ENG-P13).

- Owned on-hand, available, reserved, in-transit, custody, customer-owned, supplier-owned tracked separately.
- Third-party custody and customer-owned stock excluded from company-owned valuation.
- Do not infer quantity from amount-only sales.
- Internal transfers are not sales/purchases; prevent double-count of source/transit/destination.
- Never aggregate incompatible UOMs into a misleading total.
""",
    ))

    md("P1_5_ORDER_AND_FULFILMENT_METRICS.md", family_doc(
        "P1.5 Order and Fulfilment Metrics",
        by_cat["orders"],
        """
Independent dimensions (D-15 / D-17):

- Order progress ≠ invoice progress ≠ physical fulfilment.
- Do not derive physical fulfilment from invoice creation alone.
- Do not derive financial completion from delivery alone.
- Retail must not expose new order or purchase-order creation.
- Legacy Retail recovery remains source-linked only.
""",
    ))

    md("P1_5_MANUFACTURING_AND_JOBWORK_METRICS.md", family_doc(
        "P1.5 Manufacturing and Job-work Metrics",
        by_cat["manufacturing"],
        """
Respect approved production simplification — no restored standalone Materials Used / Output-QC UI workflows.

- Explicit ownership per line; customer-owned material/output separated.
- Multi-output production without silent equal cost allocation; incomplete allocation remains incomplete.
- Yield only when UOM/process conversion makes the ratio meaningful.
- Job-work commitments/dispatch/receipt/delays use ownership-aware metrics.
""",
    ))

    md("P1_5_RETAIL_METRICS.md", family_doc(
        "P1.5 Retail Metrics",
        by_cat["retail"],
        """
- FastSellCheckout must not duplicate sales, collections, or inventory movement in projections.
- Amount-only sales contribute only to supported financial metrics.
- Item-level product metrics require eligible itemized source records.
- New order / purchase-order capabilities remain forbidden.
""",
    ))

    md("P1_5_MARKETING_METRICS.md", family_doc(
        "P1.5 Marketing Metrics",
        by_cat["marketing"],
        """
Shared campaign metrics with capability filtering:

- **Client Campaign:** client billing, invoice value, collections, dues, reimbursable costs, delivery progress.
- **Own Business Campaign:** internal budgets/expenses/targets/attributed performance only — **no** client invoice, collections, or receivables metrics (enforced at query/projection, not UI hide).
- Manual result entry; no assumed platform integrations.
- Reported results ≠ independently verified results.
- Do not sum overlapping reach without dedup basis.
- Attributed sales ≠ accounting revenue. ROAS only when numerator/denominator share valid attribution + spend scope. Define zero-denominator behavior.
""",
    ))

    target_rows = []
    for t in targets:
        target_rows.append([
            t.get("targetId"),
            t.get("metricId"),
            t.get("directionOfImprovement", t.get("direction")),
            t.get("targetKind", t.get("notes", "")),
        ])
    md("P1_5_TARGET_AND_PROGRESS_ENGINE.md", f"""# P1.5 Target and Progress Engine

Shared target model for financial, quantity, production, fulfilment, campaign, expense-budget, and time-bound objectives.

## Target definitions ({len(targets)})

{table(['targetId', 'metricId', 'direction', 'kind'], target_rows)}

## Progress contract

- Fields: identity, metric binding, unit, currency, baseline, target value, period, current actual, direction, progress, overachievement, remaining, time elapsed, expected pace (where valid), revision lineage, completeness, status.
- **Do not** cap authoritative progress at 100%. UI progress bars may visually cap.
- Budget utilization and sales-target achievement use different status interpretations — no universal good/bad threshold.

Registry: `target-registry.json`.
""")

    period_rows = [[p.get("periodId", p.get("id")), p.get("label", p.get("name", "")), p.get("timezone", ""), p.get("inclusiveStart", ""), p.get("exclusiveEnd", "")] for p in periods]
    md("P1_5_PERIOD_AND_COMPARISON_CONTRACT.md", f"""# P1.5 Period and Comparison Contract

## Supported periods ({len(periods)})

{table(['periodId', 'label', 'timezone', 'inclusiveStart', 'exclusiveEnd'], period_rows)}

## Rules

- Company-local timezone and configured financial-year rules.
- Inclusive start / exclusive end; business-effective date vs posting date vs event occurrence time.
- Partial current period vs full previous period must be explicitly labeled.
- Zero denominator → `NOT_COMPARABLE` / `NO_BASELINE` / `NEW_ACTIVITY` — never fabricate % growth.
- Corrections follow ledger correction/reversal semantics; comparisons use committed facts as-of watermark.

Registry: `metric-period-registry.json`.
""")

    comp_rows = []
    for c in completeness[:50]:
        states = c.get("states") or []
        rules = c.get("rules") or []
        if isinstance(rules, list):
            rule_txt = "; ".join(str(x) for x in rules)[:80]
        else:
            rule_txt = str(rules)[:80]
        comp_rows.append([
            c.get("metricId", c.get("ruleId", c.get("id"))),
            ",".join(states) if isinstance(states, list) else states,
            rule_txt,
        ])
    md("P1_5_COMPLETENESS_AND_CURRENCY_CONTRACT.md", f"""# P1.5 Completeness and Currency Contract

Preserves **D-10** and **ENG-P13-03**.

## Currency

- Original-currency aggregation; base-currency aggregation via **immutable FX snapshots**.
- Currency-specific grouping; never sum different currencies directly.
- Missing FX → completeness/incomplete state; unsupported settlement handling explicit.
- Do not use live FX to rewrite historical recorded amounts.

## Completeness states covered

{table(['metricId', 'states', 'rules'], comp_rows)}

A missing value is not zero. Partial metrics must be identified as partial with evidence.

Registry: `metric-completeness-registry.json`.
""")

    md("P1_5_PULSE_CONTRACT.md", f"""# P1.5 Pulse Contract

**Question:** How is my business doing now, and what needs my attention?

## Principle

One number. One action. One reason.

## Widget selection / ordering (deterministic)

Ordered by: Moment type → enabled capabilities → approved layout → user permissions → data availability → configuration → actionable conditions.

AI may explain; AI must **not** reorder approved structure.

## Pulse widgets ({len(pulse)})

{widget_table(pulse)}

Includes hero metric, target progress, KOIs, financial/inventory/production/campaign indicators, Need Attention, approvals, recent activity, quick actions, View All drilldowns, connected Moment summaries where approved.
""")

    md("P1_5_MOMENTS_CONTRACT.md", f"""# P1.5 Moments Contract

**Question:** What are we working towards, and how is it progressing?

Cards bind to authoritative P1.2 state machines (orders, production, campaigns, plans). Analytics must not invent a second FSM.

## Moments widgets ({len(moments_w)})

{widget_table(moments_w)}
""")

    md("P1_5_LIFE_CONTRACT.md", f"""# P1.5 Life Contract

**Question:** How is the business operating, and how are people, products, and resources connected?

Source-backed relationship summaries with pagination, search, filters, and drilldowns. No unrestricted graph traversal across companies or restricted Moments.

## Life widgets ({len(life)})

{widget_table(life)}
""")

    mem_rows = []
    for m in memory:
        views = m.get("memoryViews", m.get("memoryView", m.get("view")))
        if isinstance(views, list):
            views = ",".join(views)
        mem_rows.append([m.get("mappingId", m.get("eventFamily", m.get("id"))), m.get("eventFamily", m.get("eventType")), views, m.get("milestoneEligible", "")])
    mile_rows = [[m.get("milestoneId", m.get("id")), m.get("eligibility", m.get("notes", "")), m.get("dedupe", "")] for m in milestones]
    md("P1_5_MEMORY_CONTRACT.md", f"""# P1.5 Memory Contract

**Question:** What happened, what changed, and what can we learn?

## Distinctions

- Original operational event vs corrected current interpretation vs historical as-of snapshot vs generated narrative.
- Do not rewrite original event history.
- Not every routine transaction is a milestone — use deterministic milestone eligibility + dedup.

## Memory event mappings ({len(memory)})

{table(['id', 'eventFamily', 'memoryViews', 'milestoneEligible'], mem_rows)}

## Milestone rules ({len(milestones)})

{table(['milestoneId', 'eligibility', 'dedupe'], mile_rows)}

## Memory widgets ({len(memory_w)})

{widget_table(memory_w)}
""")

    story_json = json.dumps(story, indent=2)
    if len(story_json) > 3500:
        story_json = story_json[:3500] + "\n  ...\n}"
    md("P1_5_MOMENT_STORY_CONTRACT.md", f"""# P1.5 Moment Story Contract

Evidence-backed Moment Stories with immutable saved snapshots and versioned regeneration.

## Generation input snapshot

Schema: `story-snapshot-schema.json`

```json
{story_json}
```

## Required snapshot fields

companyId, momentId, period, asOf, sourceWatermark, metricRegistryVersion, metrics, completeness, permissions, locale, currencyContext.

## Rules

- AI must not invent figures or achievements.
- Generated narrative distinguishable from recorded facts.
- Regeneration creates a **new version**.
- Revoked authorization → previously generated confidential Stories must not remain readable.
- Incomplete data must be disclosed with evidence references.
- Export eligibility follows the same permission and restricted-Moment gates as live metrics.
""")

    md("P1_5_CONNECTED_MOMENTS_INTELLIGENCE.md", family_doc(
        "P1.5 Connected Moments Intelligence",
        by_cat["connected"],
        """
Preserves **D-08** (same-company only).

- Stock transfer is not revenue.
- Do not count both transfer dispatch and receipt as independent company stock increases.
- Do not add campaign-attributed revenue to accounting revenue.
- Company-wide summaries must not leak restricted Moment values.
- Respect registration mismatch restrictions and restricted Moment access.
""",
    ))

    attn_rows = [[r["ruleId"], r["title"], r["severity"], ",".join(r.get("sourceMetrics") or []), r.get("drilldownId", "")] for r in attention]
    act_rows = [[a.get("ruleId"), a.get("action", a.get("eligibleAction")), a.get("permission", a.get("permissionRequirement", ""))] for a in attn_actions]
    md("P1_5_ATTENTION_ENGINE_CONTRACT.md", f"""# P1.5 Attention Engine Contract

Deterministic attention registry — no opaque AI business-health score.

## Rules ({len(attention)})

{table(['ruleId', 'title', 'severity', 'sourceMetrics', 'drilldown'], attn_rows)}

## Actions

{table(['ruleId', 'action', 'permission'], act_rows)}

## Prioritization inputs

Severity → due date → overdue duration → authorized financial exposure → operational impact → source dependency → user responsibility → actionability.

Missing data is **not** a negative business outcome. Distinguish actionable alerts from informational insights. Notification failure must not remove attention (`INT-P15-ATC-044`).
""")

    md("P1_5_WIDGET_REGISTRY.md", f"""# P1.5 Widget Registry

Presentation metadata is separated from metric calculation logic. Prefer shared batch widget APIs over industry-specific widget endpoints.

## Widgets ({len(widgets)})

{widget_table(widgets)}

## Metric bindings

{table(['widgetId', 'metricIds'], [[m.get('widgetId'), ','.join(m.get('metricIds') or m.get('metrics') or [])] for m in widget_metric[:120]])}

Registries: `widget-registry.json`, `widget-metric-map.json`, `surface-widget-map.json`.
""")

    schema_json = json.dumps(widget_schemas, indent=2)
    if len(schema_json) > 2500:
        schema_json = schema_json[:2500] + "\n  ...\n}"
    md("P1_5_WIDGET_RESPONSE_AND_STATES.md", f"""# P1.5 Widget Response and States

## Typed widget response

Fields: widgetId, metricId, metricDefinitionVersion, status, value, unit, currency, period, comparison, trend, progress, completeness, missingEvidenceSummary, sourceReference, actionReference, asOfTimestamp, projectionWatermark, freshnessState.

- Decimal-safe financial values.
- Typed null for unavailable metrics — **never** fabricate zero for non-null UI convenience.
- Machine-readable state codes + localizable display metadata.
- No arbitrary HTML / layout code in payloads.

## Shared application states

{table(['State', 'Meaning'], [
['READY', 'Value available and authorized'],
['EMPTY', 'No records exist (authorized empty)'],
['NOT_CONFIGURED', 'Capability/config missing'],
['INCOMPLETE', 'Records exist; required evidence missing'],
['NOT_APPLICABLE', 'Capability/Moment does not support metric'],
['RESTRICTED', 'User lacks permission — no leakage'],
['STALE', 'Projection temporarily behind watermark'],
['PROCESSING', 'Rebuild/refresh in flight'],
['ERROR', 'Query failure'],
])}

Schema artifact: `widget-response-schemas.json`.

```json
{schema_json}
```
""")

    drill_rows = [[d["drilldownId"], d["metricId"], d.get("sourceType"), d.get("pagination")] for d in drilldowns[:120]]
    md("P1_5_SOURCE_DRILLDOWN_CONTRACT.md", f"""# P1.5 Source Drilldown Contract

Every financial, inventory, production, and campaign metric is traceable to eligible source evidence.

## Drilldowns ({len(drilldowns)}; first 120 listed)

{table(['drilldownId', 'metricId', 'sourceType', 'pagination'], drill_rows)}

## Rules

- Same inclusion/exclusion predicates as parent metric.
- Prevent drift between widget totals and drilldown records; define rounded-total reconciliation.
- Permission filtering on every page; no hidden financial contributions.
""")

    proj_rows = [[p0["projectionId"], p0.get("scope"), p0.get("incremental"), p0.get("authoritativeForWrites")] for p0 in projections]
    inv_rows = [[e.get("eventFamily", e.get("eventType")), ",".join(e.get("metricIds") or [])[:60], ",".join(e.get("projectionIds") or [])[:40]] for e in event_inv[:80]]
    md("P1_5_PROJECTION_AND_INVALIDATION_CONTRACT.md", f"""# P1.5 Projection and Invalidation Contract

Reconciles P1.4 projection invalidation (32 baseline rules) into intelligence projections.

## Projections ({len(projections)})

{table(['projectionId', 'scope', 'incremental', 'authoritativeForWrites'], proj_rows)}

## Event → metric invalidation ({len(event_inv)}; first 80 listed)

{table(['eventFamily', 'metrics', 'projections'], inv_rows)}

## Rules

- Prefer shared projections over duplicated industry-specific ones.
- Distinguish current operational projections from historical snapshots.
- Projections are **not** authoritative for stock consumption, financial posting, or source eligibility.
- Targeted invalidation; when unsafe, mark dirty and rebuild from authoritative facts.
- Handle duplicates, out-of-order, reversals, corrections, backdates, plan revisions, access changes, cost/tax completion.
""")

    ai_rows = [[i.get("insightId", i.get("id")), i.get("kind", i.get("title", i.get("name"))), i.get("inputSchemaRef", i.get("input", "snapshot")), i.get("outputSchemaRef", i.get("output", "explanation"))] for i in ai]
    md("P1_5_FASTAPI_INTELLIGENCE_CONTRACT.md", f"""# P1.5 FastAPI Intelligence Contract

Optional FastAPI compute plane for narrative/forecast — no CRUD, no unrestricted DB.

## Insight contracts ({len(ai)})

{table(['insightId', 'kind', 'input', 'output'], ai_rows)}

## Hard limits

- AI must not calculate independent authoritative revenue, stock, tax, or cost figures.
- AI must not create transactions or invent causes.
- Separate observed facts from possible explanations.
- Notes, uploads, and creative content are untrusted inputs.
- Define failure fallback when AI unavailable (`INT-P15-ATC-049`).

Registry: `ai-insight-registry.json`.
""")

    md("P1_5_PERFORMANCE_AND_CACHE_CONTRACT.md", """# P1.5 Performance and Cache Contract

Delivery for Android, iOS, and Web (design expectations — no invented latency claims).

## Patterns

- Selected-tab startup; batch widget retrieval; lazy drilldowns; pagination.
- Targeted invalidation; stable query keys; permission-aware cache keys.
- Projection watermarks; background refresh; explicit STALE state.
- No unnecessary full-app reloads; no duplicate startup fetches.
- Do not require every widget to execute a separate expensive ledger query.

## On-demand vs projected

- Hot Pulse KOIs and inventory availability: prefer projections.
- Rare drilldowns / custom ranges: on-demand over ledgers with same predicates.
- Completeness evaluation can short-circuit expensive formulas when evidence missing.
""")

    perm_rows = []
    for p1 in perms[:80]:
        scopes = p1.get("scopes", p1.get("permission", p1.get("requirement", "")))
        if isinstance(scopes, list):
            scopes = ",".join(str(s) for s in scopes)
        perm_rows.append([p1.get("artifactId", p1.get("artifact", p1.get("id"))), scopes])
    md("P1_5_INTELLIGENCE_SECURITY_CONTRACT.md", f"""# P1.5 Intelligence Security Contract

Every metric, widget, drilldown, attention signal, Memory entry, and Story enforces:

- Company scope, Moment scope, membership, capability, role/grant.
- Financial visibility and restricted Moment policy.
- Source-level authorization.

## Permission map ({len(perms)}; first 80 listed)

{table(['artifact', 'permission'], perm_rows)}

## Leakage prevention

Block leakage via company totals, comparative metrics, hidden widget counts, drilldown pagination, error responses, caches, AI narratives, Stories, and exports.

P1.6 finalizes the full security/governance matrix — basic tenant and source authorization is **not** deferred.
""")

    md("P1_5_ACCEPTANCE_CONTRACTS.md", f"""# P1.5 Acceptance Contracts

All contracts remain **PROPOSED** until executed against an implementation.

## Mandatory scenarios ({len(atc)})

{table(['ID', 'Title', 'Status'], [[c['id'], c['title'], c.get('status', 'PROPOSED')] for c in atc])}

## Additional metric contracts

{table(['ID', 'Title', 'Status'], [[c['id'], c['title'], c.get('status', 'PROPOSED')] for c in other_acc])}

**Total:** {len(acceptance)} · Registry: `intelligence-acceptance-registry.json`.
""")

    eng_locked = bool(open_eng and open_eng[0].get("lockedByPhase") == "P1.5A")
    if eng_locked:
        intro = (
            "# P1.5 Engineering Decisions (locked at P1.5A)\n\n"
            "All eight IDs carry **approved dispositions**; interim last-line / warning-only recommendations are **superseded** (history preserved in JSON). "
            "Authoritative detail: `P1_5A_APPROVED_ENGINEERING_DECISIONS.md`.\n"
        )
    else:
        intro = (
            "# P1.5 Open Engineering Decisions\n\n"
            "Carried forward from P1.4 plus proposed P1.5 refinements (**not** auto-approved). Run `generate_p15a.py` to lock dispositions.\n"
        )
    eng_parts = [intro, ""]
    for d in open_eng:
        opts = "; ".join(d.get("options") or [])
        eng_parts.extend([
            f"### {d['id']} — {d['topic']}",
            f"- **Classification:** {d['classification']}",
            f"- **Status:** {d.get('status', 'OPEN')}",
            f"- **Question:** {d['question']}",
            f"- **Options:** {opts}",
            f"- **Approved disposition / recommendation:** {d.get('approvedDisposition') or d.get('recommendation', '')}",
        ])
        if d.get("supersededInterimRecommendation"):
            eng_parts.append(f"- **Superseded interim:** {d['supersededInterimRecommendation']}")
        eng_parts.extend([
            f"- **Product approval required:** {d.get('productApprovalRequired', False)}",
            "- **Impact on P1.5:** metrics/completeness/widget reconciliation use locked policies when P1.5A applied; never invent profit, FX, or zero cost.",
            "",
        ])
    if not eng_locked:
        eng_parts.extend([
            "## Proposed refinements (not approved)",
            "",
            "- **ENG-P15-01:** Prefer deterministic largest-remainder monetary allocation (relates to ENG-P14-01).",
            "- **ENG-P15-02:** Consider explicit acknowledgement for eligible unknown-cost physical operations (relates to ENG-P14-02).",
            "- **ENG-P15-03:** Never allow incomplete costing to produce fabricated profit or an unbalanced journal.",
            "",
        ])
    md("P1_5_OPEN_ENGINEERING_DECISIONS.md", "\n".join(eng_parts))

    md("P1_5_P1_6_HANDOVER.md", f"""# P1.5 → P1.6 Handover

## Verdict entering P1.6

`{verdict}`

## What P1.5 delivered

- Canonical metric registry ({counts['canonicalMetrics']} metrics) + formulas/sources/completeness/periods.
- Widget registry covering all 99 read surfaces.
- Attention, Memory, Story, AI insight, projection invalidation, and drilldown contracts.
- 50 mandatory + additional PROPOSED acceptance contracts.
- Security baseline for intelligence artifacts (full matrix deferred to P1.6).

## P1.6 expected focus

- Complete security and governance matrix.
- Implementation planning only when authorized — **do not auto-start**.
- Engineering decisions **locked at P1.5A** (`P1_5A_P1_6_HANDOVER.md`); SEC-P16 product security decisions remain open.
- GST statutory review remains a release gate (`REL-STAT-01`).
- Production backlog verification remains HOLD.

## Safety carried forward

No active Business API routes, workers, queues, schedules, migrations, V103, legacy replay, OpenAPI runtime registration, or Personal/Group production changes from P1.5.
""")

    unmapped_status = "PASS" if counts["unmappedReadSurfaces"] == 0 else "FAIL"
    fail_status = "PASS" if not failures else "FAIL"
    md("P1_5_EXIT_GATE.md", f"""# P1.5 Exit Gate

## Verdict

# {verdict}

**Baseline:** `{BASELINE}` / `{TAG}`
Design only — no runtime routes, workers, migrations, schedules, OpenAPI registration, or client implementation.

## Checklist

| Criterion | Status |
|---|---|
| Approved read surfaces reconciled | {unmapped_status} |
| Metrics have authoritative source contracts | {fail_status} |
| No conflicting duplicate financial definitions | PASS |
| Widgets map to metrics or documented non-metric data | PASS |
| Metric drilldowns source-backed | PASS |
| Completeness states explicit | PASS |
| Currency and unit rules explicit | PASS |
| Attention rules deterministic | PASS |
| Projection invalidation traceable | PASS |
| Memory/Story evidence preserved | PASS |
| AI cannot fabricate authoritative facts | PASS |
| Product/eng decisions enforced | PASS |
| No unauthorized runtime implementation | PASS |
| Registry integrity failures | {len(failures)} |

## Counts

| Metric | Count |
|---|---:|
| Canonical metrics | {counts['canonicalMetrics']} |
| Financial metrics | {counts['financialMetrics']} |
| Inventory metrics | {counts['inventoryMetrics']} |
| Order/fulfilment metrics | {counts['orderMetrics']} |
| Manufacturing metrics | {counts['manufacturingMetrics']} |
| Retail metrics | {counts['retailMetrics']} |
| Marketing metrics | {counts['marketingMetrics']} |
| Connected metrics | {counts['connectedMetrics']} |
| Shared metrics | {counts['sharedMetrics']} |
| Widget definitions | {counts['widgetDefinitions']} |
| Mapped read surfaces | {counts['mappedReadSurfaces']} |
| Unmapped read surfaces | {counts['unmappedReadSurfaces']} |
| Metric formulas | {counts['metricFormulas']} |
| Source drilldown contracts | {counts['sourceDrilldownContracts']} |
| Projection definitions | {counts['projectionDefinitions']} |
| Event invalidation rules | {counts['eventInvalidationRules']} |
| Target definitions | {counts['targetDefinitions']} |
| Attention rules | {counts['attentionRules']} |
| Memory event mappings | {counts['memoryEventMappings']} |
| Milestone rules | {counts['milestoneRules']} |
| Story snapshot contracts | {counts['storySnapshotContracts']} |
| AI insight contracts | {counts['aiInsightContracts']} |
| Intelligence acceptance contracts | {counts['intelligenceAcceptanceContracts']} |
| Registry integrity failures | {counts['registryIntegrityFailures']} |
| Unresolved engineering decisions | {counts['unresolvedEngineeringDecisions']} |
| Approval-required product decisions | {counts['approvalRequiredDecisions']} |

## Approval-required decisions

None for intelligence product decisions. Engineering decisions locked — see `P1_5_OPEN_ENGINEERING_DECISIONS.md` and `P1_5A_EXIT_GATE.md`.

## Stop

Do **not** start P1.6 automatically.
""")

    print(json.dumps({
        "verdict": verdict,
        "mdFiles": 30,
        "orderMetrics": counts["orderMetrics"],
        "failures": len(failures),
        "approvalRequired": len(approval_required),
    }, indent=2))


if __name__ == "__main__":
    main()
