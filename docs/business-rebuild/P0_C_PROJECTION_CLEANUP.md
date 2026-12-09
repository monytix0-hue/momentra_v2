# P0-C Projection Cleanup

**Date:** 2026-12-09

## Removed from active processing

| Location | Change |
|---|---|
| `api/v1/router.ts` poll create/vote/close | Dropped `business.pulse` / `business.moments` from published hints |
| `modules/moment/projection-routing.ts` | `BUSINESS` → `[]` (no obsolete codes) |

## Retained (decode / compatibility)

| Item | Reason | Removal condition |
|---|---|---|
| `PROJECTION_CODES` / `LEGACY_MAP` `business.*` | Legacy client hint decode | Remove after clients stop sending Business hint codes (P1+) |
| OpenAPI ProjectionHint enum `business.*` | Documented as decode-only | Same |
| Projection BUSINESS empty actions | Fail-closed adapter | Replace when new Business projections ship |

## Guarantees

- Personal/Group hint semantics unchanged
- No conversion of unavailable Business values into zero metrics
- New Business create cannot publish Business hints (schema/route isolation)
