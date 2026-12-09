-- DESIGN ONLY — NOT registered in frds/manifest/MIGRATION_ORDER.txt
-- P1.3A reconciled | baseline 7063dff8671734c70dfd16009b26a46626e46e36 / business-rebuild-p0-complete
-- Proposed schema biz; legacy business.* preserved; V103 forbidden
CREATE SCHEMA IF NOT EXISTS biz;

CREATE TABLE IF NOT EXISTS biz.company (
  company_id UUID NOT NULL,
  display_name TEXT NOT NULL,
  base_currency_code CHAR(3) NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  settings_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  inventory_valuation_method TEXT NOT NULL DEFAULT 'PERPETUAL_FIFO',
  cost_period_closed_on DATE NULL,
  PRIMARY KEY (company_id)
);
-- owner=company_access class=authoritative decisions=[]

CREATE TABLE IF NOT EXISTS biz.company_membership (
  membership_id UUID NOT NULL,
  company_id UUID NOT NULL,
  user_id UUID NOT NULL,
  role_code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (membership_id)
);
-- owner=company_access class=authoritative decisions=[]

CREATE TABLE IF NOT EXISTS biz.company_invite (
  invite_id UUID NOT NULL,
  company_id UUID NOT NULL,
  code TEXT NOT NULL,
  role_code TEXT NOT NULL,
  expires_at TIMESTAMPTZ NULL,
  status TEXT NOT NULL DEFAULT 'OPEN',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (invite_id)
);
-- owner=company_access class=authoritative decisions=[]

CREATE TABLE IF NOT EXISTS biz.business_moment (
  moment_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_type TEXT NOT NULL,
  display_name TEXT NOT NULL,
  lifecycle_status TEXT NOT NULL DEFAULT 'DRAFT',
  activated_at TIMESTAMPTZ NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (moment_id)
);
-- owner=moment_lifecycle class=authoritative decisions=[]

CREATE TABLE IF NOT EXISTS biz.moment_capability (
  moment_capability_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  capability_code TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (moment_capability_id)
);
-- owner=moment_lifecycle class=versioned_config decisions=[]

CREATE TABLE IF NOT EXISTS biz.moment_grant (
  grant_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  user_id UUID NOT NULL,
  permission_set TEXT[] NOT NULL,
  location_ids UUID[] NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (grant_id)
);
-- owner=company_access class=authoritative decisions=[]

CREATE TABLE IF NOT EXISTS biz.approval_threshold_rule (
  rule_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NULL,
  action_code TEXT NOT NULL,
  currency_code CHAR(3) NOT NULL,
  threshold_amount NUMERIC(19,4) NULL,
  requires_approval BOOLEAN NOT NULL DEFAULT FALSE,
  effective_from DATE NOT NULL,
  effective_to DATE NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (rule_id)
);
-- owner=approvals class=versioned_config decisions=['D-12']

CREATE TABLE IF NOT EXISTS biz.party (
  party_id UUID NOT NULL,
  company_id UUID NOT NULL,
  party_kind TEXT NOT NULL,
  display_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  tax_ids_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (party_id)
);
-- owner=parties_relationships class=authoritative decisions=[]

CREATE TABLE IF NOT EXISTS biz.party_relationship (
  relationship_id UUID NOT NULL,
  company_id UUID NOT NULL,
  from_party_id UUID NOT NULL,
  to_party_id UUID NOT NULL,
  relationship_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  is_agency_or_consignment BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (relationship_id)
);
-- owner=parties_relationships class=authoritative decisions=[]

CREATE TABLE IF NOT EXISTS biz.location (
  location_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NULL,
  display_name TEXT NOT NULL,
  location_kind TEXT NOT NULL,
  tax_registration_id UUID NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (location_id)
);
-- owner=locations class=authoritative decisions=[]

CREATE TABLE IF NOT EXISTS biz.channel (
  channel_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NULL,
  display_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (channel_id)
);
-- owner=catalogue_categories class=authoritative decisions=[]

CREATE TABLE IF NOT EXISTS biz.category (
  category_id UUID NOT NULL,
  company_id UUID NOT NULL,
  parent_category_id UUID NULL,
  display_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (category_id)
);
-- owner=catalogue_categories class=authoritative decisions=[]

CREATE TABLE IF NOT EXISTS biz.unit_of_measure (
  uom_id UUID NOT NULL,
  company_id UUID NULL,
  code TEXT NOT NULL,
  display_name TEXT NOT NULL,
  decimal_scale INT NOT NULL DEFAULT 6,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (uom_id)
);
-- owner=units_conversions class=authoritative decisions=[]

CREATE TABLE IF NOT EXISTS biz.unit_conversion (
  conversion_id UUID NOT NULL,
  company_id UUID NOT NULL,
  from_uom_id UUID NOT NULL,
  to_uom_id UUID NOT NULL,
  factor NUMERIC(18,8) NOT NULL,
  effective_from DATE NOT NULL,
  effective_to DATE NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (conversion_id)
);
-- owner=units_conversions class=versioned_config decisions=[]

CREATE TABLE IF NOT EXISTS biz.product (
  product_id UUID NOT NULL,
  company_id UUID NOT NULL,
  sku_code TEXT NULL,
  display_name TEXT NOT NULL,
  product_kind TEXT NOT NULL,
  category_id UUID NULL,
  base_uom_id UUID NOT NULL,
  tax_classification_id UUID NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  attributes_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (product_id)
);
-- owner=catalogue_categories class=authoritative decisions=[]

CREATE TABLE IF NOT EXISTS biz.tax_jurisdiction (
  jurisdiction_id UUID NOT NULL,
  company_id UUID NULL,
  code TEXT NOT NULL,
  display_name TEXT NOT NULL,
  adapter_code TEXT NOT NULL,
  config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (jurisdiction_id)
);
-- owner=taxation class=versioned_config decisions=['D-01', 'D-25']

CREATE TABLE IF NOT EXISTS biz.tax_registration (
  tax_registration_id UUID NOT NULL,
  company_id UUID NOT NULL,
  jurisdiction_id UUID NOT NULL,
  registration_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (tax_registration_id)
);
-- owner=taxation class=authoritative decisions=[]

CREATE TABLE IF NOT EXISTS biz.tax_classification (
  tax_classification_id UUID NOT NULL,
  company_id UUID NOT NULL,
  jurisdiction_id UUID NOT NULL,
  code TEXT NOT NULL,
  display_name TEXT NOT NULL,
  components_json JSONB NOT NULL,
  effective_from DATE NOT NULL,
  effective_to DATE NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (tax_classification_id)
);
-- owner=taxation class=versioned_config decisions=[]

CREATE TABLE IF NOT EXISTS biz.tax_snapshot (
  tax_snapshot_id UUID NOT NULL,
  company_id UUID NOT NULL,
  source_document_type TEXT NOT NULL,
  source_document_id UUID NOT NULL,
  completeness_status TEXT NOT NULL,
  treatment TEXT NOT NULL,
  jurisdiction_id UUID NULL,
  components_json JSONB NOT NULL,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  PRIMARY KEY (tax_snapshot_id)
);
-- owner=taxation class=immutable_posting decisions=['D-01', 'D-25']

CREATE TABLE IF NOT EXISTS biz.fx_snapshot (
  fx_snapshot_id UUID NOT NULL,
  company_id UUID NOT NULL,
  from_currency CHAR(3) NOT NULL,
  to_currency CHAR(3) NOT NULL,
  rate NUMERIC(18,8) NOT NULL,
  rate_direction TEXT NOT NULL,
  effective_at TIMESTAMPTZ NOT NULL,
  source TEXT NOT NULL,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  PRIMARY KEY (fx_snapshot_id)
);
-- owner=finance class=immutable_posting decisions=['D-10']

CREATE TABLE IF NOT EXISTS biz.system_account (
  account_code TEXT NOT NULL,
  display_name TEXT NOT NULL,
  account_class TEXT NOT NULL,
  normal_balance TEXT NOT NULL,
  PRIMARY KEY (account_code)
);
-- owner=finance class=versioned_config decisions=[]

CREATE TABLE IF NOT EXISTS biz.company_account (
  company_account_id UUID NOT NULL,
  company_id UUID NOT NULL,
  account_code TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (company_account_id)
);
-- owner=finance class=versioned_config decisions=[]

CREATE TABLE IF NOT EXISTS biz.journal_entry (
  journal_entry_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NULL,
  business_effective_on DATE NOT NULL,
  base_currency_code CHAR(3) NOT NULL,
  source_command_id TEXT NOT NULL,
  source_document_type TEXT NULL,
  source_document_id UUID NULL,
  fx_snapshot_id UUID NULL,
  status TEXT NOT NULL DEFAULT 'POSTED',
  reversal_of_journal_entry_id UUID NULL,
  memo TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (journal_entry_id)
);
-- owner=finance class=immutable_posting decisions=[]

CREATE TABLE IF NOT EXISTS biz.journal_line (
  journal_line_id UUID NOT NULL,
  journal_entry_id UUID NOT NULL,
  company_id UUID NOT NULL,
  account_code TEXT NOT NULL,
  debit_base NUMERIC(19,4) NOT NULL DEFAULT 0,
  credit_base NUMERIC(19,4) NOT NULL DEFAULT 0,
  txn_currency_code CHAR(3) NULL,
  debit_txn NUMERIC(19,4) NULL,
  credit_txn NUMERIC(19,4) NULL,
  party_id UUID NULL,
  line_memo TEXT NULL,
  PRIMARY KEY (journal_line_id)
);
-- owner=finance class=immutable_posting decisions=[]

CREATE TABLE IF NOT EXISTS biz.commercial_document (
  document_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  document_type TEXT NOT NULL,
  party_id UUID NULL,
  status TEXT NOT NULL,
  business_effective_on DATE NOT NULL,
  txn_currency_code CHAR(3) NOT NULL,
  fx_snapshot_id UUID NULL,
  tax_snapshot_id UUID NULL,
  gross_txn NUMERIC(19,4) NOT NULL,
  net_txn NUMERIC(19,4) NULL,
  tax_txn NUMERIC(19,4) NULL,
  gross_base NUMERIC(19,4) NOT NULL,
  entry_mode TEXT NOT NULL,
  journal_entry_id UUID NULL,
  source_order_id UUID NULL,
  reversal_of_document_id UUID NULL,
  correction_reason TEXT NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (document_id)
);
-- owner=finance class=immutable_posting decisions=['D-01', 'D-10', 'D-25']

CREATE TABLE IF NOT EXISTS biz.commercial_document_line (
  line_id UUID NOT NULL,
  document_id UUID NOT NULL,
  company_id UUID NOT NULL,
  line_no INT NOT NULL,
  product_id UUID NULL,
  description TEXT NULL,
  quantity NUMERIC(18,6) NULL,
  uom_id UUID NULL,
  unit_price_txn NUMERIC(19,4) NULL,
  line_gross_txn NUMERIC(19,4) NOT NULL,
  tax_snapshot_id UUID NULL,
  source_order_line_id UUID NULL,
  source_quotation_line_id UUID NULL,
  PRIMARY KEY (line_id)
);
-- owner=finance class=immutable_posting decisions=[]

CREATE TABLE IF NOT EXISTS biz.obligation (
  obligation_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  obligation_kind TEXT NOT NULL,
  party_id UUID NULL,
  source_document_id UUID NULL,
  currency_code CHAR(3) NOT NULL,
  original_amount NUMERIC(19,4) NOT NULL,
  outstanding_amount NUMERIC(19,4) NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN',
  due_on DATE NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (obligation_id)
);
-- owner=finance class=authoritative decisions=[]

CREATE TABLE IF NOT EXISTS biz.settlement (
  settlement_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  settlement_kind TEXT NOT NULL,
  party_id UUID NULL,
  currency_code CHAR(3) NOT NULL,
  amount NUMERIC(19,4) NOT NULL,
  business_effective_on DATE NOT NULL,
  fx_snapshot_id UUID NULL,
  journal_entry_id UUID NULL,
  tender_json JSONB NULL,
  status TEXT NOT NULL DEFAULT 'POSTED',
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  invoice_fx_snapshot_id UUID NULL,
  settlement_fx_snapshot_id UUID NULL,
  fx_reconciliation_status TEXT NOT NULL DEFAULT 'NOT_APPLICABLE',
  PRIMARY KEY (settlement_id)
);
-- owner=finance class=immutable_posting decisions=[]

CREATE TABLE IF NOT EXISTS biz.settlement_allocation (
  allocation_id UUID NOT NULL,
  company_id UUID NOT NULL,
  settlement_id UUID NOT NULL,
  obligation_id UUID NOT NULL,
  allocated_amount NUMERIC(19,4) NOT NULL,
  currency_code CHAR(3) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  PRIMARY KEY (allocation_id)
);
-- owner=finance class=immutable_posting decisions=[]

CREATE TABLE IF NOT EXISTS biz.advance (
  advance_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  party_id UUID NOT NULL,
  advance_kind TEXT NOT NULL,
  currency_code CHAR(3) NOT NULL,
  original_amount NUMERIC(19,4) NOT NULL,
  unallocated_amount NUMERIC(19,4) NOT NULL,
  status TEXT NOT NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (advance_id)
);
-- owner=finance class=authoritative decisions=[]

CREATE TABLE IF NOT EXISTS biz.inventory_movement (
  movement_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  movement_type TEXT NOT NULL,
  product_id UUID NOT NULL,
  location_id UUID NOT NULL,
  owner_party_id UUID NULL,
  owner_kind TEXT NOT NULL DEFAULT 'COMPANY',
  custodian_kind TEXT NOT NULL DEFAULT 'COMPANY',
  custodian_party_id UUID NULL,
  lot_code TEXT NULL,
  quantity NUMERIC(18,6) NOT NULL,
  uom_id UUID NOT NULL,
  conversion_snapshot_json JSONB NULL,
  source_document_type TEXT NULL,
  source_document_id UUID NULL,
  source_line_id UUID NULL,
  reservation_id UUID NULL,
  correction_of_movement_id UUID NULL,
  business_effective_on DATE NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (movement_id)
);
-- owner=inventory class=immutable_posting decisions=['D-02', 'D-06', 'D-08', 'D-09']

CREATE TABLE IF NOT EXISTS biz.inventory_balance (
  balance_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NULL,
  product_id UUID NOT NULL,
  location_id UUID NOT NULL,
  owner_kind TEXT NOT NULL,
  owner_party_id UUID NULL,
  lot_code TEXT NULL,
  on_hand_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  reserved_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  held_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  in_transit_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  available_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  version BIGINT NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (balance_id)
);
-- owner=inventory class=derived_balance decisions=['D-09']

CREATE TABLE IF NOT EXISTS biz.stock_reservation (
  reservation_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  product_id UUID NOT NULL,
  location_id UUID NOT NULL,
  quantity NUMERIC(18,6) NOT NULL,
  consumed_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  released_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  status TEXT NOT NULL,
  source_document_type TEXT NOT NULL,
  source_document_id UUID NOT NULL,
  expires_at TIMESTAMPTZ NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (reservation_id)
);
-- owner=inventory class=authoritative decisions=['D-03', 'D-04']

CREATE TABLE IF NOT EXISTS biz.pending_handover (
  pending_handover_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  sale_document_id UUID NOT NULL,
  reservation_id UUID NOT NULL,
  status TEXT NOT NULL,
  quantity_pending NUMERIC(18,6) NOT NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (pending_handover_id)
);
-- owner=inventory class=authoritative decisions=['D-03', 'D-04']

CREATE TABLE IF NOT EXISTS biz.cost_layer (
  cost_layer_id UUID NOT NULL,
  company_id UUID NOT NULL,
  product_id UUID NOT NULL,
  location_id UUID NOT NULL,
  owner_kind TEXT NOT NULL DEFAULT 'COMPANY',
  original_qty NUMERIC(18,6) NOT NULL,
  remaining_qty NUMERIC(18,6) NOT NULL,
  unit_cost_base NUMERIC(19,4) NULL,
  cost_status TEXT NOT NULL DEFAULT 'KNOWN',
  source_movement_id UUID NOT NULL,
  received_at TIMESTAMPTZ NOT NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  consumed_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  fifo_seq BIGINT NULL,
  source_transfer_id UUID NULL,
  return_of_cost_layer_id UUID NULL,
  PRIMARY KEY (cost_layer_id)
);
-- owner=inventory class=authoritative decisions=['ENG-P13-01']

CREATE TABLE IF NOT EXISTS biz.cost_consumption (
  cost_consumption_id UUID NOT NULL,
  company_id UUID NOT NULL,
  cost_layer_id UUID NOT NULL,
  movement_id UUID NOT NULL,
  quantity NUMERIC(18,6) NOT NULL,
  cost_base NUMERIC(19,4) NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (cost_consumption_id)
);
-- owner=inventory class=immutable_posting decisions=[]

CREATE TABLE IF NOT EXISTS biz.quotation (
  quotation_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  party_id UUID NOT NULL,
  status TEXT NOT NULL,
  current_version_no INT NOT NULL DEFAULT 1,
  txn_currency_code CHAR(3) NOT NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (quotation_id)
);
-- owner=orders_fulfilment class=authoritative decisions=['D-15', 'D-17']

CREATE TABLE IF NOT EXISTS biz.quotation_version (
  quotation_version_id UUID NOT NULL,
  quotation_id UUID NOT NULL,
  company_id UUID NOT NULL,
  version_no INT NOT NULL,
  payload_hash TEXT NOT NULL,
  issued_at TIMESTAMPTZ NULL,
  totals_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (quotation_version_id)
);
-- owner=orders_fulfilment class=immutable_posting decisions=[]

CREATE TABLE IF NOT EXISTS biz.quotation_line (
  quotation_line_id UUID NOT NULL,
  quotation_version_id UUID NOT NULL,
  company_id UUID NOT NULL,
  line_no INT NOT NULL,
  product_id UUID NULL,
  quantity NUMERIC(18,6) NOT NULL,
  converted_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  uom_id UUID NOT NULL,
  unit_price_txn NUMERIC(19,4) NULL,
  PRIMARY KEY (quotation_line_id)
);
-- owner=orders_fulfilment class=authoritative decisions=[]

CREATE TABLE IF NOT EXISTS biz.commercial_order (
  order_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  order_side TEXT NOT NULL,
  party_id UUID NOT NULL,
  status TEXT NOT NULL,
  txn_currency_code CHAR(3) NOT NULL,
  source_quotation_id UUID NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (order_id)
);
-- owner=orders_fulfilment class=authoritative decisions=['D-15', 'D-17']

CREATE TABLE IF NOT EXISTS biz.order_line (
  order_line_id UUID NOT NULL,
  order_id UUID NOT NULL,
  company_id UUID NOT NULL,
  line_no INT NOT NULL,
  product_id UUID NOT NULL,
  uom_id UUID NOT NULL,
  ordered_qty NUMERIC(18,6) NOT NULL,
  invoiced_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  received_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  dispatched_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  delivered_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  returned_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  cancelled_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  version BIGINT NOT NULL DEFAULT 1,
  PRIMARY KEY (order_line_id)
);
-- owner=orders_fulfilment class=authoritative decisions=['D-15']

CREATE TABLE IF NOT EXISTS biz.catalogue_share_grant (
  grant_id UUID NOT NULL,
  company_id UUID NOT NULL,
  source_moment_id UUID NOT NULL,
  dest_moment_id UUID NOT NULL,
  product_id UUID NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (grant_id)
);
-- owner=connected_moments_transfers class=authoritative decisions=['D-08']

CREATE TABLE IF NOT EXISTS biz.stock_request (
  stock_request_id UUID NOT NULL,
  company_id UUID NOT NULL,
  source_moment_id UUID NOT NULL,
  dest_moment_id UUID NOT NULL,
  status TEXT NOT NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (stock_request_id)
);
-- owner=connected_moments_transfers class=authoritative decisions=['D-08']

CREATE TABLE IF NOT EXISTS biz.transfer (
  transfer_id UUID NOT NULL,
  company_id UUID NOT NULL,
  source_moment_id UUID NOT NULL,
  dest_moment_id UUID NOT NULL,
  source_location_id UUID NOT NULL,
  dest_location_id UUID NOT NULL,
  status TEXT NOT NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  source_tax_registration_id UUID NULL,
  dest_tax_registration_id UUID NULL,
  tax_treatment_status TEXT NOT NULL DEFAULT 'PENDING_VALIDATION',
  PRIMARY KEY (transfer_id)
);
-- owner=connected_moments_transfers class=authoritative decisions=['D-08', 'D-09']

CREATE TABLE IF NOT EXISTS biz.transfer_line (
  transfer_line_id UUID NOT NULL,
  transfer_id UUID NOT NULL,
  company_id UUID NOT NULL,
  product_id UUID NOT NULL,
  uom_id UUID NOT NULL,
  requested_qty NUMERIC(18,6) NOT NULL,
  dispatched_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  received_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  version BIGINT NOT NULL DEFAULT 1,
  PRIMARY KEY (transfer_line_id)
);
-- owner=connected_moments_transfers class=authoritative decisions=[]

CREATE TABLE IF NOT EXISTS biz.bom_recipe (
  bom_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  output_product_id UUID NOT NULL,
  version_no INT NOT NULL,
  status TEXT NOT NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (bom_id)
);
-- owner=manufacturing_production class=authoritative decisions=['D-05']

CREATE TABLE IF NOT EXISTS biz.bom_line (
  bom_line_id UUID NOT NULL,
  bom_id UUID NOT NULL,
  company_id UUID NOT NULL,
  line_role TEXT NOT NULL,
  product_id UUID NOT NULL,
  expected_qty NUMERIC(18,6) NOT NULL,
  uom_id UUID NOT NULL,
  PRIMARY KEY (bom_line_id)
);
-- owner=manufacturing_production class=authoritative decisions=[]

CREATE TABLE IF NOT EXISTS biz.production_plan (
  plan_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  status TEXT NOT NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (plan_id)
);
-- owner=manufacturing_production class=authoritative decisions=['D-05', 'D-24']

CREATE TABLE IF NOT EXISTS biz.production_run (
  run_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  plan_id UUID NULL,
  bom_id UUID NULL,
  status TEXT NOT NULL,
  target_qty NUMERIC(18,6) NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (run_id)
);
-- owner=manufacturing_production class=authoritative decisions=['D-05', 'D-09', 'D-24']

CREATE TABLE IF NOT EXISTS biz.production_consumption (
  consumption_id UUID NOT NULL,
  run_id UUID NOT NULL,
  company_id UUID NOT NULL,
  product_id UUID NOT NULL,
  quantity NUMERIC(18,6) NOT NULL,
  uom_id UUID NOT NULL,
  movement_id UUID NOT NULL,
  source_balance_id UUID NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (consumption_id)
);
-- owner=manufacturing_production class=immutable_posting decisions=[]

CREATE TABLE IF NOT EXISTS biz.production_output (
  output_id UUID NOT NULL,
  run_id UUID NOT NULL,
  company_id UUID NOT NULL,
  product_id UUID NOT NULL,
  quantity NUMERIC(18,6) NOT NULL,
  uom_id UUID NOT NULL,
  disposition TEXT NOT NULL,
  movement_id UUID NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (output_id)
);
-- owner=manufacturing_production class=authoritative decisions=['D-05']

CREATE TABLE IF NOT EXISTS biz.production_cost_allocation (
  allocation_id UUID NOT NULL,
  company_id UUID NOT NULL,
  run_id UUID NOT NULL,
  source_expense_document_id UUID NULL,
  allocated_amount_base NUMERIC(19,4) NOT NULL,
  allocation_basis TEXT NOT NULL,
  status TEXT NOT NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  template_id UUID NULL,
  override_id UUID NULL,
  PRIMARY KEY (allocation_id)
);
-- owner=manufacturing_production class=authoritative decisions=['D-24', 'ENG-P13-02']

CREATE TABLE IF NOT EXISTS biz.job_work_order (
  job_work_order_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  direction TEXT NOT NULL,
  party_id UUID NOT NULL,
  status TEXT NOT NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (job_work_order_id)
);
-- owner=manufacturing_production class=authoritative decisions=['D-06']

CREATE TABLE IF NOT EXISTS biz.job_work_line (
  job_work_line_id UUID NOT NULL,
  job_work_order_id UUID NOT NULL,
  company_id UUID NOT NULL,
  product_id UUID NOT NULL,
  ownership_kind TEXT NOT NULL,
  ordered_qty NUMERIC(18,6) NOT NULL,
  completed_billable_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  invoiced_qty NUMERIC(18,6) NOT NULL DEFAULT 0,
  version BIGINT NOT NULL DEFAULT 1,
  PRIMARY KEY (job_work_line_id)
);
-- owner=manufacturing_production class=authoritative decisions=['D-06']

CREATE TABLE IF NOT EXISTS biz.campaign (
  campaign_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  campaign_kind TEXT NOT NULL,
  status TEXT NOT NULL,
  objectives_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (campaign_id)
);
-- owner=marketing_campaigns class=authoritative decisions=[]

CREATE TABLE IF NOT EXISTS biz.campaign_activity (
  activity_id UUID NOT NULL,
  campaign_id UUID NOT NULL,
  company_id UUID NOT NULL,
  assignee_user_id UUID NULL,
  status TEXT NOT NULL,
  progress_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (activity_id)
);
-- owner=marketing_campaigns class=authoritative decisions=[]

CREATE TABLE IF NOT EXISTS biz.creative_asset (
  creative_asset_id UUID NOT NULL,
  campaign_id UUID NOT NULL,
  company_id UUID NOT NULL,
  media_object_id UUID NULL,
  status TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (creative_asset_id)
);
-- owner=marketing_campaigns class=authoritative decisions=[]

CREATE TABLE IF NOT EXISTS biz.creative_version (
  creative_version_id UUID NOT NULL,
  creative_asset_id UUID NOT NULL,
  company_id UUID NOT NULL,
  version_no INT NOT NULL,
  approval_status TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (creative_version_id)
);
-- owner=marketing_campaigns class=authoritative decisions=[]

CREATE TABLE IF NOT EXISTS biz.media_booking (
  media_booking_id UUID NOT NULL,
  campaign_id UUID NOT NULL,
  company_id UUID NOT NULL,
  vendor_party_id UUID NULL,
  status TEXT NOT NULL,
  details_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (media_booking_id)
);
-- owner=marketing_campaigns class=authoritative decisions=[]

CREATE TABLE IF NOT EXISTS biz.client_funding_receipt (
  funding_receipt_id UUID NOT NULL,
  campaign_id UUID NOT NULL,
  company_id UUID NOT NULL,
  amount NUMERIC(19,4) NULL,
  currency_code CHAR(3) NULL,
  linked_settlement_id UUID NULL,
  status TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (funding_receipt_id)
);
-- owner=marketing_campaigns class=authoritative decisions=['ENG-P12-03']

CREATE TABLE IF NOT EXISTS biz.campaign_result_observation (
  observation_id UUID NOT NULL,
  campaign_id UUID NOT NULL,
  company_id UUID NOT NULL,
  metric_definition_id UUID NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  observation_mode TEXT NOT NULL,
  value_numeric NUMERIC(24,6) NOT NULL,
  attribution_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  correction_of_observation_id UUID NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (observation_id)
);
-- owner=marketing_campaigns class=authoritative decisions=[]

CREATE TABLE IF NOT EXISTS biz.metric_definition (
  metric_definition_id UUID NOT NULL,
  company_id UUID NOT NULL,
  code TEXT NOT NULL,
  unit TEXT NOT NULL,
  display_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (metric_definition_id)
);
-- owner=marketing_campaigns class=versioned_config decisions=[]

CREATE TABLE IF NOT EXISTS biz.plan_target (
  plan_target_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  version_no INT NOT NULL,
  payload_json JSONB NOT NULL,
  status TEXT NOT NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (plan_target_id)
);
-- owner=plans_targets class=versioned_config decisions=[]

CREATE TABLE IF NOT EXISTS biz.budget (
  budget_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  version_no INT NOT NULL,
  currency_code CHAR(3) NOT NULL,
  amount NUMERIC(19,4) NOT NULL,
  status TEXT NOT NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (budget_id)
);
-- owner=plans_targets class=versioned_config decisions=[]

CREATE TABLE IF NOT EXISTS biz.approval_request (
  approval_request_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NULL,
  action_code TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  payload_json JSONB NOT NULL,
  status TEXT NOT NULL,
  submitted_by_user_id UUID NOT NULL,
  decided_by_user_id UUID NULL,
  target_command_id TEXT NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (approval_request_id)
);
-- owner=approvals class=authoritative decisions=['D-12']

CREATE TABLE IF NOT EXISTS biz.draft (
  draft_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NULL,
  owner_user_id UUID NOT NULL,
  draft_type TEXT NOT NULL,
  payload_json JSONB NOT NULL,
  status TEXT NOT NULL,
  expires_at TIMESTAMPTZ NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (draft_id)
);
-- owner=drafts class=authoritative decisions=[]

CREATE TABLE IF NOT EXISTS biz.activity_update (
  activity_update_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  update_kind TEXT NOT NULL,
  body TEXT NULL,
  status TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (activity_update_id)
);
-- owner=activity_evidence class=authoritative decisions=[]

CREATE TABLE IF NOT EXISTS biz.evidence_attachment (
  attachment_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NULL,
  media_object_id UUID NOT NULL,
  parent_type TEXT NOT NULL,
  parent_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (attachment_id)
);
-- owner=activity_evidence class=authoritative decisions=[]

CREATE TABLE IF NOT EXISTS biz.story_generation_job (
  job_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  status TEXT NOT NULL,
  request_json JSONB NOT NULL,
  cancel_requested BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (job_id)
);
-- owner=memory_stories class=operational_job decisions=[]

CREATE TABLE IF NOT EXISTS biz.story_snapshot (
  story_snapshot_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  version_no INT NOT NULL,
  content_json JSONB NOT NULL,
  job_id UUID NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  PRIMARY KEY (story_snapshot_id)
);
-- owner=memory_stories class=immutable_posting decisions=[]

CREATE TABLE IF NOT EXISTS biz.legacy_source_map (
  map_id UUID NOT NULL,
  company_id UUID NOT NULL,
  legacy_schema TEXT NOT NULL DEFAULT 'business',
  legacy_table TEXT NOT NULL,
  legacy_id UUID NOT NULL,
  biz_table TEXT NOT NULL,
  biz_id UUID NOT NULL,
  mapping_kind TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (map_id)
);
-- owner=orders_fulfilment class=operational_job decisions=['ENG-P13-06', 'D-17']

CREATE TABLE IF NOT EXISTS biz.command_idempotency_extension (
  operation_code TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NULL,
  request_hash TEXT NOT NULL,
  resource_type TEXT NULL,
  resource_id UUID NULL,
  result_json JSONB NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (operation_code, idempotency_key)
);
-- owner=company_access class=operational_job decisions=[]

CREATE TABLE IF NOT EXISTS biz.projection_watermark (
  watermark_id UUID NOT NULL,
  company_id UUID NULL,
  moment_id UUID NULL,
  projection_name TEXT NOT NULL,
  last_event_id UUID NULL,
  last_applied_at TIMESTAMPTZ NULL,
  PRIMARY KEY (watermark_id)
);
-- owner=analytics class=read_projection decisions=[]

CREATE TABLE IF NOT EXISTS biz.cost_allocation_template (
  template_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  bom_id UUID NOT NULL,
  version_no INT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  effective_from DATE NOT NULL,
  effective_to DATE NULL,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID NULL,
  updated_by_user_id UUID NULL,
  PRIMARY KEY (template_id)
);
-- owner=manufacturing_production class=versioned_config decisions=['ENG-P13-02']

CREATE TABLE IF NOT EXISTS biz.cost_allocation_template_line (
  template_line_id UUID NOT NULL,
  template_id UUID NOT NULL,
  company_id UUID NOT NULL,
  output_product_id UUID NOT NULL,
  output_role TEXT NOT NULL,
  weight NUMERIC(18,8) NOT NULL,
  line_no INT NOT NULL,
  PRIMARY KEY (template_line_id)
);
-- owner=manufacturing_production class=versioned_config decisions=['ENG-P13-02']

CREATE TABLE IF NOT EXISTS biz.production_allocation_override (
  override_id UUID NOT NULL,
  company_id UUID NOT NULL,
  moment_id UUID NOT NULL,
  run_id UUID NOT NULL,
  template_id UUID NULL,
  weights_json JSONB NOT NULL,
  authorized_by_user_id UUID NOT NULL,
  reason TEXT NOT NULL,
  effective_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (override_id)
);
-- owner=manufacturing_production class=authoritative decisions=['ENG-P13-02']

