# BUSINESS_PRODUCT_MODEL_DECISIONS

**Phase:** NXT-B00  
**Authority lock date:** 2026-12-18  
**Sources:** Pack README + industry HTML/DOCX + `backend/api/src/modules/biz/moment-types.ts`

## Precedence (binding)

1. Approved Unified Obsidian V1.0 — neutral shell / background / surface colors  
2. Industry HTML — composition, visual design, interactions  
3. Latest functional DOCX — functionality, financial effects, lifecycle  
4. Master V6 — shared architecture, integration, navigation  
5. Actual backend source + schema + verified OpenAPI — endpoint availability  
6. Explicitly approved product decisions — supersede older conflicting designs  

Unresolved conflicts are recorded in `BUSINESS_SOURCE_CONFLICTS_AND_GAPS.md` — do not silently pick.

## Canonical Business Moment types (locked)

Aligned to backend `MOMENT_TYPE_CATALOG` (five frozen types) and pack product model:

| Moment type id | Product label | Pack HTML | Pack Functional | Model notes |
|---|---|---|---|---|
| `TRADING_DISTRIBUTION` | Trading & Distribution | V5.0 | V5.1 | **One** unified Moment; trading / wholesale / distribution / dealership capabilities; explicit stock ownership & custody |
| `RETAIL_STORE` | Retail Store | V2.3 | V6.0 | Fast Sell, Quick Sale, Itemized Sale; direct purchase; unified stock ops; source-linked returns; **no** obsolete order/fulfilment nav |
| `MANUFACTURING` | Manufacturing & Job Work | V8.1 | V8.1 | **One** unified Manufacturing Moment; stock production, customer-order production, outsourced & customer-owned processing; optional Job Work; preserve lineage/financial/inventory invariants |
| `CLIENT_CAMPAIGN` | Client Campaign | Marketing V1.0 | Marketing V6.0 | Distinct selectable Moment under Marketing & Campaigns |
| `OWN_BUSINESS_CAMPAIGN` | Own Business Campaign | Marketing V1.0 | Marketing V6.0 | Distinct selectable Moment; **must not** expose/accept external-client invoice, collection, or receivable ops |

Backend already encodes Own Campaign forbid: `OWN_CAMPAIGN_FORBIDDEN_CAPABILITIES = ['MKT_CLIENT_INVOICE']` and Retail forbid list for order/PO capabilities.

## Marketing supporting prototypes

| Artifact | Status |
|---|---|
| `marketing setup.html` | Supporting reference — reconcile against Marketing Functional V6.0 before coding |
| `quickadds v6.6.html` | Supporting reference — not automatically authoritative over V6.0 functional |

## Restaurant and Services

| Decision | Status |
|---|---|
| Covered by supplied Retail-only contract? | **No** |
| Approved separate authorities located in this pack? | **No** |
| Invent experiences? | **Forbidden** |
| Track as missing authorities? | **Yes** — does not block the four supplied verticals |
| Backend catalog exclusion | Trading catalog lists `Restaurant`, `Consumer Service` under `excluded` |

## Architecture product model (native)

```
Authenticated session
→ Business context
→ Authorized company workspace
→ Selected Business Moment
→ Typed native navigation
→ Industry-specific renderer
→ Shared services
→ Authoritative backend (/v1/biz)
```

- Single shared navigation architecture; scoped caches  
- Company/Moment switch clears or isolates stale records, forms, navigation  
- **No** WebView / iframe / HTML browser-local fixture state as production native  
- Hosts: `Mobile apps/APK_NXT`, `Mobile apps/Momentra_next` only  

## Production activation

| Gate | Actual |
|---|---|
| `isBizV1RuntimeEnabled()` default | **false** (fail closed) |
| Opt-in | `BIZ_V1_RUNTIME_ENABLED=1|true` **or** `FEATURE_FLAGS.biz_v1_runtime === true` |
| Legacy `/v1/business/*` | Retired → unavailable |
| Global enable | **Forbidden** for NXT-B00 |

## Personal freeze

Personal checkpoint `f59ed16b` preserved as ancestor. Personal is **not** COMPLETE. Further Personal feature work is frozen pending Business NXT-B01+ review, except emergency regressions.
