# WP-P2.8-C Transaction Failure Injection

Disposable PG `runCommand` inject after `approval_request` INSERT → thrown AppError:
- Request row rolled back (count 0)
- No orphan audit/outbox for that attempt

Gateway idempotent submit replay + conflicting payload covered in checkpoint suite.
