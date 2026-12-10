# WP-P3.1 — Integrity Verification

| Invariant | Evidence |
|---|---|
| Balanced debit=credit | App reject + deferred trigger |
| Non-negative single-side lines | CHECK + app |
| Duplicate source rejection | Unique index |
| Atomic header+lines | Single transaction |
| No public write | 404/405/501 on `/v1/biz/journals` |
| No operational posting | No finance commands registered |
