# P1.5A OpenAPI Implementation Handover

**Decision:** ENG-P14-03  
**Status:** APPROVED — IMPLEMENTATION PENDING  
**Approval evidence:** Product owner explicitly approved engineering decision dispositions (P1.5A authorization)

## Canonical artifacts

| Role | Path |
|---|---|
| Canonical OpenAPI | `backend/typescript/openapi/momentra-v1.yaml` |
| Bundled | `backend/typescript/openapi/momentra-v1.bundled.yaml` |
| Business draft (design-only) | `docs/business-rebuild/p1/registries/p14/openapi.biz.v1.draft.json` |

## Preserve

- Canonical prefix `/v1/biz`; alias `/api/v1/biz`
- Legacy `/v1/business` → HTTP 501
- Public typed entry `POST /v1/biz/commands`
- Personal/Group contracts, auth, and error conventions

## Implementation-time checklist (not executed in P1.5A)

1. Merge draft into `momentra-v1.yaml` with biz tags
2. Prevent duplicate operationIds / schema names / routes
3. Preserve versioning + security schemes
4. Validate merge; regenerate clients where applicable
5. Verify canonical + alias behavior

## P1.5A restriction

Do **not** merge active OpenAPI, register routes, or change runtime bindings in this stage.

Registry: `registries/p15a/implementation-decision-registry.json`
