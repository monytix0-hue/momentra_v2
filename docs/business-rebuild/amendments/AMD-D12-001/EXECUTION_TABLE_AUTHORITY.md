# AMD-D12-001 — approved_command_execution Authority

## Authorizing contracts
- `APPROVED_EXECUTION_CONTRACT.md` / registries (AMD-D12-001)
- PD-D12-08 / PD-D12-09 / PD-D12-10 / SEC-P16-05
- Migration `V112__biz_approval_d12_policy_dimensions.sql`

## Purpose
Execution **evidence** for approved-command boundary outcomes. Not a second idempotency store.

| Concern | Authority |
|---|---|
| Command deduplication | `platform.idempotency_record` via `runCommand` (sole) |
| Business mirror | `biz.command_idempotency_extension` |
| Execution-once safety | Partial unique index on `(approval_request_id) WHERE status='COMMITTED'` |

## Columns
execution_id, company_id, approval_request_id, target_command_id, payload_hash, requester/approver/executor user ids, policy_rule_ids, status (COMMITTED|REJECTED_PRECHECK|ROLLED_BACK), resource_id, error_code, audit timestamps/actors.

## Semantics
- Does **not** invent APPROVED→EXECUTED on `approval_request`.
- Binds approval request + target command + payload fingerprint + independent approver.
- Synthetic handlers verify infra only; not production registrations.
- Public/domain execution must still enter through `runCommand` for platform idempotency when exposed as a command.
