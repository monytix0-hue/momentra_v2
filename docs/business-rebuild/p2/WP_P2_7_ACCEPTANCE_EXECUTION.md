# WP-P2.7 Acceptance Execution Matrix

Suite: `npx tsx --test tests/biz-command-infrastructure.test.ts` → **26 PASS / 0 FAIL**

| Area | Cases | Result |
|---|---|---|
| Gateway allowlist / schema / payload / spoof | 7 | PASS |
| Approval + UI-only fail-closed | 2 | PASS |
| Idempotency replay/conflict/redaction/mirror | 2 | PASS |
| Concurrency stale version | 1 | PASS |
| Transaction rollback | 1 | PASS |
| Decimal + acknowledgement integrity | 2 | PASS |
| Registry/aliases + cross-company + V110 | 3 | PASS |
| Checkpoint: concurrent identical + conflict + cross-tenant key | 3 | PASS |
| Checkpoint: replay authz (revoked / CLOSED) | 2 | PASS |
| Checkpoint: failure injection + retry | 1 | PASS |
| Checkpoint: V110 catalog + 24-set equality | 2 | PASS |

**Reconciliation:** implement-only baseline was **18**. WP-P2.7-C added **8** checkpoint cases (concurrent, replay authz, TX injection, catalog/set). No mandatory cases removed.

Future finance/inventory ATCs (AT-P12-06/22/23/30 domain engines) — not executed as PASS; infrastructure analogs covered without activating deferred commands.
