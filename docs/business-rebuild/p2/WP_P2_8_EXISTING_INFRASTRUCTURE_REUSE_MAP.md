# WP-P2.8 Existing Infrastructure Reuse Map

| Capability | Reused from | Notes |
|---|---|---|
| Company Workspace / membership | WP-P2.3 | Tenant boundary |
| AUTHZ-EVAL-01 + role permissions | WP-P2.4 | PERM-GOV-SETTINGS-WRITE, PERM-APPR-* |
| Approval independence helper | WP-P2.4 `authz/approval-independence.ts` | SEC-P16-05 |
| Moment lifecycle / capability | WP-P2.5 | Shared across five Moment types |
| Master data commands (gated) | WP-P2.6 | Gate wraps CreateProduct etc. |
| Command registry / executeBizCommand / runCommand | WP-P2.7 | Extended, not replaced |
| Decimal-safe money | WP-P2.7 `decimal.ts` | Threshold + amount compare |
| Idempotency + biz extension | platform + V110 | Unchanged |
| Audit + outbox | platform `recordCommandSideEffects` | No competing audit system |
| Fail-closed HTTP | `bizUnimplementedHttp` | Finance/inventory still 501 |
