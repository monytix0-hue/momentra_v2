# WP-P3.8 Exit Acceptance Matrix (design)

Frozen title: **Finance integrity gate**.

| Gate | Status dependency |
|---|---|
| Journal balance + immutability | P3.1 READY |
| Account integrity | P3.2 partial (cash/bank opening gap) |
| Opening balances complete | BLOCKED — cash/bank + stock |
| Obligation reconciliation | P3.3 + AMD-FIN READY for AR/AP opening |
| Settlement reconciliation | P3.4 foundation READY; advances BLOCKED |
| Advance reconciliation | BLOCKED |
| Tax evidence | P3.5 BLOCKED (REL-STAT-01) |
| Currency / FX | P3.6 blocked differences preserved |
| Correction/reversal integrity | P3.7 BLOCKED |
| Tenant isolation / visibility | Continuous |
| Independent approval | AMD-D12 READY |
| Idempotency / concurrency / atomicity | Continuous |
| Event/outbox consistency | Continuous |
| Unsupported ops rejected | Continuous |
| Inventory-coupled finance | P4 |

Do not claim complete Finance Engine readiness while mandatory rows remain BLOCKED.
