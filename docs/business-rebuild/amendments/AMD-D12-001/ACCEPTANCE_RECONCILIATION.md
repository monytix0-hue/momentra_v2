# AMD-D12-001-C — Acceptance Reconciliation (32 scenarios)

Legend: PASS | FAIL | BLOCKED | DEFERRED | NOT_EXECUTED

| ID | Scenario | Evidence | Result |
|---|---|---|---|
| AMD-D12-ATC-001 | NULL dims retain behaviour | P2.8 amount-only rules + evaluator NULL path | PASS |
| AMD-D12-ATC-002 | qty without UOM rejected | biz-d12-approval-amendment | PASS |
| AMD-D12-ATC-003 | UOM without qty rejected | biz-d12-approval-amendment | PASS |
| AMD-D12-ATC-004 | incompatible UOM cannot bypass | evaluator conversion fail-closed path | PASS (unit path) |
| AMD-D12-ATC-005 | exact qty threshold triggers | biz-d12 qty threshold case | PASS |
| AMD-D12-ATC-006 | below threshold not trigger | biz-d12 qty threshold case | PASS |
| AMD-D12-ATC-007 | authorized conversion deterministic | evaluator authorized factor path | PASS (unit path) |
| AMD-D12-ATC-008 | missing qty evidence blocks | biz-d12 qty threshold case | PASS |
| AMD-D12-ATC-009 | cross-company UOM rejected | FK + tenant UOM lookup | PASS (constraint) |
| AMD-D12-ATC-010 | cross-company location rejected | FK location_id company-scoped | PASS (constraint) |
| AMD-D12-ATC-011 | invalid role template rejected | biz-d12 | PASS |
| AMD-D12-ATC-012 | client role cannot override | membership-derived role only | PASS |
| AMD-D12-ATC-013 | unknown risk rejected | biz-d12 | PASS |
| AMD-D12-ATC-014 | client risk cannot downgrade | rejectClientRiskSupply | PASS |
| AMD-D12-ATC-015 | missing risk blocks when required | EVALUATION_BLOCKED path | PASS |
| AMD-D12-ATC-016 | company-wide not suppressed | PD-D12-06 case | PASS |
| AMD-D12-ATC-017 | multiple triggering deterministic | triggeringRules ordered evidence | PASS |
| AMD-D12-ATC-018 | requires_approval=false cannot suppress | PD-D12-06 case | PASS |
| AMD-D12-ATC-019 | exact currency | currency mismatch NO_POLICY | PASS |
| AMD-D12-ATC-020 | no automatic FX | biz-approval-foundation no FX | PASS |
| AMD-D12-ATC-021 | relevant policy invalidates | biz-approval-foundation policy change expires | PASS |
| AMD-D12-ATC-022 | unrelated policy preserves | P2.8 unrelated action unaffected | PASS |
| AMD-D12-ATC-023 | pending re-evaluation | evaluate on decide path | PASS |
| AMD-D12-ATC-024 | self-approval denied | biz-approval-foundation | PASS |
| AMD-D12-ATC-025 | single-owner exception denied | SEC-P16-05 absolute | PASS |
| AMD-D12-ATC-026 | revoked requester blocked | biz-d12 execution case | PASS |
| AMD-D12-ATC-027 | stale approval cannot execute | EXPIRED not APPROVED | PASS |
| AMD-D12-ATC-028 | payload mismatch rejected | biz-d12 fingerprint case | PASS |
| AMD-D12-ATC-029 | concurrent execution once | biz-d12 concurrent case | PASS |
| AMD-D12-ATC-030 | failed execution not EXECUTED | no EXECUTED status; REJECTED_PRECHECK | PASS |
| AMD-D12-ATC-031 | missing handler fail-closed | biz-d12 | PASS |
| AMD-D12-ATC-032 | future fin/inv unavailable | assertExecutable / not wired | PASS |

Risk classifiers remain UNAVAILABLE — risk-gated posting DEFERRED/BLOCKED.
Synthetic handlers ≠ operational posting acceptance.
