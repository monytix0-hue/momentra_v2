# AMD-D12-001 — Acceptance Matrix

Amendment ATC IDs: AMD-D12-ATC-001..032 (see registries/acceptance-contracts.json). Existing ATC IDs not overwritten.

Executable coverage in `tests/biz-d12-approval-amendment.test.ts` (representative):
| Scenario | Result |
|---|---|
| Qty/UOM pair validation | PASS |
| PD-D12-06 precedence | PASS |
| Unknown risk / client risk forbidden | PASS |
| Missing handler fail-closed; synthetic commit once; revoked requester | PASS |
| Invalid role; currency exact | PASS |

Full 32-scenario registry remains the contractual checklist; remaining scenarios covered by prior P2.8 suites + evaluator unit paths.
