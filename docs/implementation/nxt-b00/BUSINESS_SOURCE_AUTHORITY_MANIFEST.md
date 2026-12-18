# BUSINESS_SOURCE_AUTHORITY_MANIFEST

**Phase:** NXT-B00  
**Verified:** 2026-12-18  
**Repo HEAD at verification:** `047561c7` (ancestor includes Personal checkpoint `f59ed16b`)

## Archive

| Item | Path | Notes |
|---|---|---|
| Supplied ZIP | `momentra screens/momentra business screens/Momentra_Business_Implementation_Pack_Complete.zip` | Preserved as-is (name without `(1)`; contents match supplied pack) |
| ZIP SHA-256 | `9bd92961a144a5f035f1509f59efe90c8a6bdf0032c7e95992e442410035591d` | Computed locally |
| Extracted tree | `…/Momentra_Business_Implementation_Pack_Complete/Momentra_Business_Implementation_Pack/` | Original directory structure retained |
| ZIP file count | **34** | Matches pack review |
| Pack file count | **34** | Includes 2 files not listed in CSV (see gaps) |
| Manifest entries | **32** | `00_start_here/source_manifest.csv` |

## SHA-256 verification

Evidence: `docs/implementation/nxt-b00/evidence/source_manifest_verification.json`

| Metric | Result |
|---|---|
| Entries checked | 32 |
| Matches | **32** |
| Mismatches | **0** |
| Missing files | **0** |

## Binding authorities (registered)

| Authority | Pack path | Role |
|---|---|---|
| Pack README | `00_start_here/README.md` | Implementation order + source rules |
| Master UI/UX Architecture Implementation Contract V6 | `00_start_here/architecture/Momentra_Business_V6_Master_UI_UX_Architecture_Implementation_Contract.docx` | Shared architecture, shell, routing, integration |
| Visual UI/UX & Architecture Handbook V6 | `00_start_here/architecture/Momentra_Business_V6_Visual_UI_UX_Architecture_Handbook.docx` | Visual system |
| Unified Business V6 HTML | `06_unified_reference/momentra_business_unified_v6.html` | Integrated visual reference (not Create Moment replacement) |
| Trading HTML V5.0 | `04_industries/01_trading_distribution/prototypes/momentra_trading_distribution_v5_0.html` | Trading composition/interaction |
| Trading Functional V5.1 | `04_industries/01_trading_distribution/contracts/Momentra_Trading_Distribution_V5_1_Integrated_Functional_Specification.docx` | Trading functionality |
| Retail HTML V2.3 | `04_industries/02_retail/prototypes/momentra_retail_v2_3.html` | Retail composition/interaction |
| Retail Functional V6.0 | `04_industries/02_retail/contracts/Momentra_Retail_Store_V6_0_Integrated_Functional_Specification.docx` | Retail functionality |
| Manufacturing HTML V8.1 | `04_industries/03_manufacturing/prototypes/momentra_manufacturing_v8_1.html` | Manufacturing composition/interaction |
| Manufacturing Functional V8.1 | `04_industries/03_manufacturing/contracts/Momentra_Manufacturing_V8_1_Integrated_Functional_Specification.docx` | Manufacturing functionality |
| Marketing HTML V1.0 | `04_industries/04_marketing/prototypes/momentra_marketing_campaigns_v1_0.html` | Marketing composition/interaction |
| Marketing Functional V6.0 | `04_industries/04_marketing/contracts/Momentra_Marketing_Campaigns_V6_0_Integrated_Functional_Specification.docx` | Marketing functionality |
| Marketing setup HTML | `04_industries/04_marketing/supporting_prototypes/marketing setup.html` | Supporting reference only |
| Marketing Quick Adds V6.6 HTML | `04_industries/04_marketing/supporting_prototypes/quickadds v6.6.html` | Supporting reference only |
| Shared modules (7 HTML) | `03_shared_modules/**` | Shared component references |
| Workspace HTML | `02_workspace/**` | Company, create Moment, empty states |
| Foundation HTML | `01_foundation/**` | Theme, account, app states |
| Business Stories HTML | `05_business_stories/momentra_business_stories_v1.html` | Story surface reference |
| Four Story contracts | `05_business_stories/contracts/**` | Industry Story contracts |
| Actual backend OpenAPI | `backend/api/openapi/` | Endpoint availability (runtime also required) |
| Biz module source | `backend/api/src/modules/biz/` | Commands, gates, moment types |

## Explicit non-authorities

- HTML sample/localStorage fixture state
- Logical DOCX routes as deployed endpoints
- Legacy `/v1/business/*` (retired → `BUSINESS_UNAVAILABLE`)
- Old `Mobile apps/apk` / `Mobile apps/momentra` Business ERP trees as production NXT hosts
- Invented Restaurant / Services experiences (no pack contract)

## Files in pack but not hashed as content rows

34 on-disk files = 32 hashed content entries + these two CSV companions (expected):

1. `00_start_here/source_manifest.csv` (the hash list itself)
2. `00_start_here/original_source_manifest.csv` (companion)

They are not silent product authorities.
