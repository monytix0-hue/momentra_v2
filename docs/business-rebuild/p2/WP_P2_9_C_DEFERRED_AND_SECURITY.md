# WP-P2.9-C Deferred Requirements + Service Identity

## Service identity

- Identity: `momentra-biz-worker` (`BIZ_SERVICE_IDENTITY`)
- Attribution: original actor on domain_event is evidence, not worker authority
- Workers do not impersonate Owner/Admin/Finance/emergency support
- Effects company-scoped; restricted-Moment privacy preserved via audit-only bypass event
- No unauthorized finance/inventory posting; no emergency access activation
- Sensitive payload redaction on DLQ reason messages (bounded length; no unrestricted replay)

## Worker / scheduler activation

| Flag | Value |
|---|---|
| BIZ_WORKERS_PRODUCTION_ENABLED | 0 |
| BIZ_SCHEDULERS_ENABLED | 0 |
| BIZ_OUTBOX_TEST_CONSUMER | 1 (tests only) |
| Production authorized | false |

Fail-closed: missing disposable PG identity / mismatched `MOMENTRA_TEST_DB_INSTANCE_ID` / non-local Redis rejected by test safety helpers.

## Approval boundary (WP-P2.8 carry-forward)

Independent approval; immutable payload; policy-change invalidation; PENDING preserved; unrelated requests unaffected; approved-to-executed deferred; four domain-specific handlers fail-closed. Approved ≠ completed transaction.

### D-12 deferred (retain IDs / blockers)

- Quantity
- Role
- Location
- Risk

Do not mark complete approval governance production-ready.

## Future packages (not PASS)

Projection, finance, inventory, Memory, Attention, AI consumers — deferred to WP-P2.10+.
