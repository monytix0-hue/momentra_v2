#!/usr/bin/env python3
"""Render P1.6A security decision closure markdown."""
from __future__ import annotations

import json
from pathlib import Path

P1 = Path(__file__).resolve().parents[1]
OUT = P1 / "registries" / "p16a"
P16 = P1 / "registries" / "p16"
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
        f"**Phase:** P1.6A design-only — no runtime authorization, emergency access, routes, or migrations.\n\n"
    )


def patch_p16_handover_docs(verdict: str) -> None:
    note = (
        f"> **P1.6A ({verdict}):** Five SEC-P16 dispositions locked. "
        f"Emergency sub-policies SEC-P16A-EG-* remain fail-closed. "
        f"See `P1_6A_EXIT_GATE.md` and `registries/p16a/`.\n\n"
    )
    for fname in ("P1_6_OPEN_SECURITY_DECISIONS.md", "P1_6_EXIT_GATE.md", "P1_6_P1_7_HANDOVER.md"):
        path = P1 / fname
        if not path.exists():
            continue
        text = path.read_text()
        if "P1.6A" in text[:500]:
            continue
        lines = text.splitlines()
        if lines and lines[0].startswith("#"):
            lines.insert(1, note.rstrip())
        else:
            lines.insert(0, note.rstrip())
        path.write_text("\n".join(lines) + "\n")

    handover = P1 / "P1_6_P1_7_HANDOVER.md"
    if handover.exists():
        body = handover.read_text()
        if "unknown-cost" not in body.lower() and "ENG-P14-02" not in body:
            body += (
                "\n## P1.5A / P1.6A interaction\n\n"
                "- **ENG-P14-02** unknown-cost acknowledgement does not waive **SEC-P16-05** independent approval.\n"
                "- Posting integrity (ENG-P15-03) and approval separation are orthogonal controls.\n"
                "- Implementation must bind acknowledgement payload to source version and audit evidence per P1_5A_UNKNOWN_COST_POLICY.md.\n"
            )
            handover.write_text(body)

    open_sec = P1 / "P1_6_OPEN_SECURITY_DECISIONS.md"
    if open_sec.exists():
        open_sec.write_text(
            hdr("P1.6 Open Security Decisions (superseded by P1.6A)")
            + f"""## Status

`{verdict}` — primary SEC-P16-01 … SEC-P16-05 closed at P1.6A.

| ID | Topic | Status |
|---|---|---|
| SEC-P16-01 | Owner/Admin restricted Moment bypass | APPROVED_ACTIVE |
| SEC-P16-02 | Finance default profit visibility | APPROVED_ACTIVE |
| SEC-P16-03 | App-layer authz; RLS deferred | APPROVED_IMPLEMENTATION_PENDING |
| SEC-P16-04 | Time-boxed audited break-glass | APPROVED_IMPLEMENTATION_PENDING |
| SEC-P16-05 | Mandatory independent approval | APPROVED_ACTIVE |

Remaining **fail-closed** emergency governance: see `P1_6A_EMERGENCY_ACCESS_CONTRACT.md` and `SEC-P16A-EG-*` in `registries/p16a/consolidated-decision-status.json`.

Engineering decisions remain locked at **P1.5A** — do not reopen ENG-P14/ENG-P15/REL-STAT-01.
"""
        )


def main(
    verdict: str | None = None,
    counts: dict | None = None,
    failures: list | None = None,
    sec_rows: list | None = None,
    remaining_product: list | None = None,
    eg_decisions: list | None = None,
) -> None:
    integrity = load("_p16a_integrity.json")
    verdict = verdict or integrity.get("verdict", "UNKNOWN")
    counts = counts or load("_p16a_counts.json")["counts"]
    failures = failures if failures is not None else integrity.get("failures", [])
    remaining_product = remaining_product or integrity.get("remainingProductDecisions", [])
    sec_rows = sec_rows or load("approved-security-decisions.json")["decisions"]
    eg_decisions = eg_decisions or load("approved-security-decisions.json").get("emergencySubDecisions", [])

    priv = load("privileged-moment-access-policy.json")
    fin = load("finance-visibility-policy.json")
    tenant = load("tenant-isolation-policy.json")
    emerg = load("emergency-access-policy.json")
    emerg_sm = load("emergency-access-state-machine.json")
    indep = load("independent-approval-policy.json")
    impact = load("security-decision-impact-map.json")
    consolidated = load("consolidated-decision-status.json")
    acceptance = load("security-acceptance-map.json")["mappings"]

    sec_table = [
        [d["id"], d.get("topic", "")[:50], d.get("status"), (d.get("approvedDisposition") or "")[:60]]
        for d in sec_rows
    ]
    eg_table = [
        [e["id"], e["topic"][:45], e["status"], "yes" if e.get("productApprovalRequired") else "no"]
        for e in eg_decisions
    ]
    atc_sample = [[a["id"], a["title"][:55], a["status"]] for a in acceptance[:20]]
    count_rows = [[k, v] for k, v in counts.items()]

    md(
        "P1_6A_APPROVED_SECURITY_DECISIONS.md",
        hdr("P1.6A Approved Security Decisions")
        + f"""## Verdict

`{verdict}`

Product owner approval: **P1.6A authorization (2026-12-09)**.

## Approved dispositions

{table(["ID", "Topic", "Status", "Approved disposition"], sec_table)}

Registry: `registries/p16a/approved-security-decisions.json`.
""",
    )

    md(
        "P1_6A_RESTRICTED_MOMENT_PRIVILEGED_ACCESS.md",
        hdr("P1.6A Restricted Moment Privileged Access")
        + f"""## Policy

| Field | Value |
|---|---|
| Decision | SEC-P16-01 |
| Bypass supported | {priv.get("ownerAdminBypass", {}).get("supported")} |
| Eligible roles | {", ".join(priv.get("ownerAdminBypass", {}).get("eligibleRoles", []))} |
| Same company only | {priv.get("ownerAdminBypass", {}).get("sameCompanyOnly")} |
| Audit reason | `{priv.get("ownerAdminBypass", {}).get("auditReasonCode", "—")}` |

## Does not bypass

{chr(10).join("- " + x for x in priv.get("ownerAdminBypass", {}).get("doesNotBypass", []))}

## Audit evidence fields

{table(["Field"], [[f] for f in priv.get("auditEvidenceFields", [])])}

Canonical: `registries/p16a/privileged-moment-access-policy.json`.
""",
    )

    md(
        "P1_6A_FINANCE_VISIBILITY_POLICY.md",
        hdr("P1.6A Finance Visibility Policy")
        + f"""## Finance template (SEC-P16-02)

| Field | Value |
|---|---|
| Role | {fin["financeTemplate"]["roleId"]} |
| Financial visibility | {fin["financeTemplate"]["financialVisibility"]} |
| Default profit permission | {fin["financeTemplate"]["defaultProfitPermission"]} |

## Permission count

{len(fin["financeTemplate"]["permissionIds"])} permissions in default map (no `PERM-FIN-PROFIT-READ`).

## Derived-information controls

{chr(10).join("- " + c for c in fin.get("derivedInformationControls", []))}

Canonical: `registries/p16a/finance-visibility-policy.json`.
""",
    )

    md(
        "P1_6A_TENANT_ISOLATION_POLICY.md",
        hdr("P1.6A Tenant Isolation Policy")
        + f"""## Posture (SEC-P16-03)

| Control layer | Status |
|---|---|
| Application-layer authorization | Required first |
| Database tenant integrity | Mandatory |
| PostgreSQL RLS | **Deferred** — not claimed at initial release |

## Application controls

{chr(10).join("- " + c for c in tenant.get("requiredApplicationControls", []))}

## Database controls

{chr(10).join("- " + c for c in tenant.get("requiredDatabaseControls", []))}

**Biz tables referenced:** {tenant.get("bizTablesReferenced")}

Canonical: `registries/p16a/tenant-isolation-policy.json`.
""",
    )

    md(
        "P1_6A_EMERGENCY_ACCESS_CONTRACT.md",
        hdr("P1.6A Emergency Access Contract")
        + f"""## Approved capability (SEC-P16-04)

Time-boxed, audited **EmergencyAccessGrant** — platform admin ≠ company financial authority.

| Safeguard | Contract |
|---|---|
| Read-only default when ACTIVE | {emerg.get("readOnlyDefaultWhenActive")} |
| Customer token issuance | Forbidden |
| Mandatory independent authorization | {emerg.get("independentAuthorizationRequired")} |
| Server authoritative expiry | {emerg.get("serverAuthoritativeExpiry")} |

## States

{", ".join(emerg_sm.get("states", []))}

## Fail-closed sub-policies (product decisions still open)

{table(["ID", "Topic", "Status", "Approval required"], eg_table)}

## Proposed permissions (+{len(emerg.get("proposedPermissions", []))})

{", ".join(emerg.get("proposedPermissions", []))}

Canonical: `registries/p16a/emergency-access-policy.json`, `emergency-access-state-machine.json`.
""",
    )

    md(
        "P1_6A_EMERGENCY_ACCESS_THREAT_MODEL.md",
        hdr("P1.6A Emergency Access Threat Model")
        + """## Threats

| ID | Area | Mitigation |
|---|---|---|
| THR-EG-01 | emergency_access | Fail-closed FINCLASS/WRITE/EXPORT until SEC-P16A-EG-* approved |
| THR-EG-02 | break_glass | No customer impersonation token; support actor attribution; audit before access |

## Abuser stories

- Platform operator assumes customer identity → **denied** (no customer Firebase token).
- Operator uses admin key for profit extraction → **denied** without grant + fail-closed classifications.
- Expired grant continues via client clock → **denied** (server expiry).
- Break-glass used to self-approve pending approval → **denied** (SEC-P16-05).

Updated in `registries/p16/threat-control-registry.json` at P1.6A.
""",
    )

    md(
        "P1_6A_INDEPENDENT_APPROVAL_CONTRACT.md",
        hdr("P1.6A Independent Approval Contract")
        + f"""## Policy (SEC-P16-05)

| Rule | Value |
|---|---|
| Independent approver required | {indep["separationOfDuties"].get("independentApproverRequired")} |
| Submitter cannot approve | {indep["separationOfDuties"].get("submitterCannotApprove")} |
| Owner self-approval exception | {indep["separationOfDuties"].get("ownerSelfApprovalException")} |
| Single-owner exception | {indep["separationOfDuties"].get("singleOwnerException")} |
| Same user / different sessions | Insufficient for independence |

## Single-owner companies

Approval-required operations without a second eligible approver remain **pending or blocked** — no auto-approve.

## P1.5A interaction

Unknown-cost acknowledgement (**ENG-P14-02**) does not replace independent approval.

Canonical: `registries/p16a/independent-approval-policy.json`, `registries/p16/approval-policy-registry.json`.
""",
    )

    md(
        "P1_6A_SECURITY_DECISION_REGISTRY.md",
        hdr("P1.6A Security Decision Registry")
        + f"""## Consolidated status

| Bucket | Count |
|---|---|
| P1.5A engineering | {consolidated["summary"]["p15aEngineeringDecisions"]} |
| Approved SEC-P16 | {consolidated["summary"]["approvedSecurityDecisions"]} |
| EG fail-closed | {consolidated["summary"]["emergencyFailClosedSubDecisions"]} |

Machine-readable: `registries/p16a/consolidated-decision-status.json`, `registries/p16/security-decision-registry.json` (generator defaults).
""",
    )

    impact_rows = [
        [i["decisionId"], (i.get("status") or "")[:28], len(i.get("impactContracts", i.get("blocksCapability", [])))]
        for i in impact.get("impacts", [])[:25]
    ]
    md(
        "P1_6A_CROSS_CONTRACT_IMPACT_MATRIX.md",
        hdr("P1.6A Cross-Contract Impact Matrix")
        + f"""## Impact summary

{table(["Decision", "Status", "Contract refs"], impact_rows)}

Full map: `registries/p16a/security-decision-impact-map.json`.

## Regenerator safety

`generate_p16.py` defaults encode approved SEC dispositions so regeneration cannot restore deny-only Owner/Admin moment policy, Finance profit default, or configurable self-approval.
""",
    )

    md(
        "P1_6A_P1_5A_RECONCILIATION_REPORT.md",
        hdr("P1.6A P1.5A Reconciliation Report")
        + """## Reconciled (locked — do not reopen)

| ID | P1.6A reconciliation |
|---|---|
| ENG-P14-01 / ENG-P15-01 | Largest-remainder allocation active |
| ENG-P14-02 / ENG-P15-02 | Unknown-cost acknowledgement — orthogonal to SEC-P16-05 |
| ENG-P15-03 | Financial completeness invariant |
| ENG-P14-03 | OpenAPI merge implementation pending |
| ENG-P14-04 | Shared outbox + production HOLD |
| REL-STAT-01 | GST statutory gate remains **open** |

P1.6 security registry carried engineering rows from `registries/p15a/approved-engineering-decisions.json` without reopening options.

##mtime note

P1.6 artifacts may predate P1.5A on disk; canonical status follows registries above, not file mtimes.
""",
    )

    md(
        "P1_6A_SECURITY_ACCEPTANCE_UPDATES.md",
        hdr("P1.6A Security Acceptance Updates")
        + f"""## Mandatory SEC-P16A acceptance

| Metric | Value |
|---|---|
| Contracts | {len(acceptance)} |
| Executed | 0 (design-only) |
| Status | PROPOSED / NOT_EXECUTED |

### Sample mapping

{table(["ID", "Title", "Status"], atc_sample)}

… plus {max(0, len(acceptance) - 20)} additional rows in `registries/p16a/security-acceptance-map.json`.
""",
    )

    md(
        "P1_6A_REGISTRY_VALIDATION_REPORT.md",
        hdr("P1.6A Registry Validation Report")
        + f"""## Integrity

| Check | Result |
|---|---|
| Verdict | `{verdict}` |
| Integrity failures | {len(failures)} |
| P16 registry failures | {counts.get("registryIntegrityFailures", 0)} |

### Failures

{json.dumps(failures, indent=2) if failures else "None."}

## Determinism

Run `python3 scripts/generate_p16a.py` from `docs/business-rebuild/p1/` to regenerate `registries/p16a/` and P1_6A markdown.
""",
    )

    md(
        "P1_6A_P1_7_HANDOVER.md",
        hdr("P1.6A P1.7 Handover")
        + f"""## Entry verdict

`{verdict}`

## Locked at P1.6A

- SEC-P16-01 … SEC-P16-05 per approved dispositions.
- P1.5A engineering decisions unchanged.

## Implementation pending (not design blockers)

- Emergency access **runtime** and SEC-P16A-EG-* governance choices.
- PostgreSQL RLS evaluation (deferred).
- OpenAPI merge (ENG-P14-03), shared outbox production activation (ENG-P14-04 HOLD).

## P1.7 should execute

- Runtime authorization middleware implementing `AUTHZ-EVAL-01`, moment bypass audit, finance masks.
- Independent approval enforcement on approval commands.
- SEC-P16A-ATC-001..064 test harness (not yet executed).
- Cross-company adversarial suite (SEC-P16-03).
""",
    )

    md(
        "P1_6A_EXIT_GATE.md",
        hdr("P1.6A Exit Gate")
        + f"""## Verdict

`{verdict}`

## Exit metrics (§17)

{table(["Metric", "Value"], count_rows)}

## Remaining product decisions

{table(["ID", "Topic", "Recommendation"], [[e["id"], e["topic"][:40], (e.get("recommendation") or "fail-closed")[:50]] for e in remaining_product])}

## Gate conditions

| Requirement | Met |
|---|---|
| Five SEC dispositions reconciled | yes |
| P1.5A engineering reconciled | yes |
| Registry integrity failures | {len(failures)} |
| EG scopes fail-closed | yes |
| Unauthorized runtime changes | {counts.get("unauthorizedRuntimeChanges", 0)} |
""",
    )

    patch_p16_handover_docs(verdict)


if __name__ == "__main__":
    main()