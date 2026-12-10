# WP-P2.6 Implementation Report

## Entry
- Branch `business-v4-clean`
- WP-P2.5 tag `business-v1-p2-5-complete` → SHA `9d61691389517fa2cedb9a7bbb107af118fc308f`
- Freeze `c85b4cda437971cfebe43bf0b93b78fe56e97af2` unchanged
- Architecture deviations: **0**

## Runtime reuse
Company Workspace, membership FOR UPDATE, AUTHZ-EVAL-01, Moment lifecycle, capability catalog (unchanged P2.5 setup caps), `runCommand`, idempotency, audit+outbox, Zod validation, biz router fail-closed, disposable test DB guards.

## Entities implemented
product, party, category, location, channel, unit_of_measure, unit_conversion, party_relationship (DDL)

## Commands / queries / API
10 master commands via `POST /v1/biz/commands`; 6 read routes (products/categories/parties/locations/channels/uoms).

## Conformance notes
- Product kinds: FINISHED | MATERIAL | SERVICE | SEMI_FINISHED | OTHER
- Party kinds: CUSTOMER | SUPPLIER | BUYER | VENDOR | CLIENT | AGENCY | PRINCIPAL | JOB_WORKER | OTHER
- Location kinds: STORE | WAREHOUSE | FACTORY | OFFICE | YARD | OTHER
- Events: ProductUpserted, PartyUpserted, CategoryUpserted, LocationUpserted, ChannelUpserted, UnitConversionConfigured
- Audit action codes: BIZ_PRODUCT_CREATE/UPDATE, BIZ_CATEGORY_CREATE, BIZ_SUBCATEGORY_CREATE, BIZ_CUSTOMER_CREATE, BIZ_SUPPLIER_CREATE, BIZ_PARTY_ADD_ROLE_*, BIZ_LOCATION_CREATE, BIZ_CHANNEL_CREATE, BIZ_UNIT_CONVERSION_CREATE

## Moment association
Locations/channels optional `moment_id` with composite FK to same-company business_moment. Product/party/category company-owned; Moment used for access scoping on search and command authorization.

## Query/search
Authz-before-count; status/kind/role/category filters; stable order by display_name + id; eligible defaults ACTIVE; contact masking.

## Tax metadata
HSN/SAC + GSTIN accepted as metadata only; no filing; no inferred zero tax; no transaction tax calculation.
