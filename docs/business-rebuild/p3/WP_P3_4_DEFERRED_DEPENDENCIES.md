# WP-P3.4 Deferred Dependencies

| Item | Owner package / decision | Blocks |
|---|---|---|
| AllocateAdvance + JT_ADVANCE_IN | Future finance WP / product | Unallocated advances |
| Multi-obligation single settlement | WP assignment | Matched multi-invoice payments |
| Settlement reversal / correction | P3.7+ | Corrections |
| Opening cash/bank journals | P3.2 residual / product templates | Complete opening BS |
| Settlement risk classifier rules | Product DEC | Risk-required approval policies |
| Cash/bank overdraft policy | Frozen funding controls | Negative cash if policy requires |
| FX difference posting | JT_FX_DIFFERENCE_BLOCKED | Foreign currency settlement |
| WP-P3.5 tax | Explicit stop | GST engines |
| Production posting | REL-* gates | Live ledger |
| Concurrent dual-client stress fixture | Hardening | Extra concurrency evidence |

## WP-P3.5 entry conditions (proposed)

1. P3.4 checkpoint authorized and tagged
2. Settlement eligibility stable in disposable env
3. Explicit tax product decisions closed
4. REL-STAT-01 / REL-OFF-FIN-01 reviewed — remain OPEN until authorized
5. No production worker activation
