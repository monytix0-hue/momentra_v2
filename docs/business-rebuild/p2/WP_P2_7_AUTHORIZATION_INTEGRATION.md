# WP-P2.7 Authorization Integration

- Server-derived actor from `RequestContext`
- Handlers call AUTHZ-EVAL-01 inside transaction
- Gateway rejects client actor/owner spoof before dispatch
- Shared executor does not weaken command-specific safeguards
- Restricted-Moment / revoke freshness covered by prior WP-P2.4/P2.6 suites (regression PASS)
- Approval-bound commands fail closed until WP-P2.8
- Offline evidence accepted for compatibility; never authoritative authorization
- **Replay disclosure:** `runCommand.onReplay` revalidates active company membership (and company not CLOSED) before returning stored results; mutation is not re-executed
- Invite secrets redacted via `persistResult` + `mapReplay`
- Cross-company CreateProduct rejected
