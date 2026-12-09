# P1.6 Moment Access Contract

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Scope:** design-only — no runtime Business routes, middleware, workers, or migrations.

## Modes

| Mode | Rule |
|---|---|
| COMPANY | Discoverable by members with `PERM-MOMENT-READ`; actions still require command permissions |
| RESTRICTED | Requires `PERM-MOMENT-RESTRICTED` |

## Owner/Admin bypass

Supported: **True** — pending `None`.

Access-gate exception only — not unrestricted authorization
