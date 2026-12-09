# P0-C Admin Reconciliation

**Date:** 2026-12-09

## Changes

| Surface | Change |
|---|---|
| Admin tab label | `Business setups` → `Business setups (retired)` |
| `renderBusinessSetups` | Banner: historical read-only; not live ops; 501 isolation called out |
| Empty state CTA | Removed “Activate from Business → Create…” operational nudge |
| `GET /admin/api/.../business-setups` | Still returns preserved DB telemetry; adds `meta.status=HISTORICAL_READ_ONLY` |

## Preserved

- Personal setups, Group Experiences, founder/product tabs unchanged
- No fabricated zero financial metrics
- No new Business admin experience
- Historical activation counts remain readable when rows exist

## Files

- `admin-dashboard/src/main.ts`
- `backend/typescript/src/api/admin/telemetry-router.ts`
