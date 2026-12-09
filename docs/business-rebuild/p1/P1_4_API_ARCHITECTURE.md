# P1.4 API Architecture
**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` (`business-rebuild-p0-complete`) — design only.
## Canonical convention
- Canonical: `/v1` (matches `app.ts`)
- Compatibility alias: `/api/v1` → same router
- New Business: `/v1/biz/*` (do not reactivate `/v1/business`)
- Admin: `/admin/api/biz/*` with `X-Admin-Key`
## Hybrid shape
Resource foundation + `POST /v1/biz/commands` + batch/eligible-source reads + media/stories jobs + restricted admin.
No duplicated command implementations. Legacy 501 documented separately.
