# WP-P2.10 Performance Evidence

Local disposable measurements only — **not** production capacity claims.

| Observation | Result |
|---|---|
| CreateProduct wall time (integration) | < 5s bound (actual ~tens of ms locally) |
| Full Business suite (169 tests) | ~3.4s wall |
| Integration suite (9 tests) | ~1.2s wall |
| Outbox claim | SKIP LOCKED batch; claim-scoped ack |
| Indexes | Prior V106–V111 tenant/unique indexes retained |
| Connection lifecycle | Shared pool; test `--test-force-exit` |
| Bottlenecks / deps | Projection/finance engines not present; no P2 blocking hot path identified |

Do not extrapolate disposable timings to production.
