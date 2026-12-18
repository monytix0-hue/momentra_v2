# Business Story — Export & Security Report

## Approved export (interim)

| Format | Status | Notes |
|---|---|---|
| Native share sheet — sanitized multi-page `text/plain` | **IMPLEMENTED** | Ordered P1–P8; no UUIDs/tokens; RESTRICTED metrics omitted |
| PDF | **NOT_IMPLEMENTED** | Requires approved artifact pipeline + fonts; do not invent external renderer |
| Story images / PNG gallery | **NOT_IMPLEMENTED** | Same |
| Auto-send to external recipients | **FORBIDDEN** | Share sheet is user-initiated only |

## In-app viewing vs exported copy

- **In-app:** membership and Moment authorization rechecked via existing `/v1/biz` pulse loads; restricted metrics may show as RESTRICTED placeholders.
- **Exported text:** strips company/moment/user/story ids and UUID-shaped tokens; omits RESTRICTED values. An exported file is a static copy — recipients outside Momentra are outside live ACL. Operators must treat exports as disclosure events.

## Isolation checks

| Check | Result |
|---|---|
| Cross-company denial via Story | **PARTIAL** — relies on existing biz authz for pulse; dedicated Story API not yet shipped |
| Cross-Moment denial | **PARTIAL** — same |
| Client-facing vendor cost strip | **PARTIAL** — share sanitizer + Own omission; role matrix NOT_EXECUTED |
| Cached Story isolation on company switch | **PARTIAL** — preview is in-memory per host; no disk cache of Story payloads |
| Unauthorized direct Story API | **N/A** — no biz Story write API until schema approval |
| Revoked membership on saved Story | **BLOCKED** — no persisted Stories |

## Do not claim

Do not claim export security COMPLETE until PDF/image paths and dedicated Story read ACL are implemented and fixture-tested.
