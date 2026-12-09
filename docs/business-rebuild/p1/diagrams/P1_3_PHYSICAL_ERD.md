# P1.3 Physical ERD (proposed `biz`)

```mermaid
erDiagram
  biz_company ||--o{ biz_company_membership : has
  biz_company ||--o{ biz_business_moment : owns
  biz_business_moment ||--o{ biz_moment_capability : enables
  biz_company ||--o{ biz_product : masters
  biz_company ||--o{ biz_party : parties
  biz_company ||--o{ biz_location : locations
  biz_business_moment ||--o{ biz_commercial_document : documents
  biz_commercial_document ||--o{ biz_commercial_document_line : lines
  biz_commercial_document ||--o| biz_tax_snapshot : tax
  biz_commercial_document ||--o| biz_fx_snapshot : fx
  biz_commercial_document ||--o| biz_journal_entry : journal
  biz_journal_entry ||--|{ biz_journal_line : lines
  biz_commercial_document ||--o| biz_obligation : obligation
  biz_settlement ||--o{ biz_settlement_allocation : allocates
  biz_obligation ||--o{ biz_settlement_allocation : applied
  biz_business_moment ||--o{ biz_inventory_movement : movements
  biz_product ||--o{ biz_inventory_balance : balance
  biz_location ||--o{ biz_inventory_balance : at
  biz_stock_reservation ||--o| biz_pending_handover : handover
  biz_cost_layer ||--o{ biz_cost_consumption : consume
  biz_quotation ||--o{ biz_quotation_version : versions
  biz_commercial_order ||--o{ biz_order_line : lines
  biz_transfer ||--o{ biz_transfer_line : lines
  biz_production_run ||--o{ biz_production_consumption : inputs
  biz_production_run ||--o{ biz_production_output : outputs
  biz_job_work_order ||--o{ biz_job_work_line : lines
  biz_campaign ||--o{ biz_campaign_result_observation : results
  biz_approval_request }o--|| biz_draft : optional
```

Legacy `business.*` is preserved outside this diagram. Draft DDL: `draft-ddl/biz_rebuild_design_only.sql` (not in frds discovery).
