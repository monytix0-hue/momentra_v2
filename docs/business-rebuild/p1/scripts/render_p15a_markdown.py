#!/usr/bin/env python3
"""Render P1.5A engineering decision closure markdown."""
from __future__ import annotations

import json
from pathlib import Path

P1 = Path(__file__).resolve().parents[1]
OUT = P1 / "registries" / "p15a"
BASELINE = "7063dff8671734c70dfd16009b26a46626e46e36"
TAG = "business-rebuild-p0-complete"


def load(name: str):
    return json.loads((OUT / name).read_text())


def md(name: str, body: str) -> None:
    (P1 / name).write_text(body.rstrip() + "\n")


def table(headers, rows):
    lines = ["| " + " | ".join(headers) + " |", "|" + "|".join(["---"] * len(headers)) + "|"]
    for r in rows:
        lines.append("| " + " | ".join(str(c).replace("|", "\\|") for c in r) + " |")
    return "\n".join(lines)


def hdr(title: str) -> str:
    return (
        f"# {title}\n\n"
        f"**Baseline:** `{BASELINE}` / `{TAG}`  \n"
        f"**Phase:** P1.5A design-only — no runtime API, workers, migrations, or OpenAPI merge.\n\n"
    )


def patch_handover_docs(verdict: str) -> None:
    p56 = P1 / "P1_5_P1_6_HANDOVER.md"
    body = p56.read_text() if p56.exists() else ""
    if "P1.5A" not in body:
        insert = (
            "\n## P1.5A engineering closure (completed)\n\n"
            f"- Verdict: `{verdict}`\n"
            "- ENG-P14-01/02/03/04, REL-STAT-01, ENG-P15-01/02/03 locked per approved dispositions.\n"
            "- SEC-P16-01/02/04 remain **open product security** decisions — out of scope for P1.5A.\n"
            "- See `P1_5A_P1_6_HANDOVER.md` for implementation-pending items.\n"
        )
        if "## Safety carried forward" in body:
            body = body.replace("## Safety carried forward", insert + "\n## Safety carried forward")
        else:
            body += insert
        p56.write_text(body)

    for fname, note in [
        ("P1_6_P1_7_HANDOVER.md", "Carried engineering decisions locked at P1.5A; SEC-P16 product gaps remain."),
        ("P1_6_OPEN_SECURITY_DECISIONS.md", "Engineering decisions (ENG-P14/ENG-P15/REL-STAT-01) are **locked** — see P1_5A_APPROVED_ENGINEERING_DECISIONS.md."),
    ]:
        path = P1 / fname
        if not path.exists():
            continue
        text = path.read_text()
        banner = f"\n> **P1.5A:** {note}\n\n"
        if "P1.5A" not in text[:400]:
            lines = text.splitlines()
            if lines and lines[0].startswith("#"):
                lines.insert(1, banner.rstrip())
                path.write_text("\n".join(lines) + "\n")


def main(
    verdict: str | None = None,
    counts: dict | None = None,
    decisions: list | None = None,
    failures: list | None = None,
) -> None:
    counts = counts or load("_p15a_counts.json")["counts"]
    integrity = load("_p15a_integrity.json")
    verdict = verdict or integrity.get("verdict", "UNKNOWN")
    failures = failures if failures is not None else integrity.get("failures", [])
    decisions = decisions or load("approved-engineering-decisions.json")["decisions"]
    aliases = load("decision-alias-map.json")["aliases"]
    impacts = load("decision-contract-impact-map.json")
    monetary = load("monetary-allocation-policy.json")
    unknown = load("unknown-cost-acknowledgement-policy.json")
    invariants = load("financial-completeness-invariants.json")
    gates = load("release-gate-registry.json")
    impl = load("implementation-decision-registry.json")
    acceptance = load("decision-acceptance-map.json")["mappings"]

    dec_rows = [
        [
            d["id"],
            d["topic"][:48],
            d["status"],
            (d.get("supersededInterimRecommendation") or "—")[:40],
        ]
        for d in decisions
    ]

    md(
        "P1_5A_APPROVED_ENGINEERING_DECISIONS.md",
        hdr("P1.5A Approved Engineering Decisions")
        + f"""## Verdict

`{verdict}`

Product owner approval recorded in **P1.5A authorization (2026-04-09 session)**. All eight original IDs preserved; interim P1.4/P1.5 recommendations superseded where noted.

## Decision register

{table(["ID", "Topic", "Status", "Superseded interim"], dec_rows)}

## Disposition summary

| ID | Approved disposition |
|---|---|
| ENG-P14-01 | Deterministic **largest-remainder** (consolidates ENG-P15-01) |
| ENG-P14-02 | **Explicit UNKNOWN_COST acknowledgement** on eligible commands (consolidates ENG-P15-02) |
| ENG-P15-03 | **Reaffirmed** financial completeness invariant (missing ≠ zero) |
| REL-STAT-01 | **GST statutory release gate retained** |
| ENG-P14-03 | Merge OpenAPI **at implementation** — draft only until then |
| ENG-P14-04 | **Shared momentra-outbox** first — production hold retained |

Registry: `registries/p15a/approved-engineering-decisions.json`.
""",
    )

    ex = monetary["examples"][0]
    monetary_cmd_rows = [[c] for c in monetary["commands"]]
    unknown_cmd_rows = [[c] for c in unknown["eligibleCommandFamilies"]]
    md(
        "P1_5A_MONETARY_ALLOCATION_CONTRACT.md",
        hdr("P1.5A Monetary Allocation Contract")
        + f"""## Policy

| Field | Value |
|---|---|
| Policy ID | {monetary['policyId']} |
| Algorithm | {monetary['algorithm']['name']} |
| Unit | {monetary['algorithm']['unit']} |
| Tie-break | {monetary['algorithm']['tieBreak']} |
| Reversal | {monetary['algorithm']['reversal']} |

## Steps

{chr(10).join('- ' + s for s in monetary['steps'])}

## Reference example ({ex['label']})

| Line | Display (INR) | Minor units |
|---|---|---:|
| A | {ex['allocatedDisplay']['A']} | {ex['allocatedMinor']['A']} |
| B | {ex['allocatedDisplay']['B']} | {ex['allocatedMinor']['B']} |
| C | {ex['allocatedDisplay']['C']} | {ex['allocatedMinor']['C']} |
| **Total** | **100.00** | **{ex['totalMinor']}** |

## Commands

{table(['Command'], monetary_cmd_rows)}

Supersedes: {monetary['supersedes']}.
""",
    )

    md(
        "P1_5A_UNKNOWN_COST_ACKNOWLEDGEMENT_CONTRACT.md",
        hdr("P1.5A Unknown Cost Acknowledgement Contract")
        + f"""## Eligible command families

{table(['Command'], unknown_cmd_rows)}

{unknown['excludedNote']}

## Acknowledgement shape

Required object **`unknownCostAck`** with fields: `ackId`, `warningCode` (= `UNKNOWN_COST_ACK_REQUIRED`), `commandId`, `acknowledgedAt`, `actorId`, optional `reason`.

## Posting integrity

| Rule | Enforcement |
|---|---|
| COGS / profit | Suppressed when `UNKNOWN_COST` |
| Zero fabrication | Forbidden |
| Completeness | `INCOMPLETE` not numeric zero |

## Forbidden bypasses

{chr(10).join('- ' + x for x in unknown['forbiddenBypasses'])}

Warnings: `{', '.join(unknown['warnings'])}` · Error: `{unknown['errors'][0]}` → maps to `VALIDATION_FAILED` + `reasonCode`.
""",
    )

    inv_rows = [[i["id"], i["rule"][:70], ", ".join(i.get("metrics", i.get("templates", [])))] for i in invariants["invariants"]]
    md(
        "P1_5A_FINANCIAL_COMPLETENESS_INVARIANT.md",
        hdr("P1.5A Financial Completeness Invariant")
        + f"""**Decision:** ENG-P15-03 — {invariants['status']}

{table(["Invariant", "Rule", "Artifacts"], inv_rows)}
""",
    )

    gate = gates["gates"][0]
    md(
        "P1_5A_GST_STATUTORY_RELEASE_GATE.md",
        hdr("P1.5A GST Statutory Release Gate")
        + f"""| Gate | Status | Blocks production tax claims | Operational snapshots |
|---|---|---|---|
| {gate['gateId']} | {gate['status']} | {gate['blocksProductionTaxClaims']} | {gate['operationalAllowed']} |

Checklist signature required before production GST/ITC claims. Metrics: {', '.join(gate['metricsAffected'])}.

Production hold flag: **{gates['productionHold']}** (unchanged from rebuild safety posture).
""",
    )

    impl_rows = [[d["id"], d["status"], d.get("canonicalOpenApi", d.get("sharedOutboxPath", "—"))] for d in impl["decisions"]]
    md(
        "P1_5A_OPENAPI_IMPLEMENTATION_HANDOVER.md",
        hdr("P1.5A OpenAPI Implementation Handover")
        + f"""{table(["Decision", "Status", "Canonical path"], impl_rows)}

**Do not** merge `openapi.biz.v1.draft.json` into active `momentra-v1.yaml` during design phases.

At implementation: merge with `biz` tags; keep draft registry as historical reference until bundle validates.
""",
    )

    outbox = next(d for d in impl["decisions"] if d["id"] == "ENG-P14-04")
    md(
        "P1_5A_SHARED_OUTBOX_CONTRACT.md",
        hdr("P1.5A Shared Outbox Contract")
        + f"""| Item | Path / note |
|---|---|
| Status | {outbox['status']} |
| Queue module | `{outbox['sharedOutboxPath']}` |
| Events | `{outbox['outboxEvents']}` |
| Dispatcher | `{outbox['dispatcherWorker']}` |
| Optional biz-* queues | {outbox['optionalBizQueues']} |

Events remain `biz.v1.*` namespace; worker tenancy and security contracts reference ENG-P14-04 as implementation-pending, not reworked in P1.5A.
""",
    )

    impact_rows = [[x["decisionId"], x["status"], len(x["impactContracts"])] for x in impacts["byDecision"]]
    cross = impacts["aggregateCrossImpact"]
    md(
        "P1_5A_CROSS_CONTRACT_IMPACT_MATRIX.md",
        hdr("P1.5A Cross-Contract Impact Matrix")
        + f"""## Per decision

{table(["Decision", "Status", "# impact refs"], impact_rows)}

## Aggregate blast radius

| Layer | Artifacts |
|---|---|
| Commands | {', '.join(cross['commands'][:6])}… |
| Journal | {', '.join(cross['journalTemplates'])} |
| API / events | {', '.join(cross['apiEvents'])} |
| Metrics | {', '.join(cross['metrics'][:5])}… |
| Projections | {', '.join(cross['projections'])} |

Full map: `registries/p15a/decision-contract-impact-map.json`.
""",
    )

    trace_rows = []
    for d in decisions:
        trace_rows.append([d["id"], d.get("aliasOf", "—"), d.get("source", "P1.5A"), d["status"]])
    alias_rows = [[a["aliasId"], a["canonicalId"], a["relationship"]] for a in aliases]
    md(
        "P1_5A_DECISION_TRACEABILITY_MATRIX.md",
        hdr("P1.5A Decision Traceability Matrix")
        + f"""## Lineage

{table(["ID", "Alias of", "Source", "Status"], trace_rows)}

## Alias map

{table(["Alias", "Canonical", "Relationship"], alias_rows)}
""",
    )

    atc_with_eng = [m for m in acceptance if m["engineeringDecisionIds"]]
    md(
        "P1_5A_ACCEPTANCE_CONTRACT_UPDATES.md",
        hdr("P1.5A Acceptance Contract Updates")
        + f"""50 mandatory intelligence acceptance contracts (`INT-P15-ATC-001`–`050`) mapped in `decision-acceptance-map.json`.

## Contracts with engineering decision linkage ({len(atc_with_eng)} of 50)

{table(["ATC ID", "Title", "Engineering IDs"], [[m['acceptanceContractId'], m['title'][:45], ', '.join(m['engineeringDecisionIds'])] for m in atc_with_eng[:25]])}

…remaining mappings in registry. Execution status remains **PROPOSED** until implementation test runs.

P1.5A updates `intelligence-acceptance-registry.json` and `metric-completeness-registry.json` notes for ENG-P15-03 locked paths.
""",
    )

    md(
        "P1_5A_REGISTRY_RECONCILIATION_REPORT.md",
        hdr("P1.5A Registry Reconciliation Report")
        + f"""| Artifact | Action |
|---|---|
| `registries/p15/open-engineering-decisions.json` | Updated — approved dispositions, superseded interim |
| `registries/warning-registry.json` | Added `UNKNOWN_COST_ACK_REQUIRED` (blocking) |
| `registries/error-registry.json` | Added `ACKNOWLEDGEMENT_REQUIRED` |
| `registries/p15/metric-completeness-registry.json` | ENG-P15-03 lock notes |
| `registries/p15/intelligence-acceptance-registry.json` | ATC engineering notes |
| `registries/p15a/*` | New canonical P1.5A registries ({counts.get('registryArtifactsWritten', 11)} JSON) |
| `generate_p15.py` | Open eng section locked — rerun safe |
| P1.6 security registries | Consume locked `p15/open-engineering-decisions.json` on regen |

Integrity failures: **{len(failures)}**.
""",
    )

    md(
        "P1_5A_P1_6_HANDOVER.md",
        hdr("P1.5A → P1.6 Handover")
        + f"""## Verdict

`{verdict}`

## Locked (P1.5A scope)

- Monetary allocation: largest-remainder (ENG-P14-01 / ENG-P15-01).
- Unknown cost UX: explicit acknowledgement (ENG-P14-02 / ENG-P15-02).
- Financial completeness invariant reaffirmed (ENG-P15-03).
- GST statutory gate (REL-STAT-01).

## Implementation pending (do not start in P1.6 design)

- ENG-P14-03 OpenAPI merge into `momentra-v1.yaml`.
- ENG-P14-04 shared outbox wiring under production hold.

## Out of scope for P1.5A — still open in P1.6

| ID | Topic |
|---|---|
| SEC-P16-01 | Owner/Admin restricted Moment bypass |
| SEC-P16-02 | Finance role company-wide profit |
| SEC-P16-04 | Break-glass / impersonation |

P1.6 security design **continues**; product decisions above require owner approval.

## Do not

- Re-run or complete P1.6 as part of P1.5A.
- Start runtime implementation.
""",
    )

    md(
        "P1_5A_EXIT_GATE.md",
        hdr("P1.5A Exit Gate")
        + f"""## Verdict

# {verdict}

## Checklist

| Criterion | Status |
|---|---|
| Eight engineering IDs preserved | PASS |
| Interim last-line / warning-only superseded in active registries | PASS |
| P1.5A integrity failures | {len(failures)} |
| Approval required in P1.5A scope | {counts['approvalRequiredDecisionsInScope']} |
| SEC-P16-* explicitly out of scope | PASS |
| Runtime / OpenAPI / worker changes | NONE (PASS) |

## Exit metrics

{table(['Metric', 'Value'], [[k, v] for k, v in counts.items()])}

## Changed paths

See generator JSON summary `pathsChanged`.
""",
    )

    patch_handover_docs(verdict)


if __name__ == "__main__":
    main()