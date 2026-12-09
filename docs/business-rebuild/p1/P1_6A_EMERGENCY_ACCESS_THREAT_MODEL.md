# P1.6A Emergency Access Threat Model

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.6A design-only — no runtime authorization, emergency access, routes, or migrations.

## Threats

| ID | Area | Mitigation |
|---|---|---|
| THR-EG-01 | emergency_access | Fail-closed FINCLASS/WRITE/EXPORT until SEC-P16A-EG-* approved |
| THR-EG-02 | break_glass | No customer impersonation token; support actor attribution; audit before access |

## Abuser stories

- Platform operator assumes customer identity → **denied** (no customer Firebase token).
- Operator uses admin key for profit extraction → **denied** without grant + fail-closed classifications.
- Expired grant continues via client clock → **denied** (server expiry).
- Break-glass used to self-approve pending approval → **denied** (SEC-P16-05).

Updated in `registries/p16/threat-control-registry.json` at P1.6A.
