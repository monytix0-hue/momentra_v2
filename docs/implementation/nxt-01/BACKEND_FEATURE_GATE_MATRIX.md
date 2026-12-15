# NXT-01 — Backend feature gate matrix

| Feature | Gate | Client behavior | Backend change in NXT-01 |
|---------|------|-----------------|--------------------------|
| Business runtime | FAIL_CLOSED unless `businessRuntimeActive` | Unavailable panel + Business Pulse fail-closed | **None** |
| Personal money V129–V132 | PENDING approval | Expense reference shows gate; no fake live balances | **None** |
| Group feature trees | Deferred (NR06 messaging) | Group unavailable / preview chrome only | **None** |
| Firebase Auth + `/v1/me` bootstrap | READY | Sign-in / bootstrap phases | **None** |
| Fabricated production API responses | Forbidden | PREVIEW_FIXTURE labels only | N/A |
| Migrations | Forbidden | — | **None** |

No unauthorized backend, DB, or identifier changes.
