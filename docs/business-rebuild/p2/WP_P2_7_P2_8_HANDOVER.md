# WP-P2.8 Handover (from WP-P2.7)

**Next eligible:** WP-P2.8 Approval and audit (explicit authorization required)

## Provided by WP-P2.7
- Command registration + gateway allowlist
- Fail-closed APPROVAL_REQUIRED boundary
- Decimal-safe primitives and acknowledgement gates
- V110 idempotency extension mirror
- Transaction/idempotency/concurrency verification harness

## WP-P2.8 must
- Implement approval policy + request lifecycle without Owner/Admin self-approval exception
- Not weaken command allowlist or actor derivation
- Keep emergency disabled; workers inactive until authorized
