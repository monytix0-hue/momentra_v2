# P1.7 Database Traceability Matrix

**Baseline:** `7063dff8671734c70dfd16009b26a46626e46e36` / `business-rebuild-p0-complete`  
**Phase:** P1.7 design-only — unified traceability, QA plan, implementation readiness; `runtimeTestsExecuted=0`.

## Physical schema proposal (revised counts)

| Asset | Count |
|---|---:|
| Tables | 76 |
| Columns | 875 |
| Relationships | 100 |
| Constraints | 256 |
| Indexes | 162 |

Isolated `biz` schema; legacy `business.*` preserved. No V103. Tenant boundary: `company_id`.

| Table | Domain | Status | Purpose |
|---|---|---|---|
| biz.company | — | PROPOSED | Authoritative company tenant (rebuild);  |
| biz.company_membership | — | PROPOSED | User membership in company |
| biz.company_invite | — | PROPOSED | Company invite codes (/c/{code}) — rebui |
| biz.business_moment | — | PROPOSED | Business Moment bound to company + type |
| biz.moment_capability | — | PROPOSED | Enabled operating capabilities per Momen |
| biz.moment_grant | — | PROPOSED | Moment-scoped access grants |
| biz.approval_threshold_rule | — | PROPOSED | Configurable approval thresholds (no har |
| biz.party | — | PROPOSED | Customers, suppliers, principals, dealer |
| biz.party_relationship | — | PROPOSED | Principal/dealer and related links |
| biz.location | — | PROPOSED | Warehouses, stores, plants |
| biz.channel | — | PROPOSED | Sales/distribution channels |
| biz.category | — | PROPOSED | Product/material categories |
| biz.unit_of_measure | — | PROPOSED | UOM definitions |
| biz.unit_conversion | — | PROPOSED | Conversion factors with snapshotability |
| biz.product | — | PROPOSED | Products, materials, SKUs — master only; |
| biz.tax_jurisdiction | — | PROPOSED | Tax jurisdiction configuration |
| biz.tax_registration | — | PROPOSED | Company tax registrations |
| biz.tax_classification | — | PROPOSED | Effective-dated classifications/rates |
| biz.tax_snapshot | — | PROPOSED | Immutable tax snapshot bound to a posted |
| biz.fx_snapshot | — | PROPOSED | Immutable FX snapshot for foreign-curren |
| biz.system_account | — | PROPOSED | Chart of system accounts (not full ERP U |
| biz.company_account | — | PROPOSED | Company-enabled accounts / mappings |
| biz.journal_entry | — | PROPOSED | Balanced double-entry journal header |
| biz.journal_line | — | PROPOSED | Journal debit/credit lines — must balanc |
| biz.commercial_document | — | PROPOSED | Sale/purchase/credit/expense/client invo |
| biz.commercial_document_line | — | PROPOSED | Itemized commercial lines with source li |
| biz.obligation | — | PROPOSED | Receivable/payable obligations with outs |
| biz.settlement | — | PROPOSED | Cash/bank collection or payment header |
| biz.settlement_allocation | — | PROPOSED | Immutable allocation of settlement to ob |
| biz.advance | — | PROPOSED | Customer/supplier advances |
| biz.inventory_movement | — | PROPOSED | Authoritative physical movement ledger |
| biz.inventory_balance | — | PROPOSED | Transactionally maintained on-hand balan |
| biz.stock_reservation | — | PROPOSED | Reservations for deferred handover and t |
| biz.pending_handover | — | PROPOSED | Retail deferred physical issue |
| biz.cost_layer | — | PROPOSED | Acquisition/production cost layers (FIFO |
| biz.cost_consumption | — | PROPOSED | Layer consumption for issues/COGS |
| biz.quotation | — | PROPOSED | Quotation header (commitment only) |
| biz.quotation_version | — | PROPOSED | Immutable issued quotation versions |
| biz.quotation_line | — | PROPOSED | Quotation lines with remaining convertib |
| biz.commercial_order | — | PROPOSED | Customer/supplier orders — not retail cr |

*Showing 40 of 76 — full data in `registries/p17/`.*
