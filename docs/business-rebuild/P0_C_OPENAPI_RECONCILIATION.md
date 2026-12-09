# P0-C OpenAPI Reconciliation

**Date:** 2026-12-09  
**Baseline SHA:** `250f8d072d362b1d11cb3b1c419bd42db47d067a`

## Actions

1. Archived pre-P0-C Business path inventory to  
   `docs/business-rebuild/historical/business-openapi-paths-pre-p0c.json` (44 endpoints).  
   Full inventory copy: `historical/business-endpoint-inventory-pre-p0c.json`.
2. Updated `scripts/build-openapi.ts`:
   - `implStatus` includes `UNAVAILABLE`
   - All Business-tagged `/business/*`, `/companies/*`, `/company/invites/*` endpoints → `UNAVAILABLE`
   - Generated responses for UNAVAILABLE ops: **501** (`Error501`), 401, 500
   - Spec description documents P0 isolation
3. Added `openapi/schemas/responses.yaml#/Error501`
4. Documented `business.*` ProjectionHint enum codes as legacy decode-only in `schemas/common.yaml`
5. Regenerated: `openapi/momentra-v1.yaml`, `endpoint-inventory.json`, `momentra-v1.bundled.yaml`

## Commands

```bash
cd backend/typescript
npm run openapi:build
npm run openapi:bundle
npm run openapi:validate   # PASS — 89 paths + health
npx tsx --test tests/openapi-contract.test.ts  # 10/10 pass
```

## Runtime consistency

| Runtime | OpenAPI |
|---|---|
| `/v1/business/*`, `/v1/companies/*`, `/v1/company/invites/*` → 501 `BUSINESS_UNAVAILABLE` | `x-momentra-impl: UNAVAILABLE` + 501 |
| Personal/Group/media/auth unchanged | Still `IMPLEMENTED` |

**Inventory check:** 44/44 Business-domain inventory rows are `UNAVAILABLE`; 0 still `IMPLEMENTED`.

## Client codegen

`openapi:generate-kotlin` / `openapi:generate-swift` not re-run in P0-C (PowerShell scripts; mobile out of cleanup commit scope). Active YAML is the source of truth for the API contract.

## Historical preservation

Pre-isolation Business operations retained as JSON under `docs/business-rebuild/historical/` for P1 traceability — not advertised as operational.
