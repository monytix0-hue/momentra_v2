# P1.3 Table and Column Dictionary

Proposed schema `biz`. Full machine-readable: `registries/p13/tables.json`, `columns.json`.

## `biz.company`
- Owner: company_access
- Purpose: Authoritative company tenant (rebuild); legacy business.company preserved separately
- PK: `company_id`
- Class: authoritative
- Company scope: False | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| company_id | UUID | False |  |  |
| display_name | TEXT | False |  |  |
| base_currency_code | CHAR(3) | False | 'INR' |  |
| status | TEXT | False | 'ACTIVE' |  |
| settings_json | JSONB | False | '{}'::jsonb | bounded non-monetary config |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.company_membership`
- Owner: company_access
- Purpose: User membership in company
- PK: `membership_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| membership_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| user_id | UUID | False |  | core.user_profile |
| role_code | TEXT | False |  |  |
| status | TEXT | False | 'ACTIVE' |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.company_invite`
- Owner: company_access
- Purpose: Company invite codes (/c/{code}) — rebuild; distinct from Group /j/
- PK: `invite_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| invite_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| code | TEXT | False |  |  |
| role_code | TEXT | False |  |  |
| expires_at | TIMESTAMPTZ | True |  |  |
| status | TEXT | False | 'OPEN' |  |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.business_moment`
- Owner: moment_lifecycle
- Purpose: Business Moment bound to company + type
- PK: `moment_id`
- Class: authoritative
- Company scope: True | Moment scope: True
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| moment_id | UUID | False |  | may align with core.moment |
| company_id | UUID | False |  |  |
| moment_type | TEXT | False |  |  |
| display_name | TEXT | False |  |  |
| lifecycle_status | TEXT | False | 'DRAFT' |  |
| activated_at | TIMESTAMPTZ | True |  |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.moment_capability`
- Owner: moment_lifecycle
- Purpose: Enabled operating capabilities per Moment
- PK: `moment_capability_id`
- Class: versioned_config
- Company scope: True | Moment scope: True
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| moment_capability_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | False |  |  |
| capability_code | TEXT | False |  |  |
| enabled | BOOLEAN | False | TRUE |  |
| config_json | JSONB | False | '{}'::jsonb |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.moment_grant`
- Owner: company_access
- Purpose: Moment-scoped access grants
- PK: `grant_id`
- Class: authoritative
- Company scope: True | Moment scope: True
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| grant_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | False |  |  |
| user_id | UUID | False |  |  |
| permission_set | TEXT[] | False |  |  |
| location_ids | UUID[] | True |  |  |
| status | TEXT | False | 'ACTIVE' |  |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.approval_threshold_rule`
- Owner: approvals
- Purpose: Configurable approval thresholds (no hardcoded INR fixtures)
- PK: `rule_id`
- Class: versioned_config
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| rule_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | True |  |  |
| action_code | TEXT | False |  |  |
| currency_code | CHAR(3) | False |  |  |
| threshold_amount | NUMERIC(19,4) | True |  |  |
| requires_approval | BOOLEAN | False | FALSE |  |
| effective_from | DATE | False |  |  |
| effective_to | DATE | True |  |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.party`
- Owner: parties_relationships
- Purpose: Customers, suppliers, principals, dealers, job-workers
- PK: `party_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| party_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| party_kind | TEXT | False |  |  |
| display_name | TEXT | False |  |  |
| status | TEXT | False | 'ACTIVE' |  |
| tax_ids_json | JSONB | False | '{}'::jsonb |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.party_relationship`
- Owner: parties_relationships
- Purpose: Principal/dealer and related links
- PK: `relationship_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| relationship_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| from_party_id | UUID | False |  |  |
| to_party_id | UUID | False |  |  |
| relationship_type | TEXT | False |  |  |
| status | TEXT | False | 'ACTIVE' |  |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.location`
- Owner: locations
- Purpose: Warehouses, stores, plants
- PK: `location_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| location_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | True |  |  |
| display_name | TEXT | False |  |  |
| location_kind | TEXT | False |  |  |
| tax_registration_id | UUID | True |  |  |
| status | TEXT | False | 'ACTIVE' |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.channel`
- Owner: catalogue_categories
- Purpose: Sales/distribution channels
- PK: `channel_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| channel_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | True |  |  |
| display_name | TEXT | False |  |  |
| status | TEXT | False | 'ACTIVE' |  |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.category`
- Owner: catalogue_categories
- Purpose: Product/material categories
- PK: `category_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| category_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| parent_category_id | UUID | True |  |  |
| display_name | TEXT | False |  |  |
| status | TEXT | False | 'ACTIVE' |  |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.unit_of_measure`
- Owner: units_conversions
- Purpose: UOM definitions
- PK: `uom_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| uom_id | UUID | False |  |  |
| company_id | UUID | True |  | null = system |
| code | TEXT | False |  |  |
| display_name | TEXT | False |  |  |
| decimal_scale | INT | False | 6 |  |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.unit_conversion`
- Owner: units_conversions
- Purpose: Conversion factors with snapshotability
- PK: `conversion_id`
- Class: versioned_config
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| conversion_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| from_uom_id | UUID | False |  |  |
| to_uom_id | UUID | False |  |  |
| factor | NUMERIC(18,8) | False |  |  |
| effective_from | DATE | False |  |  |
| effective_to | DATE | True |  |  |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.product`
- Owner: catalogue_categories
- Purpose: Products, materials, SKUs — master only; no implicit stock/cash
- PK: `product_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| product_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| sku_code | TEXT | True |  |  |
| display_name | TEXT | False |  |  |
| product_kind | TEXT | False |  |  |
| category_id | UUID | True |  |  |
| base_uom_id | UUID | False |  |  |
| tax_classification_id | UUID | True |  |  |
| status | TEXT | False | 'ACTIVE' |  |
| attributes_json | JSONB | False | '{}'::jsonb |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.tax_jurisdiction`
- Owner: taxation
- Purpose: Tax jurisdiction configuration
- PK: `jurisdiction_id`
- Class: versioned_config
- Company scope: False | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| jurisdiction_id | UUID | False |  |  |
| company_id | UUID | True |  |  |
| code | TEXT | False |  |  |
| display_name | TEXT | False |  |  |
| adapter_code | TEXT | False |  | e.g. IN_GST |
| config_json | JSONB | False | '{}'::jsonb |  |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.tax_registration`
- Owner: taxation
- Purpose: Company tax registrations
- PK: `tax_registration_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| tax_registration_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| jurisdiction_id | UUID | False |  |  |
| registration_number | TEXT | False |  |  |
| status | TEXT | False | 'ACTIVE' |  |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.tax_classification`
- Owner: taxation
- Purpose: Effective-dated classifications/rates
- PK: `tax_classification_id`
- Class: versioned_config
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| tax_classification_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| jurisdiction_id | UUID | False |  |  |
| code | TEXT | False |  | e.g. HSN |
| display_name | TEXT | False |  |  |
| components_json | JSONB | False |  | CGST/SGST/IGST rates structure |
| effective_from | DATE | False |  |  |
| effective_to | DATE | True |  |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.tax_snapshot`
- Owner: taxation
- Purpose: Immutable tax snapshot bound to a posted document
- PK: `tax_snapshot_id`
- Class: immutable_posting
- Company scope: True | Moment scope: False
- Versioning: immutable | Immutable posted: True
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| tax_snapshot_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| source_document_type | TEXT | False |  |  |
| source_document_id | UUID | False |  |  |
| completeness_status | TEXT | False |  |  |
| treatment | TEXT | False |  | INCLUSIVE|EXCLUSIVE|UNKNOWN |
| jurisdiction_id | UUID | True |  |  |
| components_json | JSONB | False |  |  |
| captured_at | TIMESTAMPTZ | False | now() |  |
| created_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  |  |

## `biz.fx_snapshot`
- Owner: finance
- Purpose: Immutable FX snapshot for foreign-currency postings
- PK: `fx_snapshot_id`
- Class: immutable_posting
- Company scope: True | Moment scope: False
- Versioning: immutable | Immutable posted: True
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| fx_snapshot_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| from_currency | CHAR(3) | False |  |  |
| to_currency | CHAR(3) | False |  |  |
| rate | NUMERIC(18,8) | False |  |  |
| rate_direction | TEXT | False |  |  |
| effective_at | TIMESTAMPTZ | False |  |  |
| source | TEXT | False |  | MANUAL|SYSTEM |
| captured_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  |  |

## `biz.system_account`
- Owner: finance
- Purpose: Chart of system accounts (not full ERP UI Phase 1)
- PK: `account_code`
- Class: versioned_config
- Company scope: False | Moment scope: False
- Versioning: none | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| account_code | TEXT | False |  |  |
| display_name | TEXT | False |  |  |
| account_class | TEXT | False |  |  |
| normal_balance | TEXT | False |  |  |

## `biz.company_account`
- Owner: finance
- Purpose: Company-enabled accounts / mappings
- PK: `company_account_id`
- Class: versioned_config
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| company_account_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| account_code | TEXT | False |  |  |
| enabled | BOOLEAN | False | TRUE |  |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.journal_entry`
- Owner: finance
- Purpose: Balanced double-entry journal header
- PK: `journal_entry_id`
- Class: immutable_posting
- Company scope: True | Moment scope: True
- Versioning: immutable | Immutable posted: True
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| journal_entry_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | True |  |  |
| business_effective_on | DATE | False |  |  |
| base_currency_code | CHAR(3) | False |  |  |
| source_command_id | TEXT | False |  |  |
| source_document_type | TEXT | True |  |  |
| source_document_id | UUID | True |  |  |
| fx_snapshot_id | UUID | True |  |  |
| status | TEXT | False | 'POSTED' |  |
| reversal_of_journal_entry_id | UUID | True |  |  |
| memo | TEXT | True |  |  |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.journal_line`
- Owner: finance
- Purpose: Journal debit/credit lines — must balance per entry
- PK: `journal_line_id`
- Class: immutable_posting
- Company scope: True | Moment scope: False
- Versioning: immutable | Immutable posted: True
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| journal_line_id | UUID | False |  |  |
| journal_entry_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| account_code | TEXT | False |  |  |
| debit_base | NUMERIC(19,4) | False | 0 |  |
| credit_base | NUMERIC(19,4) | False | 0 |  |
| txn_currency_code | CHAR(3) | True |  |  |
| debit_txn | NUMERIC(19,4) | True |  |  |
| credit_txn | NUMERIC(19,4) | True |  |  |
| party_id | UUID | True |  |  |
| line_memo | TEXT | True |  |  |

## `biz.commercial_document`
- Owner: finance
- Purpose: Sale/purchase/credit/expense/client invoice header
- PK: `document_id`
- Class: immutable_posting
- Company scope: True | Moment scope: True
- Versioning: optimistic_version | Immutable posted: True
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| document_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | False |  |  |
| document_type | TEXT | False |  |  |
| party_id | UUID | True |  |  |
| status | TEXT | False |  |  |
| business_effective_on | DATE | False |  |  |
| txn_currency_code | CHAR(3) | False |  |  |
| fx_snapshot_id | UUID | True |  |  |
| tax_snapshot_id | UUID | True |  |  |
| gross_txn | NUMERIC(19,4) | False |  |  |
| net_txn | NUMERIC(19,4) | True |  |  |
| tax_txn | NUMERIC(19,4) | True |  |  |
| gross_base | NUMERIC(19,4) | False |  |  |
| entry_mode | TEXT | False |  | AMOUNT_ONLY|ITEMIZED |
| journal_entry_id | UUID | True |  |  |
| source_order_id | UUID | True |  |  |
| reversal_of_document_id | UUID | True |  |  |
| correction_reason | TEXT | True |  |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.commercial_document_line`
- Owner: finance
- Purpose: Itemized commercial lines with source lineage
- PK: `line_id`
- Class: immutable_posting
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: True
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| line_id | UUID | False |  |  |
| document_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| line_no | INT | False |  |  |
| product_id | UUID | True |  |  |
| description | TEXT | True |  |  |
| quantity | NUMERIC(18,6) | True |  |  |
| uom_id | UUID | True |  |  |
| unit_price_txn | NUMERIC(19,4) | True |  |  |
| line_gross_txn | NUMERIC(19,4) | False |  |  |
| tax_snapshot_id | UUID | True |  |  |
| source_order_line_id | UUID | True |  |  |
| source_quotation_line_id | UUID | True |  |  |

## `biz.obligation`
- Owner: finance
- Purpose: Receivable/payable obligations with outstanding
- PK: `obligation_id`
- Class: authoritative
- Company scope: True | Moment scope: True
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| obligation_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | False |  |  |
| obligation_kind | TEXT | False |  |  |
| party_id | UUID | True |  |  |
| source_document_id | UUID | True |  |  |
| currency_code | CHAR(3) | False |  |  |
| original_amount | NUMERIC(19,4) | False |  |  |
| outstanding_amount | NUMERIC(19,4) | False |  |  |
| status | TEXT | False | 'OPEN' |  |
| due_on | DATE | True |  |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.settlement`
- Owner: finance
- Purpose: Cash/bank collection or payment header
- PK: `settlement_id`
- Class: immutable_posting
- Company scope: True | Moment scope: True
- Versioning: optimistic_version | Immutable posted: True
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| settlement_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | False |  |  |
| settlement_kind | TEXT | False |  |  |
| party_id | UUID | True |  |  |
| currency_code | CHAR(3) | False |  |  |
| amount | NUMERIC(19,4) | False |  |  |
| business_effective_on | DATE | False |  |  |
| fx_snapshot_id | UUID | True |  |  |
| journal_entry_id | UUID | True |  |  |
| tender_json | JSONB | True |  | split tender details |
| status | TEXT | False | 'POSTED' |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.settlement_allocation`
- Owner: finance
- Purpose: Immutable allocation of settlement to obligation
- PK: `allocation_id`
- Class: immutable_posting
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: True
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| allocation_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| settlement_id | UUID | False |  |  |
| obligation_id | UUID | False |  |  |
| allocated_amount | NUMERIC(19,4) | False |  |  |
| currency_code | CHAR(3) | False |  |  |
| created_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  |  |

## `biz.advance`
- Owner: finance
- Purpose: Customer/supplier advances
- PK: `advance_id`
- Class: authoritative
- Company scope: True | Moment scope: True
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| advance_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | False |  |  |
| party_id | UUID | False |  |  |
| advance_kind | TEXT | False |  |  |
| currency_code | CHAR(3) | False |  |  |
| original_amount | NUMERIC(19,4) | False |  |  |
| unallocated_amount | NUMERIC(19,4) | False |  |  |
| status | TEXT | False |  |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.inventory_movement`
- Owner: inventory
- Purpose: Authoritative physical movement ledger
- PK: `movement_id`
- Class: immutable_posting
- Company scope: True | Moment scope: True
- Versioning: immutable | Immutable posted: True
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| movement_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | False |  |  |
| movement_type | TEXT | False |  |  |
| product_id | UUID | False |  |  |
| location_id | UUID | False |  |  |
| owner_party_id | UUID | True |  | null = company-owned |
| owner_kind | TEXT | False | 'COMPANY' |  |
| custodian_kind | TEXT | False | 'COMPANY' |  |
| custodian_party_id | UUID | True |  |  |
| lot_code | TEXT | True |  |  |
| quantity | NUMERIC(18,6) | False |  | signed: +receipt -issue |
| uom_id | UUID | False |  |  |
| conversion_snapshot_json | JSONB | True |  |  |
| source_document_type | TEXT | True |  |  |
| source_document_id | UUID | True |  |  |
| source_line_id | UUID | True |  |  |
| reservation_id | UUID | True |  |  |
| correction_of_movement_id | UUID | True |  |  |
| business_effective_on | DATE | False |  |  |
| occurred_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  |  |
| created_at | TIMESTAMPTZ | False | now() |  |

## `biz.inventory_balance`
- Owner: inventory
- Purpose: Transactionally maintained on-hand balances (not authorization by projection alone)
- PK: `balance_id`
- Class: derived_balance
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| balance_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | True |  |  |
| product_id | UUID | False |  |  |
| location_id | UUID | False |  |  |
| owner_kind | TEXT | False |  |  |
| owner_party_id | UUID | True |  |  |
| lot_code | TEXT | True |  |  |
| on_hand_qty | NUMERIC(18,6) | False | 0 |  |
| reserved_qty | NUMERIC(18,6) | False | 0 |  |
| held_qty | NUMERIC(18,6) | False | 0 |  |
| in_transit_qty | NUMERIC(18,6) | False | 0 |  |
| available_qty | NUMERIC(18,6) | False | 0 | derived maintained: on_hand - reserved - held (company-owned rules) |
| version | BIGINT | False | 1 | optimistic concurrency |
| updated_at | TIMESTAMPTZ | False | now() |  |

## `biz.stock_reservation`
- Owner: inventory
- Purpose: Reservations for deferred handover and transfers
- PK: `reservation_id`
- Class: authoritative
- Company scope: True | Moment scope: True
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| reservation_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | False |  |  |
| product_id | UUID | False |  |  |
| location_id | UUID | False |  |  |
| quantity | NUMERIC(18,6) | False |  |  |
| consumed_qty | NUMERIC(18,6) | False | 0 |  |
| released_qty | NUMERIC(18,6) | False | 0 |  |
| status | TEXT | False |  |  |
| source_document_type | TEXT | False |  |  |
| source_document_id | UUID | False |  |  |
| expires_at | TIMESTAMPTZ | True |  | no auto-release of paid-sale reservations on generic timeout |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.pending_handover`
- Owner: inventory
- Purpose: Retail deferred physical issue
- PK: `pending_handover_id`
- Class: authoritative
- Company scope: True | Moment scope: True
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| pending_handover_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | False |  |  |
| sale_document_id | UUID | False |  |  |
| reservation_id | UUID | False |  |  |
| status | TEXT | False |  |  |
| quantity_pending | NUMERIC(18,6) | False |  |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.cost_layer`
- Owner: inventory
- Purpose: Acquisition/production cost layers (FIFO candidate) — valuation gated by ENG-P13-01
- PK: `cost_layer_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| cost_layer_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| product_id | UUID | False |  |  |
| location_id | UUID | False |  |  |
| owner_kind | TEXT | False | 'COMPANY' |  |
| original_qty | NUMERIC(18,6) | False |  |  |
| remaining_qty | NUMERIC(18,6) | False |  |  |
| unit_cost_base | NUMERIC(19,4) | True |  |  |
| cost_status | TEXT | False | 'KNOWN' |  |
| source_movement_id | UUID | False |  |  |
| received_at | TIMESTAMPTZ | False |  |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.cost_consumption`
- Owner: inventory
- Purpose: Layer consumption for issues/COGS
- PK: `cost_consumption_id`
- Class: immutable_posting
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: True
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| cost_consumption_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| cost_layer_id | UUID | False |  |  |
| movement_id | UUID | False |  |  |
| quantity | NUMERIC(18,6) | False |  |  |
| cost_base | NUMERIC(19,4) | True |  |  |
| created_at | TIMESTAMPTZ | False | now() |  |

## `biz.quotation`
- Owner: orders_fulfilment
- Purpose: Quotation header (commitment only)
- PK: `quotation_id`
- Class: authoritative
- Company scope: True | Moment scope: True
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| quotation_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | False |  |  |
| party_id | UUID | False |  |  |
| status | TEXT | False |  |  |
| current_version_no | INT | False | 1 |  |
| txn_currency_code | CHAR(3) | False |  |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.quotation_version`
- Owner: orders_fulfilment
- Purpose: Immutable issued quotation versions
- PK: `quotation_version_id`
- Class: immutable_posting
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: True
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| quotation_version_id | UUID | False |  |  |
| quotation_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| version_no | INT | False |  |  |
| payload_hash | TEXT | False |  |  |
| issued_at | TIMESTAMPTZ | True |  |  |
| totals_json | JSONB | False |  |  |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.quotation_line`
- Owner: orders_fulfilment
- Purpose: Quotation lines with remaining convertible qty
- PK: `quotation_line_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| quotation_line_id | UUID | False |  |  |
| quotation_version_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| line_no | INT | False |  |  |
| product_id | UUID | True |  |  |
| quantity | NUMERIC(18,6) | False |  |  |
| converted_qty | NUMERIC(18,6) | False | 0 |  |
| uom_id | UUID | False |  |  |
| unit_price_txn | NUMERIC(19,4) | True |  |  |

## `biz.commercial_order`
- Owner: orders_fulfilment
- Purpose: Customer/supplier orders — not retail create; commitment only
- PK: `order_id`
- Class: authoritative
- Company scope: True | Moment scope: True
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| order_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | False |  |  |
| order_side | TEXT | False |  |  |
| party_id | UUID | False |  |  |
| status | TEXT | False |  |  |
| txn_currency_code | CHAR(3) | False |  |  |
| source_quotation_id | UUID | True |  |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.order_line`
- Owner: orders_fulfilment
- Purpose: Independent ordered/invoiced/moved quantities (D-15)
- PK: `order_line_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| order_line_id | UUID | False |  |  |
| order_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| line_no | INT | False |  |  |
| product_id | UUID | False |  |  |
| uom_id | UUID | False |  |  |
| ordered_qty | NUMERIC(18,6) | False |  |  |
| invoiced_qty | NUMERIC(18,6) | False | 0 |  |
| received_qty | NUMERIC(18,6) | False | 0 |  |
| dispatched_qty | NUMERIC(18,6) | False | 0 |  |
| delivered_qty | NUMERIC(18,6) | False | 0 |  |
| returned_qty | NUMERIC(18,6) | False | 0 |  |
| cancelled_qty | NUMERIC(18,6) | False | 0 |  |
| version | BIGINT | False | 1 | optimistic concurrency |

## `biz.catalogue_share_grant`
- Owner: connected_moments_transfers
- Purpose: Eligible catalogue sharing between Connected Moments
- PK: `grant_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| grant_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| source_moment_id | UUID | False |  |  |
| dest_moment_id | UUID | False |  |  |
| product_id | UUID | True |  |  |
| status | TEXT | False | 'ACTIVE' |  |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.stock_request`
- Owner: connected_moments_transfers
- Purpose: Stock request between Moments
- PK: `stock_request_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| stock_request_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| source_moment_id | UUID | False |  |  |
| dest_moment_id | UUID | False |  |  |
| status | TEXT | False |  |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.transfer`
- Owner: connected_moments_transfers
- Purpose: Internal transfer header — same company only
- PK: `transfer_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| transfer_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| source_moment_id | UUID | False |  |  |
| dest_moment_id | UUID | False |  |  |
| source_location_id | UUID | False |  |  |
| dest_location_id | UUID | False |  |  |
| status | TEXT | False |  |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.transfer_line`
- Owner: connected_moments_transfers
- Purpose: Transfer lines with dispatch/receipt qty
- PK: `transfer_line_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| transfer_line_id | UUID | False |  |  |
| transfer_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| product_id | UUID | False |  |  |
| uom_id | UUID | False |  |  |
| requested_qty | NUMERIC(18,6) | False |  |  |
| dispatched_qty | NUMERIC(18,6) | False | 0 |  |
| received_qty | NUMERIC(18,6) | False | 0 |  |
| version | BIGINT | False | 1 | optimistic concurrency |

## `biz.bom_recipe`
- Owner: manufacturing_production
- Purpose: BOM/recipe versions — expected qty only
- PK: `bom_id`
- Class: authoritative
- Company scope: True | Moment scope: True
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| bom_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | False |  |  |
| output_product_id | UUID | False |  |  |
| version_no | INT | False |  |  |
| status | TEXT | False |  |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.bom_line`
- Owner: manufacturing_production
- Purpose: BOM input/output expected lines
- PK: `bom_line_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| bom_line_id | UUID | False |  |  |
| bom_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| line_role | TEXT | False |  |  |
| product_id | UUID | False |  |  |
| expected_qty | NUMERIC(18,6) | False |  |  |
| uom_id | UUID | False |  |  |

## `biz.production_plan`
- Owner: manufacturing_production
- Purpose: Production plan header
- PK: `plan_id`
- Class: authoritative
- Company scope: True | Moment scope: True
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| plan_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | False |  |  |
| status | TEXT | False |  |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.production_run`
- Owner: manufacturing_production
- Purpose: Production execution run
- PK: `run_id`
- Class: authoritative
- Company scope: True | Moment scope: True
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| run_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | False |  |  |
| plan_id | UUID | True |  |  |
| bom_id | UUID | True |  |  |
| status | TEXT | False |  |  |
| target_qty | NUMERIC(18,6) | True |  |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.production_consumption`
- Owner: manufacturing_production
- Purpose: Actual material consumption with source lineage
- PK: `consumption_id`
- Class: immutable_posting
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: True
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| consumption_id | UUID | False |  |  |
| run_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| product_id | UUID | False |  |  |
| quantity | NUMERIC(18,6) | False |  |  |
| uom_id | UUID | False |  |  |
| movement_id | UUID | False |  |  |
| source_balance_id | UUID | True |  |  |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.production_output`
- Owner: manufacturing_production
- Purpose: Outputs with QC disposition
- PK: `output_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| output_id | UUID | False |  |  |
| run_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| product_id | UUID | False |  |  |
| quantity | NUMERIC(18,6) | False |  |  |
| uom_id | UUID | False |  |  |
| disposition | TEXT | False |  |  |
| movement_id | UUID | True |  |  |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.production_cost_allocation`
- Owner: manufacturing_production
- Purpose: Eligible expense/overhead allocation to production — no duplicate expense
- PK: `allocation_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| allocation_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| run_id | UUID | False |  |  |
| source_expense_document_id | UUID | True |  |  |
| allocated_amount_base | NUMERIC(19,4) | False |  |  |
| allocation_basis | TEXT | False |  |  |
| status | TEXT | False |  |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.job_work_order`
- Owner: manufacturing_production
- Purpose: Give/Take job-work orders
- PK: `job_work_order_id`
- Class: authoritative
- Company scope: True | Moment scope: True
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| job_work_order_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | False |  |  |
| direction | TEXT | False |  |  |
| party_id | UUID | False |  |  |
| status | TEXT | False |  |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.job_work_line`
- Owner: manufacturing_production
- Purpose: Job-work lines with ownership and billable qty
- PK: `job_work_line_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| job_work_line_id | UUID | False |  |  |
| job_work_order_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| product_id | UUID | False |  |  |
| ownership_kind | TEXT | False |  |  |
| ordered_qty | NUMERIC(18,6) | False |  |  |
| completed_billable_qty | NUMERIC(18,6) | False | 0 |  |
| invoiced_qty | NUMERIC(18,6) | False | 0 |  |
| version | BIGINT | False | 1 | optimistic concurrency |

## `biz.campaign`
- Owner: marketing_campaigns
- Purpose: Campaign header for Client or Own Business Moment
- PK: `campaign_id`
- Class: authoritative
- Company scope: True | Moment scope: True
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| campaign_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | False |  |  |
| campaign_kind | TEXT | False |  | derived from moment_type |
| status | TEXT | False |  |  |
| objectives_json | JSONB | False | '{}'::jsonb |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.campaign_activity`
- Owner: marketing_campaigns
- Purpose: Activities, progress, issues
- PK: `activity_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| activity_id | UUID | False |  |  |
| campaign_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| assignee_user_id | UUID | True |  |  |
| status | TEXT | False |  |  |
| progress_json | JSONB | False | '{}'::jsonb |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.creative_asset`
- Owner: marketing_campaigns
- Purpose: Creative asset metadata
- PK: `creative_asset_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| creative_asset_id | UUID | False |  |  |
| campaign_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| media_object_id | UUID | True |  |  |
| status | TEXT | False |  |  |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.creative_version`
- Owner: marketing_campaigns
- Purpose: Versioned creatives with approval state
- PK: `creative_version_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| creative_version_id | UUID | False |  |  |
| creative_asset_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| version_no | INT | False |  |  |
| approval_status | TEXT | False |  |  |
| payload_hash | TEXT | False |  |  |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.media_booking`
- Owner: marketing_campaigns
- Purpose: Operational media booking — financial post via shared commands only when explicit
- PK: `media_booking_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| media_booking_id | UUID | False |  |  |
| campaign_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| vendor_party_id | UUID | True |  |  |
| status | TEXT | False |  |  |
| details_json | JSONB | False | '{}'::jsonb |  |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.client_funding_receipt`
- Owner: marketing_campaigns
- Purpose: Operational funding record — no invented posting; Own Campaign forbidden for client collection
- PK: `funding_receipt_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| funding_receipt_id | UUID | False |  |  |
| campaign_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| amount | NUMERIC(19,4) | True |  |  |
| currency_code | CHAR(3) | True |  |  |
| linked_settlement_id | UUID | True |  |  |
| status | TEXT | False |  |  |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.campaign_result_observation`
- Owner: marketing_campaigns
- Purpose: Observational results — not accounting sales
- PK: `observation_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| observation_id | UUID | False |  |  |
| campaign_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| metric_definition_id | UUID | False |  |  |
| period_start | DATE | False |  |  |
| period_end | DATE | False |  |  |
| observation_mode | TEXT | False |  |  |
| value_numeric | NUMERIC(24,6) | False |  |  |
| attribution_json | JSONB | False | '{}'::jsonb |  |
| correction_of_observation_id | UUID | True |  |  |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.metric_definition`
- Owner: marketing_campaigns
- Purpose: Campaign metric definitions
- PK: `metric_definition_id`
- Class: versioned_config
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| metric_definition_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| code | TEXT | False |  |  |
| unit | TEXT | False |  |  |
| display_name | TEXT | False |  |  |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.plan_target`
- Owner: plans_targets
- Purpose: Versioned targets
- PK: `plan_target_id`
- Class: versioned_config
- Company scope: True | Moment scope: True
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| plan_target_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | False |  |  |
| version_no | INT | False |  |  |
| payload_json | JSONB | False |  |  |
| status | TEXT | False |  |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.budget`
- Owner: plans_targets
- Purpose: Versioned budgets
- PK: `budget_id`
- Class: versioned_config
- Company scope: True | Moment scope: True
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| budget_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | False |  |  |
| version_no | INT | False |  |  |
| currency_code | CHAR(3) | False |  |  |
| amount | NUMERIC(19,4) | False |  |  |
| status | TEXT | False |  |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.approval_request`
- Owner: approvals
- Purpose: Approval request bound to immutable payload version
- PK: `approval_request_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| approval_request_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | True |  |  |
| action_code | TEXT | False |  |  |
| payload_hash | TEXT | False |  |  |
| payload_json | JSONB | False |  |  |
| status | TEXT | False |  |  |
| submitted_by_user_id | UUID | False |  |  |
| decided_by_user_id | UUID | True |  |  |
| target_command_id | TEXT | True |  |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.draft`
- Owner: drafts
- Purpose: Save/resume drafts — no posting
- PK: `draft_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| draft_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | True |  |  |
| owner_user_id | UUID | False |  |  |
| draft_type | TEXT | False |  |  |
| payload_json | JSONB | False |  |  |
| status | TEXT | False |  |  |
| expires_at | TIMESTAMPTZ | True |  |  |
| version | BIGINT | False | 1 | optimistic concurrency |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.activity_update`
- Owner: activity_evidence
- Purpose: Operational activity updates and issues
- PK: `activity_update_id`
- Class: authoritative
- Company scope: True | Moment scope: True
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| activity_update_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | False |  |  |
| update_kind | TEXT | False |  |  |
| body | TEXT | True |  |  |
| status | TEXT | True |  |  |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.evidence_attachment`
- Owner: activity_evidence
- Purpose: Evidence/media metadata references
- PK: `attachment_id`
- Class: authoritative
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| attachment_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | True |  |  |
| media_object_id | UUID | False |  |  |
| parent_type | TEXT | False |  |  |
| parent_id | UUID | False |  |  |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.story_generation_job`
- Owner: memory_stories
- Purpose: Async story generation job — not financial
- PK: `job_id`
- Class: operational_job
- Company scope: True | Moment scope: True
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| job_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | False |  |  |
| status | TEXT | False |  |  |
| request_json | JSONB | False |  |  |
| cancel_requested | BOOLEAN | False | FALSE |  |
| created_at | TIMESTAMPTZ | False | now() |  |
| updated_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  | server-derived actor |
| updated_by_user_id | UUID | True |  |  |

## `biz.story_snapshot`
- Owner: memory_stories
- Purpose: Immutable saved story snapshot
- PK: `story_snapshot_id`
- Class: immutable_posting
- Company scope: True | Moment scope: True
- Versioning: optimistic_version | Immutable posted: True
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| story_snapshot_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | False |  |  |
| version_no | INT | False |  |  |
| content_json | JSONB | False |  |  |
| job_id | UUID | True |  |  |
| created_at | TIMESTAMPTZ | False | now() |  |
| created_by_user_id | UUID | True |  |  |

## `biz.legacy_source_map`
- Owner: orders_fulfilment
- Purpose: Bridge from preserved legacy business.* rows to rebuild records
- PK: `map_id`
- Class: operational_job
- Company scope: True | Moment scope: False
- Versioning: optimistic_version | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| map_id | UUID | False |  |  |
| company_id | UUID | False |  |  |
| legacy_schema | TEXT | False | 'business' |  |
| legacy_table | TEXT | False |  |  |
| legacy_id | UUID | False |  |  |
| biz_table | TEXT | False |  |  |
| biz_id | UUID | False |  |  |
| mapping_kind | TEXT | False |  |  |
| created_at | TIMESTAMPTZ | False | now() |  |

## `biz.command_idempotency_extension`
- Owner: company_access
- Purpose: Optional biz-scoped fingerprint mirror; authoritative store remains platform.idempotency_record
- PK: `(operation_code, idempotency_key)`
- Class: operational_job
- Company scope: True | Moment scope: False
- Versioning: none | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| operation_code | TEXT | False |  |  |
| idempotency_key | TEXT | False |  |  |
| company_id | UUID | False |  |  |
| moment_id | UUID | True |  |  |
| request_hash | TEXT | False |  |  |
| resource_type | TEXT | True |  |  |
| resource_id | UUID | True |  |  |
| result_json | JSONB | True |  |  |
| created_at | TIMESTAMPTZ | False | now() |  |

## `biz.projection_watermark`
- Owner: analytics
- Purpose: Projection freshness watermarks for biz rebuild read models
- PK: `watermark_id`
- Class: read_projection
- Company scope: False | Moment scope: False
- Versioning: none | Immutable posted: False
- Delete behavior: RESTRICT

| Column | Type | Null | Default | Note |
|---|---|---|---|---|
| watermark_id | UUID | False |  |  |
| company_id | UUID | True |  |  |
| moment_id | UUID | True |  |  |
| projection_name | TEXT | False |  |  |
| last_event_id | UUID | True |  |  |
| last_applied_at | TIMESTAMPTZ | True |  |  |
