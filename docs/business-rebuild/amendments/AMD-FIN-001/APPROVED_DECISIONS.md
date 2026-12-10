# AMD-FIN-001 — Approved Decisions (6/6)

Product owner authorization supersedes prior proposal recommendations.

| Decision ID | Selection |
|---|---|
| DEC-FIN-OPEN-OFFSET-01 | Existing **EQUITY** account with `opening_classification=OPENING_BALANCE` |
| DEC-FIN-OPEN-JT-01 | **JT_OPENING_AR** / **JT_OPENING_AP**; atomic obligation + journal |
| DEC-FIN-OPEN-TIMING-01 | Post atomically on eligible command commit; drafts/approvals unposted |
| DEC-FIN-OPEN-DATE-01 | Explicit `biz.company.accounting_cutover_on`; preserve original/due dates separately |
| DEC-FIN-RISK-OPEN-01 | Deterministic classifier `amd-fin-001.v1` → **MEDIUM** for opening cmds; missing evidence fail-closed |
| DEC-FIN-SETTLE-ELIG-01 | Require **JOURNAL_BACKED** + settlement integrity (P3.4); incomplete ineligible |

## Explicitly rejected

- SUSPENSE as opening offset
- New opening clearing account code without further authority
- Silent cutover inference (created_at / now / first command)
- Automatic LOW risk fallback
- Silent backfill of pre-existing obligation-only rows
