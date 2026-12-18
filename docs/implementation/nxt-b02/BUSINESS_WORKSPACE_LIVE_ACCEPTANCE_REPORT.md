# BUSINESS_WORKSPACE_LIVE_ACCEPTANCE_REPORT — NXT-B02 (closes NXT-B01 gates)

## Verdict: BLOCKED

Isolated Business-enabled runtime could not be completed: **Docker engine unavailable** (`/var/run/docker.sock` missing). API process was started on `127.0.0.1:3010` with disposable env overrides (`BIZ_V1_RUNTIME_ENABLED=true`, intended DB `55432` / Redis `56380`) but Postgres refused connections.

| Journey | Result |
|---|---|
| Company creation | **BLOCKED** |
| Membership resolution | **BLOCKED** |
| Company joining | **BLOCKED** |
| Company switching | **BLOCKED** |
| Company overview | **BLOCKED** |
| Permission enforcement | **BLOCKED** (code-reviewed: write actor + role gates on clients) |
| Invitation acceptance | **BLOCKED** |
| Membership revocation | **BLOCKED** |
| Cross-company isolation | **BLOCKED** |
| Refresh / application restart | **BLOCKED** |
| Delayed response isolation | **BLOCKED** |

### Disposable identity (intended)

| Resource | Identity |
|---|---|
| Postgres | `postgresql://postgres@127.0.0.1:55432/momentra_nxt_b02` |
| Redis | `redis://127.0.0.1:56380/0` |
| API | `http://127.0.0.1:3010` via `backend/api/scripts/nxt-b02-api-start.mjs` |

### Protected original backlog

Read-only reaffirmation from prior evidence (no processing, no production DB access this session):

`498 | 0 | 40489f42212fcb4e17f5809956b979aa`

**NOT_EXECUTED** live recheck — no authorized connection to the protected store from this host; constraint preserved by policy (no drain/replay).

### Production Business

Remain **fail-closed** (`biz_v1_runtime` default off). Disposable launcher only enables runtime locally.
