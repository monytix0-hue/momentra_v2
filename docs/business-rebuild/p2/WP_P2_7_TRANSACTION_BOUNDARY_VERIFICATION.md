# WP-P2.7 Transaction Boundary Verification

Boundary: single `withTransaction` / `runCommand` including domain mutation, platform idempotency complete, optional biz mirror, audit, outbox.

Verified on disposable PostgreSQL (not mocked rollback):
- Forced throw after domain INSERT rolls back product row
- Forced throw after mirror INSERT rolls back domain + mirror
- Forced throw before audit/outbox leaves no partial durable effects
- Invalid `resourceId` forcing platform `completeIdempotency` failure rolls back entire TX
- No domain_event / audit / extension row for rolled-back aggregate
- Idempotency does not remain SUCCEEDED after rollback
- Valid retry after rollback completes successfully
