# Funding Policy (DEC-FIN-FUND-01)

Momentra V1 **records** financial activity. It does **not** initiate bank/UPI/provider transfers.

| Mode | Behavior |
|---|---|
| Completed payment recording | PaySomeone / advances with actual evidence, eligible account, currency, actor, integrity, DB locks |
| Payment planning / commitment | No cash journal / no settlement POSTED |
| Actual payment initiation | **Deferred** — unavailable |

Unknown funding ≠ verified zero. No fabricated openings. No overdraft. Unreconciled historical payment → unresolved/draft path if contract exists; else block POSTED settlement and report dependency.
