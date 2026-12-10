# AMD-D12-001 — Contract Change Matrix

| Original contract | Original version | Original representation | Amended representation | Reason | Authority | Packages | Acceptance |
|---|---|---|---|---|---|---|---|
| D-12 approval dimensions | freeze inventory | amount+currency only (qty/role/location/risk deferred) | Typed columns on `biz.approval_threshold_rule` | Close D-12 gaps | PD-D12-01..05,07, ED-D12-01 | AMD-D12-001 | AMD-D12-ATC-001..015 |
| Approval precedence | proposal “most-specific wins” | Ambiguous / specificity | Any matching requirement wins; permissive cannot suppress | Align product | PD-D12-06 | AMD-D12-001 | AMD-D12-ATC-016..018 |
| NULL semantics | underspecified | — | NULL = unconstrained policy dim; not auto-approve | Fail-closed clarity | PD-D12-04 | AMD-D12-001 | AMD-D12-ATC-001,008,015 |
| Risk | deferred | — | LOW/MEDIUM/HIGH/CRITICAL server-derived; no classifier → UNAVAILABLE | PD-D12-02 | AMD-D12-001 | AMD-D12-ATC-013..015 |
| Approved execution | deferred engines | no shared boundary | `executeApprovedCommand` + `biz.approved_command_execution` | Shared infra | PD-D12-08..10, SEC-P16-05 | AMD-D12-001 | AMD-D12-ATC-024..032 |
| Journal schema | WP-P3.1 assigned | proposed tables | Additive `journal_entry`/`journal_line` | Scaffolding | P3.1-PARALLEL | WP-P3.1 | WP-P3.1 ATCs |

No silent changes. No unrelated redesign.
