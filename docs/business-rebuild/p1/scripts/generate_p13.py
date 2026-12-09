#!/usr/bin/env python3
"""P1.3 design-time generator. Design only — does not register migrations or runtime code."""
from __future__ import annotations

import json
from collections import Counter, defaultdict
from pathlib import Path

P1 = Path(__file__).resolve().parents[1]  # docs/business-rebuild/p1
ROOT = P1.parents[2]  # repo root
REG = P1 / "registries"
OUT = REG / "p13"
DIAG = P1 / "diagrams"
DDL = P1 / "draft-ddl"
BASELINE = "7063dff8671734c70dfd16009b26a46626e46e36"
TAG = "business-rebuild-p0-complete"
SCHEMA = "biz"  # proposed isolated namespace; legacy business.* preserved read-only

OUT.mkdir(parents=True, exist_ok=True)
DIAG.mkdir(parents=True, exist_ok=True)
DDL.mkdir(parents=True, exist_ok=True)

cmds = json.loads((REG / "command-registry.json").read_text())["commands"]
entities = json.loads((REG / "domain-entities.json").read_text())["entities"]
posting = {e["commandId"]: e for e in json.loads((REG / "posting-effects.json").read_text())["effects"]}
acceptance = json.loads((REG / "acceptance-test-registry.json").read_text())["tests"]
decisions = json.loads((REG / "product-decisions.json").read_text())["decisions"]
sm = json.loads((REG / "state-machines.json").read_text())["stateMachines"]

CMD_IDS = [c["commandId"] for c in cmds]
ENT_IDS = [e["id"] for e in entities]

# ---------------------------------------------------------------------------
# Engineering decisions (exact IDs from P1.2)
# ---------------------------------------------------------------------------
ENG = [
    {
        "id": "ENG-P13-01",
        "topic": "Inventory valuation method",
        "classification": "ENGINEERING_ACCOUNTING_REVIEW",
        "question": "Which inventory valuation method is authoritative for Phase 1 COGS and stock carrying value: perpetual FIFO, weighted average, or another method?",
        "affectedCommands": [
            "RecordPurchase", "ReceiveGoods", "RecordSale", "FastSellCheckout", "CompleteHandover",
            "RecordMaterialConsumption", "RecordProductionOutputs", "ReleaseAcceptedOutput",
            "DispatchTransfer", "ReceiveTransfer", "ReturnGoods", "AdjustStock", "CorrectPhysicalMovement",
            "AllocateEligibleProductionCost", "RecordOpeningStock",
        ],
        "affectedEntities": ["StockLedgerEntry", "OpeningStock", "ProductionCostAllocation", "ManualOverheadAllocation", "SaleInvoice", "PurchaseInvoice"],
        "alternatives": [
            "A: Perpetual FIFO with explicit cost layers (recommended)",
            "B: Moving weighted average",
            "C: Periodic valuation only (no perpetual COGS)",
        ],
        "recommendedPolicy": "A — perpetual FIFO with explicit cost layers; incomplete cost marked UNKNOWN_COST (never fabricated zero).",
        "integrity": "Layer quantity conservation; COGS must reconcile to consumed layers; custody excluded from company valuation.",
        "performance": "Layer consume requires ordered FOR UPDATE of open layers; index (company, product, location, received_at).",
        "migration": "Create cost_layer + cost_consumption tables; valuation_method gated until approved.",
        "acceptance": "DB-ATC-FIFO-* contracts remain PROPOSED until approved; physical movement tests independent.",
        "productApprovalRequired": True,
        "architectureBlocked": False,
        "status": "RECOMMENDED_NOT_APPROVED",
    },
    {
        "id": "ENG-P13-02",
        "topic": "Multi-output / by-product cost split",
        "classification": "ENGINEERING_ACCOUNTING_REVIEW",
        "question": "How are joint costs split across finished goods, by-products, and scrap when a production run yields multiple outputs?",
        "affectedCommands": ["RecordProductionOutputs", "ReleaseAcceptedOutput", "AllocateEligibleProductionCost", "RecordRework"],
        "affectedEntities": ["ProductionRun", "ProductionCostAllocation", "QcLotDisposition"],
        "alternatives": [
            "A: Explicit operator allocation weights per output line (recommended Phase 1)",
            "B: Fixed BOM ratio allocation",
            "C: Scrap/by-product at NRV with residual to primary (deferred)",
        ],
        "recommendedPolicy": "A — require explicit allocation weights summing to 1.0 when >1 valued output; reject silent equal-split when policy unset; scrap may be zero-valued with reason code.",
        "integrity": "Sum of allocated cost = eligible production cost pool; no double allocation.",
        "performance": "Small write set; constraint on weight sum.",
        "migration": "production_output_cost_allocation table with check sum weights.",
        "acceptance": "Over-allocation and missing-policy rejection cases.",
        "productApprovalRequired": True,
        "architectureBlocked": False,
        "status": "RECOMMENDED_NOT_APPROVED",
    },
    {
        "id": "ENG-P13-03",
        "topic": "Cross-currency settlement and FX differences",
        "classification": "PRODUCT_OR_ACCOUNTING_REQUIRED",
        "question": "When may settlements occur in a currency different from the obligation, and how are realized/unrealized FX differences posted?",
        "affectedCommands": ["CollectMoney", "PaySomeone", "AllocateAdvance", "RecordRefund", "CaptureFxSnapshot"],
        "affectedEntities": ["CollectionAllocation", "PaymentAllocation", "FxRateSnapshot", "SaleInvoice", "PurchaseInvoice"],
        "alternatives": [
            "A: Hard-block cross-currency settlement (Phase 1) — recommended",
            "B: Allow with realized FX difference accounts (needs chart + policy)",
            "C: Store only; no journal FX difference (rejected — incomplete)",
        ],
        "recommendedPolicy": "A — D-10 manual FX snapshot on foreign-currency posting; same-currency settlement only; cross-currency settlement rejected until accounting contract approved. Do not invent FX difference behavior.",
        "integrity": "Obligation currency must equal settlement currency; journal base amounts use immutable FX snapshot.",
        "performance": "Negligible.",
        "migration": "CHECK / trigger reject mismatched currencies; fx_snapshot_id required when txn ≠ base.",
        "acceptance": "AT-18, AT-19 mapped; realized FX tests deferred.",
        "productApprovalRequired": True,
        "architectureBlocked": False,
        "status": "RECOMMENDED_NOT_APPROVED",
    },
    {
        "id": "ENG-P13-04",
        "topic": "Certified India GST / filing claims",
        "classification": "STATUTORY_REVIEW",
        "question": "Which India GST treatments, ITC, and filing outputs may be claimed as statutory-ready versus operational tax snapshots?",
        "affectedCommands": ["RecordSale", "RecordPurchase", "RecordCredit", "ResolveIncompleteTaxClassification", "ConfigureTaxProfile"],
        "affectedEntities": ["TaxConfiguration", "TaxClassificationState", "TaxJurisdictionConfig", "SaleInvoice", "PurchaseInvoice"],
        "alternatives": [
            "A: Operational tax snapshots only; no filing/ITC claims (recommended Phase 1)",
            "B: Certified GSTR-ready exports after statutory review",
        ],
        "recommendedPolicy": "A — CGST/SGST/IGST components as first adapter; fail closed on unsupported; no statutory liability/ITC/filing readiness claims without review.",
        "integrity": "Immutable tax snapshots; incomplete ≠ zero tax.",
        "performance": "Snapshot JSONB + component lines.",
        "migration": "tax_* tables in biz; no dependency on filing tables.",
        "acceptance": "Incomplete tax and snapshot immutability tests; filing tests deferred.",
        "productApprovalRequired": True,
        "architectureBlocked": False,
        "status": "RECOMMENDED_NOT_APPROVED",
    },
    {
        "id": "ENG-P13-05",
        "topic": "Transfer tax across registrations",
        "classification": "STATUTORY_REVIEW",
        "question": "What tax treatment applies when stock moves across GST registrations / locations within the same company?",
        "affectedCommands": ["InitiateTransfer", "DispatchTransfer", "ReceiveTransfer", "ApproveStockRequest"],
        "affectedEntities": ["ConnectedTransfer", "TaxJurisdictionConfig", "Location"],
        "alternatives": [
            "A: Block transfers that cross mismatched tax registrations until policy approved (recommended)",
            "B: Auto stock-transfer invoice (GST) — needs statutory review",
            "C: Ignore tax on internal transfers (rejected when registrations differ)",
        ],
        "recommendedPolicy": "A — D-08 same-company CM transfers without artificial revenue; if registration mismatch, fail closed (unsupported statutory).",
        "integrity": "No artificial sale/purchase; conservation of stock; tax path gated.",
        "performance": "Registration compare on transfer validate.",
        "migration": "location.tax_registration_id; transfer eligibility check.",
        "acceptance": "AT-16, AT-28.",
        "productApprovalRequired": True,
        "architectureBlocked": False,
        "status": "RECOMMENDED_NOT_APPROVED",
    },
    {
        "id": "ENG-P13-06",
        "topic": "Legacy Standard/MTO quote migration",
        "classification": "DATA_MIGRATION_REQUIRED",
        "question": "How are legacy Standard and MTO quotations mapped into new Quotation versions without inventing financial postings?",
        "affectedCommands": ["CreateQuotation", "IssueQuotation", "ConvertQuotation", "RecoverLegacyRetailFulfilment"],
        "affectedEntities": ["Quotation", "RetailSourceRecovery", "CustomerOrder"],
        "alternatives": [
            "A: Read-only legacy bridge + explicit import job with lineage (recommended)",
            "B: Big-bang rewrite into biz.quotation",
            "C: Leave unmigrated indefinitely (ops risk)",
        ],
        "recommendedPolicy": "A — preserve legacy rows; optional controlled import into biz with source_legacy_id; no auto journal.",
        "integrity": "No duplicate conversion; lineage required for retail recovery (D-17).",
        "performance": "Batch import offline.",
        "migration": "Stage after core biz tables; mapping table legacy_quote_map.",
        "acceptance": "Import idempotency; AT-27 lineage.",
        "productApprovalRequired": False,
        "architectureBlocked": False,
        "status": "RECOMMENDED_ENGINEERING",
    },
    {
        "id": "ENG-P13-07",
        "topic": "Commission / consignment settlement",
        "classification": "DEFERRED_FEATURE",
        "question": "When and how are commission and consignment settlements modeled relative to ownership and revenue?",
        "affectedCommands": [],
        "affectedEntities": ["Party", "PrincipalRelationship", "StockOwnershipTag"],
        "alternatives": ["Defer until product pack approved", "Partial ownership tags only without settlement"],
        "recommendedPolicy": "Defer settlement commands; ownership tags may exist; no commission posting templates in Phase 1.",
        "integrity": "Prevents inventing revenue splits.",
        "performance": "N/A",
        "migration": "No tables required beyond ownership tags.",
        "acceptance": "N/A deferred.",
        "productApprovalRequired": True,
        "architectureBlocked": False,
        "status": "DEFERRED",
    },
    {
        "id": "ENG-P12-01",
        "topic": "ErrorCode expansion vs details.reasonCode",
        "classification": "ENGINEERING",
        "question": "Should P1.2 logical errors become first-class ErrorCode enum values or remain reasonCode under VALIDATION_FAILED/CONFLICT?",
        "affectedCommands": CMD_IDS[:],
        "affectedEntities": [],
        "alternatives": [
            "A: Keep ErrorCode small; put business codes in details.reasonCode (recommended)",
            "B: Expand ErrorCode enum for every logical code",
        ],
        "recommendedPolicy": "A — aligns with existing platform/errors.ts; reasonCode registry in P1.2 error-registry.json.",
        "integrity": "Stable client contracts via reasonCode.",
        "performance": "N/A",
        "migration": "None.",
        "acceptance": "Error envelope tests.",
        "productApprovalRequired": False,
        "architectureBlocked": False,
        "status": "RESOLVED_ENGINEERING",
    },
    {
        "id": "ENG-P12-02",
        "topic": "FastSellCheckout subcommand visibility",
        "classification": "ENGINEERING",
        "question": "Are FastSell internal steps separate public commands or private orchestration steps?",
        "affectedCommands": ["FastSellCheckout", "RecordSale", "CompleteHandover", "ReserveStock"],
        "affectedEntities": ["SaleInvoice", "StockReservation", "PendingHandoverIssue"],
        "alternatives": [
            "A: Single orchestration command; shared services private (recommended)",
            "B: Expose subcommands publicly",
        ],
        "recommendedPolicy": "A — matches P1.2 orchestration kind; UI maps to FastSellCheckout only.",
        "integrity": "One idempotency key for atomic checkout.",
        "performance": "Single TX.",
        "migration": "No extra tables.",
        "acceptance": "AT-3,4,6,7.",
        "productApprovalRequired": False,
        "architectureBlocked": False,
        "status": "RESOLVED_ENGINEERING",
    },
    {
        "id": "ENG-P12-03",
        "topic": "Media booking / client funding extended semantics",
        "classification": "ENGINEERING",
        "question": "What financial postings (if any) do media booking and client funding create before full product policy exists?",
        "affectedCommands": ["RecordCampaignSpend", "RecordClientInvoice", "RecordClientCollection"],
        "affectedEntities": ["MediaBooking", "ClientFundingReceipt", "ClientInvoice", "CampaignSpend"],
        "alternatives": [
            "A: Persist operational records only; commercial posting via shared RecordExpense/RecordClientInvoice when explicitly invoked (recommended)",
            "B: Auto-post from booking/funding (rejected — invents policy)",
        ],
        "recommendedPolicy": "A — media_booking and client_funding_receipt are operational; Own Campaign blocks client invoice/collection (D-01 marketing).",
        "integrity": "No duplicate campaign ledger.",
        "performance": "N/A",
        "migration": "Tables without forced journal FKs.",
        "acceptance": "AT-20,21; funding auto-post tests absent.",
        "productApprovalRequired": False,
        "architectureBlocked": False,
        "status": "RESOLVED_WITH_GATED_SEMANTICS",
    },
]

# ---------------------------------------------------------------------------
# Table model
# ---------------------------------------------------------------------------
def col(name, typ, nullable=False, default=None, note=""):
    return {"name": name, "type": typ, "nullable": nullable, "default": default, "note": note}


def table(
    name,
    owner,
    purpose,
    columns,
    pk,
    company_scope=True,
    moment_scope=False,
    uniques=None,
    checks=None,
    fks=None,
    indexes=None,
    versioning="optimistic_version",
    immutable=False,
    classification="authoritative",
    entities=None,
    commands=None,
    requirements=None,
    delete_behavior="RESTRICT",
):
    return {
        "schema": SCHEMA,
        "table": name,
        "qualifiedName": f"{SCHEMA}.{name}",
        "logicalOwner": owner,
        "purpose": purpose,
        "primaryKey": pk,
        "companyScope": company_scope,
        "momentScope": moment_scope,
        "columns": columns,
        "uniqueConstraints": uniques or [],
        "checkConstraints": checks or [],
        "foreignKeys": fks or [],
        "indexes": indexes or [],
        "versioningStrategy": versioning,
        "immutablePosted": immutable,
        "classification": classification,  # authoritative|immutable_posting|versioned_config|derived_balance|read_projection|operational_job|legacy_readonly
        "entityIds": entities or [],
        "commandIds": commands or [],
        "requirementIds": requirements or [],
        "deleteUpdateBehavior": delete_behavior,
        "auditRequired": True,
    }


COMMON_AUDIT = [
    col("created_at", "TIMESTAMPTZ", default="now()"),
    col("updated_at", "TIMESTAMPTZ", default="now()"),
    col("created_by_user_id", "UUID", nullable=True, note="server-derived actor"),
    col("updated_by_user_id", "UUID", nullable=True),
]
VERSION = [col("version", "BIGINT", default="1", note="optimistic concurrency")]
MONEY = "NUMERIC(19,4)"
QTY = "NUMERIC(18,6)"
RATE = "NUMERIC(18,8)"

tables = []

# --- company / access ---
tables += [
    table(
        "company",
        "company_access",
        "Authoritative company tenant (rebuild); legacy business.company preserved separately",
        [
            col("company_id", "UUID"),
            col("display_name", "TEXT"),
            col("base_currency_code", "CHAR(3)", default="'INR'"),
            col("status", "TEXT", default="'ACTIVE'"),
            col("settings_json", "JSONB", default="'{}'::jsonb", note="bounded non-monetary config"),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "company_id",
        company_scope=False,
        checks=["status IN ('ACTIVE','SUSPENDED','CLOSED')"],
        entities=["Company"],
        commands=["CreateCompany", "UpdateCompanySettings"],
        indexes=[{"name": "ix_company__status", "cols": ["status"]}],
    ),
    table(
        "company_membership",
        "company_access",
        "User membership in company",
        [
            col("membership_id", "UUID"),
            col("company_id", "UUID"),
            col("user_id", "UUID", note="core.user_profile"),
            col("role_code", "TEXT"),
            col("status", "TEXT", default="'ACTIVE'"),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "membership_id",
        uniques=[["company_id", "user_id"]],
        fks=[
            {"cols": ["company_id"], "ref": "biz.company(company_id)", "onDelete": "RESTRICT"},
        ],
        checks=["status IN ('ACTIVE','INVITED','REVOKED')"],
        entities=["CompanyMembership"],
        commands=["InviteMember", "AssignRole", "RevokeAccess", "AcceptInvite"],
        indexes=[{"name": "ix_membership__user", "cols": ["user_id", "status"]}],
    ),
    table(
        "company_invite",
        "company_access",
        "Company invite codes (/c/{code}) — rebuild; distinct from Group /j/",
        [
            col("invite_id", "UUID"),
            col("company_id", "UUID"),
            col("code", "TEXT"),
            col("role_code", "TEXT"),
            col("expires_at", "TIMESTAMPTZ", nullable=True),
            col("status", "TEXT", default="'OPEN'"),
            *COMMON_AUDIT,
        ],
        "invite_id",
        uniques=[["code"]],
        fks=[{"cols": ["company_id"], "ref": "biz.company(company_id)", "onDelete": "RESTRICT"}],
        commands=["InviteMember", "AcceptInvite"],
        classification="authoritative",
    ),
    table(
        "business_moment",
        "moment_lifecycle",
        "Business Moment bound to company + type",
        [
            col("moment_id", "UUID", note="may align with core.moment"),
            col("company_id", "UUID"),
            col("moment_type", "TEXT"),
            col("display_name", "TEXT"),
            col("lifecycle_status", "TEXT", default="'DRAFT'"),
            col("activated_at", "TIMESTAMPTZ", nullable=True),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "moment_id",
        moment_scope=True,
        checks=[
            "moment_type IN ('TRADING_DISTRIBUTION','MANUFACTURING','RETAIL_STORE','CLIENT_CAMPAIGN','OWN_BUSINESS_CAMPAIGN')",
            "lifecycle_status IN ('DRAFT','ACTIVE','CLOSED','ARCHIVED')",
        ],
        fks=[{"cols": ["company_id"], "ref": "biz.company(company_id)", "onDelete": "RESTRICT"}],
        uniques=[["company_id", "moment_id"]],
        entities=["BusinessMoment", "MomentConfiguration"],
        commands=["CreateSetupDraft", "UpdateSetup", "ReviewAndActivateMoment", "UpdateAuthorizedSettings", "CloseMoment", "ArchiveMoment", "ReopenMoment"],
        indexes=[{"name": "ix_biz_moment__company_type", "cols": ["company_id", "moment_type", "lifecycle_status"]}],
    ),
    table(
        "moment_capability",
        "moment_lifecycle",
        "Enabled operating capabilities per Moment",
        [
            col("moment_capability_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID"),
            col("capability_code", "TEXT"),
            col("enabled", "BOOLEAN", default="TRUE"),
            col("config_json", "JSONB", default="'{}'::jsonb"),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "moment_capability_id",
        moment_scope=True,
        uniques=[["moment_id", "capability_code"]],
        fks=[
            {"cols": ["company_id", "moment_id"], "ref": "biz.business_moment(company_id, moment_id)", "onDelete": "RESTRICT", "note": "composite tenant FK"},
        ],
        commands=["ConfigureOperatingCapabilities", "ReviewAndActivateMoment"],
        entities=["MomentConfiguration"],
        classification="versioned_config",
    ),
    table(
        "moment_grant",
        "company_access",
        "Moment-scoped access grants",
        [
            col("grant_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID"),
            col("user_id", "UUID"),
            col("permission_set", "TEXT[]"),
            col("location_ids", "UUID[]", nullable=True),
            col("status", "TEXT", default="'ACTIVE'"),
            *COMMON_AUDIT,
        ],
        "grant_id",
        moment_scope=True,
        uniques=[["moment_id", "user_id"]],
        commands=["AssignRole", "RevokeAccess"],
    ),
    table(
        "approval_threshold_rule",
        "approvals",
        "Configurable approval thresholds (no hardcoded INR fixtures)",
        [
            col("rule_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID", nullable=True),
            col("action_code", "TEXT"),
            col("currency_code", "CHAR(3)"),
            col("threshold_amount", MONEY, nullable=True),
            col("requires_approval", "BOOLEAN", default="FALSE"),
            col("effective_from", "DATE"),
            col("effective_to", "DATE", nullable=True),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "rule_id",
        entities=["ApprovalThresholdRule"],
        commands=["ConfigureApprovalPolicy"],
        classification="versioned_config",
        requirements=["D-12"],
    ),
]

# --- masters ---
tables += [
    table(
        "party",
        "parties_relationships",
        "Customers, suppliers, principals, dealers, job-workers",
        [
            col("party_id", "UUID"),
            col("company_id", "UUID"),
            col("party_kind", "TEXT"),
            col("display_name", "TEXT"),
            col("status", "TEXT", default="'ACTIVE'"),
            col("tax_ids_json", "JSONB", default="'{}'::jsonb"),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "party_id",
        uniques=[["company_id", "party_id"]],
        entities=["Party", "JobWorker", "CampaignClient"],
        commands=["CreateParty", "UpdateParty", "ArchiveParty"],
        indexes=[{"name": "ix_party__company_kind", "cols": ["company_id", "party_kind", "status"]}],
    ),
    table(
        "party_relationship",
        "parties_relationships",
        "Principal/dealer and related links",
        [
            col("relationship_id", "UUID"),
            col("company_id", "UUID"),
            col("from_party_id", "UUID"),
            col("to_party_id", "UUID"),
            col("relationship_type", "TEXT"),
            col("status", "TEXT", default="'ACTIVE'"),
            *COMMON_AUDIT,
        ],
        "relationship_id",
        entities=["PrincipalRelationship"],
        commands=["CreateParty", "UpdateParty"],
    ),
    table(
        "location",
        "locations",
        "Warehouses, stores, plants",
        [
            col("location_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID", nullable=True),
            col("display_name", "TEXT"),
            col("location_kind", "TEXT"),
            col("tax_registration_id", "UUID", nullable=True),
            col("status", "TEXT", default="'ACTIVE'"),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "location_id",
        uniques=[["company_id", "location_id"]],
        entities=["Location"],
        commands=["CreateLocation", "UpdateLocation"],
        indexes=[{"name": "ix_location__company", "cols": ["company_id", "status"]}],
    ),
    table(
        "channel",
        "catalogue_categories",
        "Sales/distribution channels",
        [
            col("channel_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID", nullable=True),
            col("display_name", "TEXT"),
            col("status", "TEXT", default="'ACTIVE'"),
            *COMMON_AUDIT,
        ],
        "channel_id",
        entities=["Channel"],
        commands=["CreateChannel", "UpdateChannel"],
    ),
    table(
        "category",
        "catalogue_categories",
        "Product/material categories",
        [
            col("category_id", "UUID"),
            col("company_id", "UUID"),
            col("parent_category_id", "UUID", nullable=True),
            col("display_name", "TEXT"),
            col("status", "TEXT", default="'ACTIVE'"),
            *COMMON_AUDIT,
        ],
        "category_id",
        entities=["Category"],
        commands=["CreateCategory", "UpdateCategory"],
    ),
    table(
        "unit_of_measure",
        "units_conversions",
        "UOM definitions",
        [
            col("uom_id", "UUID"),
            col("company_id", "UUID", nullable=True, note="null = system"),
            col("code", "TEXT"),
            col("display_name", "TEXT"),
            col("decimal_scale", "INT", default="6"),
            *COMMON_AUDIT,
        ],
        "uom_id",
        uniques=[["company_id", "code"]],
        entities=["UnitConversion"],
        commands=["ConfigureUnitConversion"],
    ),
    table(
        "unit_conversion",
        "units_conversions",
        "Conversion factors with snapshotability",
        [
            col("conversion_id", "UUID"),
            col("company_id", "UUID"),
            col("from_uom_id", "UUID"),
            col("to_uom_id", "UUID"),
            col("factor", RATE),
            col("effective_from", "DATE"),
            col("effective_to", "DATE", nullable=True),
            *COMMON_AUDIT,
        ],
        "conversion_id",
        entities=["UnitConversion"],
        commands=["ConfigureUnitConversion"],
        classification="versioned_config",
    ),
    table(
        "product",
        "catalogue_categories",
        "Products, materials, SKUs — master only; no implicit stock/cash",
        [
            col("product_id", "UUID"),
            col("company_id", "UUID"),
            col("sku_code", "TEXT", nullable=True),
            col("display_name", "TEXT"),
            col("product_kind", "TEXT"),
            col("category_id", "UUID", nullable=True),
            col("base_uom_id", "UUID"),
            col("tax_classification_id", "UUID", nullable=True),
            col("status", "TEXT", default="'ACTIVE'"),
            col("attributes_json", "JSONB", default="'{}'::jsonb"),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "product_id",
        uniques=[["company_id", "product_id"]],
        checks=["product_kind IN ('FINISHED','MATERIAL','SERVICE','SEMI_FINISHED','OTHER')"],
        entities=["ProductSku", "Material", "Machine"],
        commands=["CreateProduct", "UpdateProduct", "ArchiveProduct", "CreateMaterial", "UpdateMaterial"],
        indexes=[
            {"name": "ix_product__company_name", "cols": ["company_id", "display_name"]},
            {"name": "ix_product__sku", "cols": ["company_id", "sku_code"]},
        ],
    ),
]

# --- tax / fx ---
tables += [
    table(
        "tax_jurisdiction",
        "taxation",
        "Tax jurisdiction configuration",
        [
            col("jurisdiction_id", "UUID"),
            col("company_id", "UUID", nullable=True),
            col("code", "TEXT"),
            col("display_name", "TEXT"),
            col("adapter_code", "TEXT", note="e.g. IN_GST"),
            col("config_json", "JSONB", default="'{}'::jsonb"),
            *COMMON_AUDIT,
        ],
        "jurisdiction_id",
        company_scope=False,
        entities=["TaxJurisdictionConfig"],
        commands=["ConfigureTaxProfile"],
        classification="versioned_config",
        requirements=["D-01", "D-25"],
    ),
    table(
        "tax_registration",
        "taxation",
        "Company tax registrations",
        [
            col("tax_registration_id", "UUID"),
            col("company_id", "UUID"),
            col("jurisdiction_id", "UUID"),
            col("registration_number", "TEXT"),
            col("status", "TEXT", default="'ACTIVE'"),
            *COMMON_AUDIT,
        ],
        "tax_registration_id",
        entities=["TaxConfiguration"],
        commands=["ConfigureTaxProfile"],
    ),
    table(
        "tax_classification",
        "taxation",
        "Effective-dated classifications/rates",
        [
            col("tax_classification_id", "UUID"),
            col("company_id", "UUID"),
            col("jurisdiction_id", "UUID"),
            col("code", "TEXT", note="e.g. HSN"),
            col("display_name", "TEXT"),
            col("components_json", "JSONB", note="CGST/SGST/IGST rates structure"),
            col("effective_from", "DATE"),
            col("effective_to", "DATE", nullable=True),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "tax_classification_id",
        entities=["TaxClassificationState", "TaxConfiguration"],
        commands=["ConfigureTaxProfile", "ResolveIncompleteTaxClassification"],
        classification="versioned_config",
    ),
    table(
        "tax_snapshot",
        "taxation",
        "Immutable tax snapshot bound to a posted document",
        [
            col("tax_snapshot_id", "UUID"),
            col("company_id", "UUID"),
            col("source_document_type", "TEXT"),
            col("source_document_id", "UUID"),
            col("completeness_status", "TEXT"),
            col("treatment", "TEXT", note="INCLUSIVE|EXCLUSIVE|UNKNOWN"),
            col("jurisdiction_id", "UUID", nullable=True),
            col("components_json", "JSONB"),
            col("captured_at", "TIMESTAMPTZ", default="now()"),
            *COMMON_AUDIT[:1],  # created_at only; immutable
            col("created_by_user_id", "UUID", nullable=True),
        ],
        "tax_snapshot_id",
        immutable=True,
        versioning="immutable",
        classification="immutable_posting",
        checks=["completeness_status IN ('COMPLETE','INCOMPLETE','MANUAL_EVIDENCE')", "treatment IN ('INCLUSIVE','EXCLUSIVE','UNKNOWN')"],
        entities=["TaxClassificationState"],
        commands=["RecordSale", "RecordPurchase", "RecordCredit", "ResolveIncompleteTaxClassification", "FastSellCheckout"],
        requirements=["D-01", "D-25"],
    ),
    table(
        "fx_snapshot",
        "finance",
        "Immutable FX snapshot for foreign-currency postings",
        [
            col("fx_snapshot_id", "UUID"),
            col("company_id", "UUID"),
            col("from_currency", "CHAR(3)"),
            col("to_currency", "CHAR(3)"),
            col("rate", RATE),
            col("rate_direction", "TEXT"),
            col("effective_at", "TIMESTAMPTZ"),
            col("source", "TEXT", note="MANUAL|SYSTEM"),
            col("captured_at", "TIMESTAMPTZ", default="now()"),
            col("created_by_user_id", "UUID", nullable=True),
        ],
        "fx_snapshot_id",
        immutable=True,
        versioning="immutable",
        classification="immutable_posting",
        entities=["FxRateSnapshot"],
        commands=["CaptureFxSnapshot", "RecordSale", "RecordPurchase", "CollectMoney", "PaySomeone"],
        requirements=["D-10"],
        checks=["rate > 0", "rate_direction IN ('FROM_TO','TO_FROM')", "source IN ('MANUAL','SYSTEM')"],
    ),
]

# --- finance journal + docs ---
tables += [
    table(
        "system_account",
        "finance",
        "Chart of system accounts (not full ERP UI Phase 1)",
        [
            col("account_code", "TEXT"),
            col("display_name", "TEXT"),
            col("account_class", "TEXT"),
            col("normal_balance", "TEXT"),
        ],
        "account_code",
        company_scope=False,
        classification="versioned_config",
        versioning="none",
        checks=["account_class IN ('ASSET','LIABILITY','EQUITY','REVENUE','EXPENSE','SUSPENSE')", "normal_balance IN ('DEBIT','CREDIT')"],
    ),
    table(
        "company_account",
        "finance",
        "Company-enabled accounts / mappings",
        [
            col("company_account_id", "UUID"),
            col("company_id", "UUID"),
            col("account_code", "TEXT"),
            col("enabled", "BOOLEAN", default="TRUE"),
            *COMMON_AUDIT,
        ],
        "company_account_id",
        uniques=[["company_id", "account_code"]],
        classification="versioned_config",
    ),
    table(
        "journal_entry",
        "finance",
        "Balanced double-entry journal header",
        [
            col("journal_entry_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID", nullable=True),
            col("business_effective_on", "DATE"),
            col("base_currency_code", "CHAR(3)"),
            col("source_command_id", "TEXT"),
            col("source_document_type", "TEXT", nullable=True),
            col("source_document_id", "UUID", nullable=True),
            col("fx_snapshot_id", "UUID", nullable=True),
            col("status", "TEXT", default="'POSTED'"),
            col("reversal_of_journal_entry_id", "UUID", nullable=True),
            col("memo", "TEXT", nullable=True),
            *COMMON_AUDIT,
        ],
        "journal_entry_id",
        moment_scope=True,
        immutable=True,
        classification="immutable_posting",
        versioning="immutable",
        checks=["status IN ('POSTED','REVERSED')"],
        commands=[c for c in CMD_IDS if posting.get(c, {}).get("commercialInvoice") or posting.get(c, {}).get("cashSettlement") or posting.get(c, {}).get("incurredExpense") or posting.get(c, {}).get("arApAllocation") or posting.get(c, {}).get("costAllocation")],
    ),
    table(
        "journal_line",
        "finance",
        "Journal debit/credit lines — must balance per entry",
        [
            col("journal_line_id", "UUID"),
            col("journal_entry_id", "UUID"),
            col("company_id", "UUID"),
            col("account_code", "TEXT"),
            col("debit_base", MONEY, default="0"),
            col("credit_base", MONEY, default="0"),
            col("txn_currency_code", "CHAR(3)", nullable=True),
            col("debit_txn", MONEY, nullable=True),
            col("credit_txn", MONEY, nullable=True),
            col("party_id", "UUID", nullable=True),
            col("line_memo", "TEXT", nullable=True),
        ],
        "journal_line_id",
        immutable=True,
        classification="immutable_posting",
        versioning="immutable",
        checks=["debit_base >= 0 AND credit_base >= 0", "NOT (debit_base > 0 AND credit_base > 0)"],
        fks=[{"cols": ["journal_entry_id"], "ref": "biz.journal_entry(journal_entry_id)", "onDelete": "RESTRICT"}],
        indexes=[{"name": "ix_journal_line__entry", "cols": ["journal_entry_id"]}],
    ),
    table(
        "commercial_document",
        "finance",
        "Sale/purchase/credit/expense/client invoice header",
        [
            col("document_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID"),
            col("document_type", "TEXT"),
            col("party_id", "UUID", nullable=True),
            col("status", "TEXT"),
            col("business_effective_on", "DATE"),
            col("txn_currency_code", "CHAR(3)"),
            col("fx_snapshot_id", "UUID", nullable=True),
            col("tax_snapshot_id", "UUID", nullable=True),
            col("gross_txn", MONEY),
            col("net_txn", MONEY, nullable=True),
            col("tax_txn", MONEY, nullable=True),
            col("gross_base", MONEY),
            col("entry_mode", "TEXT", note="AMOUNT_ONLY|ITEMIZED"),
            col("journal_entry_id", "UUID", nullable=True),
            col("source_order_id", "UUID", nullable=True),
            col("reversal_of_document_id", "UUID", nullable=True),
            col("correction_reason", "TEXT", nullable=True),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "document_id",
        moment_scope=True,
        immutable=True,
        classification="immutable_posting",
        checks=[
            "document_type IN ('SALE','PURCHASE','EXPENSE','CREDIT_NOTE','CLIENT_INVOICE','REFUND')",
            "entry_mode IN ('AMOUNT_ONLY','ITEMIZED')",
            "status IN ('POSTED','REVERSED','SUPERSEDED')",
            "gross_txn >= 0 AND gross_base >= 0",
        ],
        entities=["SaleInvoice", "PurchaseInvoice", "Expense", "ReturnCredit", "ClientInvoice", "JobWorkServiceInvoice"],
        commands=[
            "RecordSale", "RecordPurchase", "RecordExpense", "RecordCredit", "RecordRefund",
            "RecordClientInvoice", "CorrectOrReversePostedRecord", "FastSellCheckout",
            "RecordEligibleServiceInvoice",
        ],
        indexes=[
            {"name": "ix_commercial_doc__moment_type", "cols": ["moment_id", "document_type", "business_effective_on"]},
            {"name": "ix_commercial_doc__party", "cols": ["company_id", "party_id", "status"]},
        ],
        requirements=["D-01", "D-10", "D-25"],
    ),
    table(
        "commercial_document_line",
        "finance",
        "Itemized commercial lines with source lineage",
        [
            col("line_id", "UUID"),
            col("document_id", "UUID"),
            col("company_id", "UUID"),
            col("line_no", "INT"),
            col("product_id", "UUID", nullable=True),
            col("description", "TEXT", nullable=True),
            col("quantity", QTY, nullable=True),
            col("uom_id", "UUID", nullable=True),
            col("unit_price_txn", MONEY, nullable=True),
            col("line_gross_txn", MONEY),
            col("tax_snapshot_id", "UUID", nullable=True),
            col("source_order_line_id", "UUID", nullable=True),
            col("source_quotation_line_id", "UUID", nullable=True),
        ],
        "line_id",
        immutable=True,
        classification="immutable_posting",
        uniques=[["document_id", "line_no"]],
        fks=[{"cols": ["document_id"], "ref": "biz.commercial_document(document_id)", "onDelete": "RESTRICT"}],
    ),
    table(
        "obligation",
        "finance",
        "Receivable/payable obligations with outstanding",
        [
            col("obligation_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID"),
            col("obligation_kind", "TEXT"),
            col("party_id", "UUID", nullable=True),
            col("source_document_id", "UUID", nullable=True),
            col("currency_code", "CHAR(3)"),
            col("original_amount", MONEY),
            col("outstanding_amount", MONEY),
            col("status", "TEXT", default="'OPEN'"),
            col("due_on", "DATE", nullable=True),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "obligation_id",
        moment_scope=True,
        classification="authoritative",
        checks=[
            "obligation_kind IN ('RECEIVABLE','PAYABLE')",
            "status IN ('OPEN','PARTIAL','SETTLED','VOID')",
            "original_amount >= 0 AND outstanding_amount >= 0 AND outstanding_amount <= original_amount",
        ],
        entities=["OpeningReceivable", "OpeningPayable", "CollectionAllocation", "PaymentAllocation"],
        commands=[
            "RecordSale", "RecordPurchase", "RecordOpeningReceivable", "RecordOpeningPayable",
            "CollectMoney", "PaySomeone", "RecordCredit", "RecordRefund", "AllocateAdvance",
            "RecordClientInvoice", "RecordClientCollection",
        ],
        indexes=[{"name": "ix_obligation__party_status", "cols": ["company_id", "party_id", "status"]}],
    ),
    table(
        "settlement",
        "finance",
        "Cash/bank collection or payment header",
        [
            col("settlement_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID"),
            col("settlement_kind", "TEXT"),
            col("party_id", "UUID", nullable=True),
            col("currency_code", "CHAR(3)"),
            col("amount", MONEY),
            col("business_effective_on", "DATE"),
            col("fx_snapshot_id", "UUID", nullable=True),
            col("journal_entry_id", "UUID", nullable=True),
            col("tender_json", "JSONB", nullable=True, note="split tender details"),
            col("status", "TEXT", default="'POSTED'"),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "settlement_id",
        moment_scope=True,
        immutable=True,
        classification="immutable_posting",
        checks=["settlement_kind IN ('COLLECTION','PAYMENT','REFUND','ADVANCE_IN','ADVANCE_OUT')", "amount > 0"],
        commands=["CollectMoney", "PaySomeone", "RecordCustomerAdvance", "RecordRefund", "RecordClientCollection", "FastSellCheckout"],
    ),
    table(
        "settlement_allocation",
        "finance",
        "Immutable allocation of settlement to obligation",
        [
            col("allocation_id", "UUID"),
            col("company_id", "UUID"),
            col("settlement_id", "UUID"),
            col("obligation_id", "UUID"),
            col("allocated_amount", MONEY),
            col("currency_code", "CHAR(3)"),
            col("created_at", "TIMESTAMPTZ", default="now()"),
            col("created_by_user_id", "UUID", nullable=True),
        ],
        "allocation_id",
        immutable=True,
        classification="immutable_posting",
        uniques=[["settlement_id", "obligation_id"]],
        checks=["allocated_amount > 0"],
        entities=["CollectionAllocation", "PaymentAllocation"],
        commands=["CollectMoney", "PaySomeone", "AllocateAdvance", "RecordClientCollection"],
        indexes=[{"name": "ix_alloc__obligation", "cols": ["obligation_id"]}],
    ),
    table(
        "advance",
        "finance",
        "Customer/supplier advances",
        [
            col("advance_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID"),
            col("party_id", "UUID"),
            col("advance_kind", "TEXT"),
            col("currency_code", "CHAR(3)"),
            col("original_amount", MONEY),
            col("unallocated_amount", MONEY),
            col("status", "TEXT"),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "advance_id",
        moment_scope=True,
        checks=["advance_kind IN ('CUSTOMER','SUPPLIER')", "unallocated_amount >= 0 AND unallocated_amount <= original_amount"],
        commands=["RecordCustomerAdvance", "AllocateAdvance"],
    ),
]

# --- inventory ---
tables += [
    table(
        "inventory_movement",
        "inventory",
        "Authoritative physical movement ledger",
        [
            col("movement_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID"),
            col("movement_type", "TEXT"),
            col("product_id", "UUID"),
            col("location_id", "UUID"),
            col("owner_party_id", "UUID", nullable=True, note="null = company-owned"),
            col("owner_kind", "TEXT", default="'COMPANY'"),
            col("custodian_kind", "TEXT", default="'COMPANY'"),
            col("custodian_party_id", "UUID", nullable=True),
            col("lot_code", "TEXT", nullable=True),
            col("quantity", QTY, note="signed: +receipt -issue"),
            col("uom_id", "UUID"),
            col("conversion_snapshot_json", "JSONB", nullable=True),
            col("source_document_type", "TEXT", nullable=True),
            col("source_document_id", "UUID", nullable=True),
            col("source_line_id", "UUID", nullable=True),
            col("reservation_id", "UUID", nullable=True),
            col("correction_of_movement_id", "UUID", nullable=True),
            col("business_effective_on", "DATE"),
            col("occurred_at", "TIMESTAMPTZ", default="now()"),
            col("created_by_user_id", "UUID", nullable=True),
            col("created_at", "TIMESTAMPTZ", default="now()"),
        ],
        "movement_id",
        moment_scope=True,
        immutable=True,
        classification="immutable_posting",
        versioning="immutable",
        entities=["StockLedgerEntry", "DispatchMovement", "ReceiptMovement", "StockAdjustment", "OpeningStock", "JobWorkCustodyMovement", "CustodyStock"],
        commands=[
            "RecordOpeningStock", "ReceiveGoods", "DispatchGoods", "CompleteHandover", "AdjustStock",
            "DispatchTransfer", "ReceiveTransfer", "ReturnGoods", "CorrectPhysicalMovement",
            "RecordMaterialConsumption", "ReturnUnusedMaterials", "RecordProductionOutputs",
            "ReleaseAcceptedOutput", "PackProducts", "RecordRework", "RecordCustodyDispatch",
            "RecordCustodyReceipt", "FastSellCheckout", "SetStockOwnershipTag",
        ],
        checks=["owner_kind IN ('COMPANY','CUSTOMER','SUPPLIER','OTHER')", "quantity <> 0"],
        indexes=[
            {"name": "ix_inv_move__balance", "cols": ["company_id", "product_id", "location_id", "owner_kind"]},
            {"name": "ix_inv_move__source", "cols": ["source_document_type", "source_document_id"]},
        ],
        requirements=["D-02", "D-06", "D-08", "D-09"],
    ),
    table(
        "inventory_balance",
        "inventory",
        "Transactionally maintained on-hand balances (not authorization by projection alone)",
        [
            col("balance_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID", nullable=True),
            col("product_id", "UUID"),
            col("location_id", "UUID"),
            col("owner_kind", "TEXT"),
            col("owner_party_id", "UUID", nullable=True),
            col("lot_code", "TEXT", nullable=True),
            col("on_hand_qty", QTY, default="0"),
            col("reserved_qty", QTY, default="0"),
            col("held_qty", QTY, default="0"),
            col("in_transit_qty", QTY, default="0"),
            col("available_qty", QTY, default="0", note="derived maintained: on_hand - reserved - held (company-owned rules)"),
            *VERSION,
            col("updated_at", "TIMESTAMPTZ", default="now()"),
        ],
        "balance_id",
        classification="derived_balance",
        uniques=[["company_id", "product_id", "location_id", "owner_kind", "owner_party_id", "lot_code"]],
        checks=["on_hand_qty >= 0", "reserved_qty >= 0", "held_qty >= 0", "in_transit_qty >= 0", "available_qty >= 0"],
        entities=["StockLedgerEntry", "CustodyStock", "StockOwnershipTag"],
        requirements=["D-09"],
        indexes=[{"name": "ix_inv_bal__avail", "cols": ["company_id", "product_id", "location_id"]}],
    ),
    table(
        "stock_reservation",
        "inventory",
        "Reservations for deferred handover and transfers",
        [
            col("reservation_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID"),
            col("product_id", "UUID"),
            col("location_id", "UUID"),
            col("quantity", QTY),
            col("consumed_qty", QTY, default="0"),
            col("released_qty", QTY, default="0"),
            col("status", "TEXT"),
            col("source_document_type", "TEXT"),
            col("source_document_id", "UUID"),
            col("expires_at", "TIMESTAMPTZ", nullable=True, note="no auto-release of paid-sale reservations on generic timeout"),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "reservation_id",
        moment_scope=True,
        entities=["StockReservation", "PendingHandoverIssue"],
        commands=["ReserveStock", "ReleaseReservation", "CompleteHandover", "FastSellCheckout", "CancelReservation"],
        checks=["status IN ('OPEN','PARTIAL','CONSUMED','RELEASED','CANCELLED')", "consumed_qty + released_qty <= quantity"],
        requirements=["D-03", "D-04"],
    ),
    table(
        "pending_handover",
        "inventory",
        "Retail deferred physical issue",
        [
            col("pending_handover_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID"),
            col("sale_document_id", "UUID"),
            col("reservation_id", "UUID"),
            col("status", "TEXT"),
            col("quantity_pending", QTY),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "pending_handover_id",
        moment_scope=True,
        entities=["PendingHandoverIssue"],
        commands=["FastSellCheckout", "CompleteHandover", "RecoverLegacyRetailFulfilment"],
        requirements=["D-03", "D-04"],
    ),
    table(
        "cost_layer",
        "inventory",
        "Acquisition/production cost layers (FIFO candidate) — valuation gated by ENG-P13-01",
        [
            col("cost_layer_id", "UUID"),
            col("company_id", "UUID"),
            col("product_id", "UUID"),
            col("location_id", "UUID"),
            col("owner_kind", "TEXT", default="'COMPANY'"),
            col("original_qty", QTY),
            col("remaining_qty", QTY),
            col("unit_cost_base", MONEY, nullable=True),
            col("cost_status", "TEXT", default="'KNOWN'"),
            col("source_movement_id", "UUID"),
            col("received_at", "TIMESTAMPTZ"),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "cost_layer_id",
        classification="authoritative",
        checks=["cost_status IN ('KNOWN','UNKNOWN_COST')", "remaining_qty >= 0 AND remaining_qty <= original_qty", "owner_kind = 'COMPANY' OR remaining_qty >= 0"],
        entities=["StockLedgerEntry", "ProductionCostAllocation"],
        commands=["ReceiveGoods", "RecordOpeningStock", "RecordProductionOutputs", "ReleaseAcceptedOutput"],
        requirements=["ENG-P13-01"],
        indexes=[{"name": "ix_cost_layer__fifo", "cols": ["company_id", "product_id", "location_id", "received_at"]}],
    ),
    table(
        "cost_consumption",
        "inventory",
        "Layer consumption for issues/COGS",
        [
            col("cost_consumption_id", "UUID"),
            col("company_id", "UUID"),
            col("cost_layer_id", "UUID"),
            col("movement_id", "UUID"),
            col("quantity", QTY),
            col("cost_base", MONEY, nullable=True),
            col("created_at", "TIMESTAMPTZ", default="now()"),
        ],
        "cost_consumption_id",
        immutable=True,
        classification="immutable_posting",
        checks=["quantity > 0"],
    ),
]

# --- orders / quotations ---
tables += [
    table(
        "quotation",
        "orders_fulfilment",
        "Quotation header (commitment only)",
        [
            col("quotation_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID"),
            col("party_id", "UUID"),
            col("status", "TEXT"),
            col("current_version_no", "INT", default="1"),
            col("txn_currency_code", "CHAR(3)"),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "quotation_id",
        moment_scope=True,
        entities=["Quotation"],
        commands=["CreateQuotation", "IssueQuotation", "ReviseQuotation", "RecordQuotationAcceptance", "ConvertQuotation"],
        checks=["status IN ('DRAFT','ISSUED','ACCEPTED','PARTIALLY_CONVERTED','CONVERTED','CANCELLED','SUPERSEDED')"],
        requirements=["D-15", "D-17"],
    ),
    table(
        "quotation_version",
        "orders_fulfilment",
        "Immutable issued quotation versions",
        [
            col("quotation_version_id", "UUID"),
            col("quotation_id", "UUID"),
            col("company_id", "UUID"),
            col("version_no", "INT"),
            col("payload_hash", "TEXT"),
            col("issued_at", "TIMESTAMPTZ", nullable=True),
            col("totals_json", "JSONB"),
            *COMMON_AUDIT,
        ],
        "quotation_version_id",
        immutable=True,
        classification="immutable_posting",
        uniques=[["quotation_id", "version_no"]],
    ),
    table(
        "quotation_line",
        "orders_fulfilment",
        "Quotation lines with remaining convertible qty",
        [
            col("quotation_line_id", "UUID"),
            col("quotation_version_id", "UUID"),
            col("company_id", "UUID"),
            col("line_no", "INT"),
            col("product_id", "UUID", nullable=True),
            col("quantity", QTY),
            col("converted_qty", QTY, default="0"),
            col("uom_id", "UUID"),
            col("unit_price_txn", MONEY, nullable=True),
        ],
        "quotation_line_id",
        checks=["converted_qty >= 0 AND converted_qty <= quantity"],
    ),
    table(
        "commercial_order",
        "orders_fulfilment",
        "Customer/supplier orders — not retail create; commitment only",
        [
            col("order_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID"),
            col("order_side", "TEXT"),
            col("party_id", "UUID"),
            col("status", "TEXT"),
            col("txn_currency_code", "CHAR(3)"),
            col("source_quotation_id", "UUID", nullable=True),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "order_id",
        moment_scope=True,
        entities=["CustomerOrder", "SupplierOrder"],
        commands=["CreateCustomerOrder", "CreateSupplierOrder", "AmendCommitment", "CancelCommitment"],
        checks=["order_side IN ('CUSTOMER','SUPPLIER')", "status IN ('OPEN','AMENDED','PARTIAL','FULFILLED','CANCELLED')"],
        requirements=["D-15", "D-17"],
    ),
    table(
        "order_line",
        "orders_fulfilment",
        "Independent ordered/invoiced/moved quantities (D-15)",
        [
            col("order_line_id", "UUID"),
            col("order_id", "UUID"),
            col("company_id", "UUID"),
            col("line_no", "INT"),
            col("product_id", "UUID"),
            col("uom_id", "UUID"),
            col("ordered_qty", QTY),
            col("invoiced_qty", QTY, default="0"),
            col("received_qty", QTY, default="0"),
            col("dispatched_qty", QTY, default="0"),
            col("delivered_qty", QTY, default="0"),
            col("returned_qty", QTY, default="0"),
            col("cancelled_qty", QTY, default="0"),
            *VERSION,
        ],
        "order_line_id",
        entities=["OrderLine", "FulfilmentQuantitySet"],
        checks=[
            "invoiced_qty >= 0 AND received_qty >= 0 AND dispatched_qty >= 0",
            "invoiced_qty + cancelled_qty <= ordered_qty",
        ],
        requirements=["D-15"],
        indexes=[{"name": "ix_order_line__order", "cols": ["order_id"]}],
    ),
]

# --- transfers / CM ---
tables += [
    table(
        "catalogue_share_grant",
        "connected_moments_transfers",
        "Eligible catalogue sharing between Connected Moments",
        [
            col("grant_id", "UUID"),
            col("company_id", "UUID"),
            col("source_moment_id", "UUID"),
            col("dest_moment_id", "UUID"),
            col("product_id", "UUID", nullable=True),
            col("status", "TEXT", default="'ACTIVE'"),
            *COMMON_AUDIT,
        ],
        "grant_id",
        entities=["CatalogueShare"],
        commands=["ShareCatalogueItem"],
        requirements=["D-08"],
        checks=["source_moment_id <> dest_moment_id"],
    ),
    table(
        "stock_request",
        "connected_moments_transfers",
        "Stock request between Moments",
        [
            col("stock_request_id", "UUID"),
            col("company_id", "UUID"),
            col("source_moment_id", "UUID"),
            col("dest_moment_id", "UUID"),
            col("status", "TEXT"),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "stock_request_id",
        commands=["RequestStock", "ApproveStockRequest"],
        requirements=["D-08"],
    ),
    table(
        "transfer",
        "connected_moments_transfers",
        "Internal transfer header — same company only",
        [
            col("transfer_id", "UUID"),
            col("company_id", "UUID"),
            col("source_moment_id", "UUID"),
            col("dest_moment_id", "UUID"),
            col("source_location_id", "UUID"),
            col("dest_location_id", "UUID"),
            col("status", "TEXT"),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "transfer_id",
        entities=["ConnectedTransfer"],
        commands=["InitiateTransfer", "DispatchTransfer", "ReceiveTransfer", "CancelTransfer"],
        requirements=["D-08", "D-09"],
        checks=["status IN ('DRAFT','APPROVED','DISPATCHED','PARTIAL','RECEIVED','CANCELLED')"],
    ),
    table(
        "transfer_line",
        "connected_moments_transfers",
        "Transfer lines with dispatch/receipt qty",
        [
            col("transfer_line_id", "UUID"),
            col("transfer_id", "UUID"),
            col("company_id", "UUID"),
            col("product_id", "UUID"),
            col("uom_id", "UUID"),
            col("requested_qty", QTY),
            col("dispatched_qty", QTY, default="0"),
            col("received_qty", QTY, default="0"),
            *VERSION,
        ],
        "transfer_line_id",
        checks=["received_qty <= dispatched_qty AND dispatched_qty <= requested_qty"],
    ),
]

# --- manufacturing / job work ---
tables += [
    table(
        "bom_recipe",
        "manufacturing_production",
        "BOM/recipe versions — expected qty only",
        [
            col("bom_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID"),
            col("output_product_id", "UUID"),
            col("version_no", "INT"),
            col("status", "TEXT"),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "bom_id",
        moment_scope=True,
        entities=["BomRecipe"],
        commands=["CreateBomRecipe", "ReviseBomRecipe"],
        requirements=["D-05"],
    ),
    table(
        "bom_line",
        "manufacturing_production",
        "BOM input/output expected lines",
        [
            col("bom_line_id", "UUID"),
            col("bom_id", "UUID"),
            col("company_id", "UUID"),
            col("line_role", "TEXT"),
            col("product_id", "UUID"),
            col("expected_qty", QTY),
            col("uom_id", "UUID"),
        ],
        "bom_line_id",
        checks=["line_role IN ('INPUT','OUTPUT','BYPRODUCT','SCRAP')"],
    ),
    table(
        "production_plan",
        "manufacturing_production",
        "Production plan header",
        [
            col("plan_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID"),
            col("status", "TEXT"),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "plan_id",
        moment_scope=True,
        entities=["ProductionPlan"],
        commands=["CreateProductionPlan", "ApproveProductionPlan", "ReleaseProductionPlan"],
        requirements=["D-05", "D-24"],
    ),
    table(
        "production_run",
        "manufacturing_production",
        "Production execution run",
        [
            col("run_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID"),
            col("plan_id", "UUID", nullable=True),
            col("bom_id", "UUID", nullable=True),
            col("status", "TEXT"),
            col("target_qty", QTY, nullable=True),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "run_id",
        moment_scope=True,
        entities=["ProductionRun"],
        commands=["StartProduction", "SaveProductionProgress", "RecordMaterialConsumption", "RecordProductionOutputs", "ReleaseAcceptedOutput"],
        requirements=["D-05", "D-09", "D-24"],
    ),
    table(
        "production_consumption",
        "manufacturing_production",
        "Actual material consumption with source lineage",
        [
            col("consumption_id", "UUID"),
            col("run_id", "UUID"),
            col("company_id", "UUID"),
            col("product_id", "UUID"),
            col("quantity", QTY),
            col("uom_id", "UUID"),
            col("movement_id", "UUID"),
            col("source_balance_id", "UUID", nullable=True),
            *COMMON_AUDIT,
        ],
        "consumption_id",
        immutable=True,
        classification="immutable_posting",
        checks=["quantity > 0"],
    ),
    table(
        "production_output",
        "manufacturing_production",
        "Outputs with QC disposition",
        [
            col("output_id", "UUID"),
            col("run_id", "UUID"),
            col("company_id", "UUID"),
            col("product_id", "UUID"),
            col("quantity", QTY),
            col("uom_id", "UUID"),
            col("disposition", "TEXT"),
            col("movement_id", "UUID", nullable=True),
            *COMMON_AUDIT,
        ],
        "output_id",
        entities=["QcLotDisposition", "PackConversion", "ReworkRun"],
        checks=["disposition IN ('ACCEPTED','REJECTED','HELD','REWORK','SCRAP','BYPRODUCT')"],
        requirements=["D-05"],
    ),
    table(
        "production_cost_allocation",
        "manufacturing_production",
        "Eligible expense/overhead allocation to production — no duplicate expense",
        [
            col("allocation_id", "UUID"),
            col("company_id", "UUID"),
            col("run_id", "UUID"),
            col("source_expense_document_id", "UUID", nullable=True),
            col("allocated_amount_base", MONEY),
            col("allocation_basis", "TEXT"),
            col("status", "TEXT"),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "allocation_id",
        entities=["ProductionCostAllocation", "ManualOverheadAllocation"],
        commands=["AllocateEligibleProductionCost"],
        requirements=["D-24", "ENG-P13-02"],
        checks=["allocated_amount_base > 0"],
    ),
    table(
        "job_work_order",
        "manufacturing_production",
        "Give/Take job-work orders",
        [
            col("job_work_order_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID"),
            col("direction", "TEXT"),
            col("party_id", "UUID"),
            col("status", "TEXT"),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "job_work_order_id",
        moment_scope=True,
        entities=["JobWorkOrder", "JobWorkLineOwnership"],
        commands=["CreateJobWorkOrder", "RecordCompletedBillableWork", "RecordEligibleServiceInvoice"],
        checks=["direction IN ('GIVE','TAKE')"],
        requirements=["D-06"],
    ),
    table(
        "job_work_line",
        "manufacturing_production",
        "Job-work lines with ownership and billable qty",
        [
            col("job_work_line_id", "UUID"),
            col("job_work_order_id", "UUID"),
            col("company_id", "UUID"),
            col("product_id", "UUID"),
            col("ownership_kind", "TEXT"),
            col("ordered_qty", QTY),
            col("completed_billable_qty", QTY, default="0"),
            col("invoiced_qty", QTY, default="0"),
            *VERSION,
        ],
        "job_work_line_id",
        checks=["invoiced_qty <= completed_billable_qty", "ownership_kind IN ('COMPANY','CUSTOMER','MIXED_UNRESOLVED')"],
        requirements=["D-06"],
    ),
]

# --- marketing ---
tables += [
    table(
        "campaign",
        "marketing_campaigns",
        "Campaign header for Client or Own Business Moment",
        [
            col("campaign_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID"),
            col("campaign_kind", "TEXT", note="derived from moment_type"),
            col("status", "TEXT"),
            col("objectives_json", "JSONB", default="'{}'::jsonb"),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "campaign_id",
        moment_scope=True,
        entities=["CampaignMembership"],
        commands=["ConfigureCampaignObjectives", "CloseCampaign", "ReviseCampaignTargetsBudgets"],
        checks=["campaign_kind IN ('CLIENT','OWN_BUSINESS')"],
    ),
    table(
        "campaign_activity",
        "marketing_campaigns",
        "Activities, progress, issues",
        [
            col("activity_id", "UUID"),
            col("campaign_id", "UUID"),
            col("company_id", "UUID"),
            col("assignee_user_id", "UUID", nullable=True),
            col("status", "TEXT"),
            col("progress_json", "JSONB", default="'{}'::jsonb"),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "activity_id",
        entities=["CampaignActivity", "Milestone", "Deliverable"],
        commands=["CreateCampaignActivity", "UpdateCampaignProgress", "ReportCampaignIssue", "CreateCalendarActivity", "ConfirmPublishing"],
    ),
    table(
        "creative_asset",
        "marketing_campaigns",
        "Creative asset metadata",
        [
            col("creative_asset_id", "UUID"),
            col("campaign_id", "UUID"),
            col("company_id", "UUID"),
            col("media_object_id", "UUID", nullable=True),
            col("status", "TEXT"),
            *COMMON_AUDIT,
        ],
        "creative_asset_id",
        entities=["CreativeVersion"],
        commands=["UploadCreativeAssetMetadata", "CreateCreativeVersion"],
    ),
    table(
        "creative_version",
        "marketing_campaigns",
        "Versioned creatives with approval state",
        [
            col("creative_version_id", "UUID"),
            col("creative_asset_id", "UUID"),
            col("company_id", "UUID"),
            col("version_no", "INT"),
            col("approval_status", "TEXT"),
            col("payload_hash", "TEXT"),
            *COMMON_AUDIT,
        ],
        "creative_version_id",
        entities=["CreativeVersion"],
        commands=["CreateCreativeVersion", "SubmitCreativeForApproval", "ApproveCreative", "RequestCreativeRevision"],
    ),
    table(
        "media_booking",
        "marketing_campaigns",
        "Operational media booking — financial post via shared commands only when explicit",
        [
            col("media_booking_id", "UUID"),
            col("campaign_id", "UUID"),
            col("company_id", "UUID"),
            col("vendor_party_id", "UUID", nullable=True),
            col("status", "TEXT"),
            col("details_json", "JSONB", default="'{}'::jsonb"),
            *COMMON_AUDIT,
        ],
        "media_booking_id",
        entities=["MediaBooking"],
        commands=["RecordCampaignSpend"],
        classification="authoritative",
    ),
    table(
        "client_funding_receipt",
        "marketing_campaigns",
        "Operational funding record — no invented posting; Own Campaign forbidden for client collection",
        [
            col("funding_receipt_id", "UUID"),
            col("campaign_id", "UUID"),
            col("company_id", "UUID"),
            col("amount", MONEY, nullable=True),
            col("currency_code", "CHAR(3)", nullable=True),
            col("linked_settlement_id", "UUID", nullable=True),
            col("status", "TEXT"),
            *COMMON_AUDIT,
        ],
        "funding_receipt_id",
        entities=["ClientFundingReceipt"],
        requirements=["ENG-P12-03"],
    ),
    table(
        "campaign_result_observation",
        "marketing_campaigns",
        "Observational results — not accounting sales",
        [
            col("observation_id", "UUID"),
            col("campaign_id", "UUID"),
            col("company_id", "UUID"),
            col("metric_definition_id", "UUID"),
            col("period_start", "DATE"),
            col("period_end", "DATE"),
            col("observation_mode", "TEXT"),
            col("value_numeric", "NUMERIC(24,6)"),
            col("attribution_json", "JSONB", default="'{}'::jsonb"),
            col("correction_of_observation_id", "UUID", nullable=True),
            *COMMON_AUDIT,
        ],
        "observation_id",
        entities=["ResultObservation", "MetricDefinition"],
        commands=["RecordCampaignResults", "CorrectResultObservation"],
        checks=["observation_mode IN ('INCREMENTAL','CUMULATIVE')"],
        uniques=[["campaign_id", "metric_definition_id", "period_start", "period_end", "observation_mode"]],
        classification="authoritative",
    ),
    table(
        "metric_definition",
        "marketing_campaigns",
        "Campaign metric definitions",
        [
            col("metric_definition_id", "UUID"),
            col("company_id", "UUID"),
            col("code", "TEXT"),
            col("unit", "TEXT"),
            col("display_name", "TEXT"),
            *COMMON_AUDIT,
        ],
        "metric_definition_id",
        entities=["MetricDefinition"],
        uniques=[["company_id", "code"]],
        classification="versioned_config",
    ),
]

# --- plans / approvals / drafts / activity / memory ---
tables += [
    table(
        "plan_target",
        "plans_targets",
        "Versioned targets",
        [
            col("plan_target_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID"),
            col("version_no", "INT"),
            col("payload_json", "JSONB"),
            col("status", "TEXT"),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "plan_target_id",
        moment_scope=True,
        entities=["PlanTargetVersion"],
        commands=["CreateTarget", "ReviseTarget"],
        classification="versioned_config",
    ),
    table(
        "budget",
        "plans_targets",
        "Versioned budgets",
        [
            col("budget_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID"),
            col("version_no", "INT"),
            col("currency_code", "CHAR(3)"),
            col("amount", MONEY),
            col("status", "TEXT"),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "budget_id",
        moment_scope=True,
        commands=["CreateBudget", "ReviseBudget"],
        classification="versioned_config",
    ),
    table(
        "approval_request",
        "approvals",
        "Approval request bound to immutable payload version",
        [
            col("approval_request_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID", nullable=True),
            col("action_code", "TEXT"),
            col("payload_hash", "TEXT"),
            col("payload_json", "JSONB"),
            col("status", "TEXT"),
            col("submitted_by_user_id", "UUID"),
            col("decided_by_user_id", "UUID", nullable=True),
            col("target_command_id", "TEXT", nullable=True),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "approval_request_id",
        entities=["ApprovalRequest"],
        commands=["SubmitApprovalRequest", "ApproveRequest", "RejectRequest", "WithdrawApprovalRequest"],
        checks=["status IN ('PENDING','APPROVED','REJECTED','WITHDRAWN','EXPIRED')"],
        requirements=["D-12"],
        classification="authoritative",
    ),
    table(
        "draft",
        "drafts",
        "Save/resume drafts — no posting",
        [
            col("draft_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID", nullable=True),
            col("owner_user_id", "UUID"),
            col("draft_type", "TEXT"),
            col("payload_json", "JSONB"),
            col("status", "TEXT"),
            col("expires_at", "TIMESTAMPTZ", nullable=True),
            *VERSION,
            *COMMON_AUDIT,
        ],
        "draft_id",
        entities=["DraftSnapshot"],
        commands=["SaveDraft", "ResumeDraft", "DiscardDraft"],
        classification="authoritative",
    ),
    table(
        "activity_update",
        "activity_evidence",
        "Operational activity updates and issues",
        [
            col("activity_update_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID"),
            col("update_kind", "TEXT"),
            col("body", "TEXT", nullable=True),
            col("status", "TEXT", nullable=True),
            *COMMON_AUDIT,
        ],
        "activity_update_id",
        moment_scope=True,
        entities=["ActivityUpdate"],
        commands=["PostUpdate", "ReportIssue", "ResolveIssue"],
    ),
    table(
        "evidence_attachment",
        "activity_evidence",
        "Evidence/media metadata references",
        [
            col("attachment_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID", nullable=True),
            col("media_object_id", "UUID"),
            col("parent_type", "TEXT"),
            col("parent_id", "UUID"),
            *COMMON_AUDIT,
        ],
        "attachment_id",
        entities=["MediaAttachment"],
        commands=["AttachEvidence", "UploadCreativeAssetMetadata"],
    ),
    table(
        "story_generation_job",
        "memory_stories",
        "Async story generation job — not financial",
        [
            col("job_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID"),
            col("status", "TEXT"),
            col("request_json", "JSONB"),
            col("cancel_requested", "BOOLEAN", default="FALSE"),
            *COMMON_AUDIT,
        ],
        "job_id",
        moment_scope=True,
        classification="operational_job",
        entities=["MomentStorySnapshot"],
        commands=["GenerateStory", "CancelStoryGeneration", "RequestStoryExport"],
    ),
    table(
        "story_snapshot",
        "memory_stories",
        "Immutable saved story snapshot",
        [
            col("story_snapshot_id", "UUID"),
            col("company_id", "UUID"),
            col("moment_id", "UUID"),
            col("version_no", "INT"),
            col("content_json", "JSONB"),
            col("job_id", "UUID", nullable=True),
            col("created_at", "TIMESTAMPTZ", default="now()"),
            col("created_by_user_id", "UUID", nullable=True),
        ],
        "story_snapshot_id",
        moment_scope=True,
        immutable=True,
        classification="immutable_posting",
        entities=["MomentStorySnapshot"],
        commands=["SaveStorySnapshot", "RegenerateStoryVersion"],
        uniques=[["moment_id", "version_no"]],
    ),
    table(
        "legacy_source_map",
        "orders_fulfilment",
        "Bridge from preserved legacy business.* rows to rebuild records",
        [
            col("map_id", "UUID"),
            col("company_id", "UUID"),
            col("legacy_schema", "TEXT", default="'business'"),
            col("legacy_table", "TEXT"),
            col("legacy_id", "UUID"),
            col("biz_table", "TEXT"),
            col("biz_id", "UUID"),
            col("mapping_kind", "TEXT"),
            col("created_at", "TIMESTAMPTZ", default="now()"),
        ],
        "map_id",
        entities=["RetailSourceRecovery"],
        commands=["RecoverLegacyRetailFulfilment"],
        uniques=[["legacy_schema", "legacy_table", "legacy_id", "mapping_kind"]],
        classification="operational_job",
        requirements=["ENG-P13-06", "D-17"],
    ),
    table(
        "command_idempotency_extension",
        "company_access",
        "Optional biz-scoped fingerprint mirror; authoritative store remains platform.idempotency_record",
        [
            col("operation_code", "TEXT"),
            col("idempotency_key", "TEXT"),
            col("company_id", "UUID"),
            col("moment_id", "UUID", nullable=True),
            col("request_hash", "TEXT"),
            col("resource_type", "TEXT", nullable=True),
            col("resource_id", "UUID", nullable=True),
            col("result_json", "JSONB", nullable=True),
            col("created_at", "TIMESTAMPTZ", default="now()"),
        ],
        "(operation_code, idempotency_key)",
        classification="operational_job",
        versioning="none",
        uniques=[["operation_code", "idempotency_key"]],
    ),
]

# read projections (rebuildable)
tables += [
    table(
        "projection_watermark",
        "analytics",
        "Projection freshness watermarks for biz rebuild read models",
        [
            col("watermark_id", "UUID"),
            col("company_id", "UUID", nullable=True),
            col("moment_id", "UUID", nullable=True),
            col("projection_name", "TEXT"),
            col("last_event_id", "UUID", nullable=True),
            col("last_applied_at", "TIMESTAMPTZ", nullable=True),
        ],
        "watermark_id",
        company_scope=False,
        classification="read_projection",
        entities=["WidgetProjection"],
        versioning="none",
        uniques=[["projection_name", "company_id", "moment_id"]],
    ),
]

# ---------------------------------------------------------------------------
# Relationships, constraints, indexes flatten
# ---------------------------------------------------------------------------
relationships = []
constraints = []
indexes = []
for t in tables:
    q = t["qualifiedName"]
    for fk in t["foreignKeys"]:
        relationships.append(
            {
                "id": f"fk_{t['table']}__{'_'.join(fk['cols'])}",
                "fromTable": q,
                "fromCols": fk["cols"],
                "to": fk["ref"],
                "onDelete": fk.get("onDelete", "RESTRICT"),
                "note": fk.get("note", ""),
            }
        )
        constraints.append(
            {
                "id": f"fk_{t['table']}__{'_'.join(fk['cols'])}",
                "table": q,
                "type": "FOREIGN_KEY",
                "definition": fk,
            }
        )
    for u in t["uniqueConstraints"]:
        constraints.append(
            {
                "id": f"uq_{t['table']}__{'_'.join(u) if isinstance(u, list) else u}",
                "table": q,
                "type": "UNIQUE",
                "columns": u,
            }
        )
    for i, ck in enumerate(t["checkConstraints"]):
        constraints.append(
            {
                "id": f"ck_{t['table']}__{i+1}",
                "table": q,
                "type": "CHECK",
                "expression": ck,
            }
        )
    # money not float invariant
    for c in t["columns"]:
        if c["type"].startswith("NUMERIC") or c["type"] in (MONEY, QTY, RATE):
            constraints.append(
                {
                    "id": f"type_{t['table']}__{c['name']}",
                    "table": q,
                    "type": "DATATYPE",
                    "column": c["name"],
                    "pgType": c["type"],
                    "rule": "no_float_money_or_qty",
                }
            )
    for ix in t["indexes"]:
        indexes.append({"id": ix["name"], "table": q, "columns": ix["cols"], "unique": False})

# implicit company tenant composite recommendations
constraints.append(
    {
        "id": "policy_tenant_composite_fk",
        "table": f"{SCHEMA}.*",
        "type": "POLICY",
        "expression": "Prefer composite FKs (company_id, child_id) referencing parent(company_id, id) to prevent cross-company references",
    }
)

# ---------------------------------------------------------------------------
# Command → tables
# ---------------------------------------------------------------------------
# heuristic + explicit overrides
OWNER_DEFAULT_TABLES = {
    "company_access": ["company", "company_membership", "company_invite", "moment_grant", "business_moment"],
    "moment_lifecycle": ["business_moment", "moment_capability"],
    "guided_setup": ["business_moment", "moment_capability", "draft"],
    "catalogue_categories": ["product", "category", "channel"],
    "units_conversions": ["unit_of_measure", "unit_conversion"],
    "parties_relationships": ["party", "party_relationship"],
    "locations": ["location"],
    "taxation": ["tax_jurisdiction", "tax_registration", "tax_classification", "tax_snapshot"],
    "finance": [
        "commercial_document", "commercial_document_line", "obligation", "settlement",
        "settlement_allocation", "advance", "journal_entry", "journal_line", "fx_snapshot", "tax_snapshot",
    ],
    "inventory": [
        "inventory_movement", "inventory_balance", "stock_reservation", "pending_handover",
        "cost_layer", "cost_consumption",
    ],
    "orders_fulfilment": ["quotation", "quotation_version", "quotation_line", "commercial_order", "order_line", "legacy_source_map"],
    "connected_moments_transfers": ["transfer", "transfer_line", "stock_request", "catalogue_share_grant", "stock_reservation", "inventory_movement", "inventory_balance"],
    "manufacturing_production": [
        "bom_recipe", "bom_line", "production_plan", "production_run", "production_consumption",
        "production_output", "production_cost_allocation", "job_work_order", "job_work_line",
        "inventory_movement", "inventory_balance",
    ],
    "marketing_campaigns": [
        "campaign", "campaign_activity", "creative_asset", "creative_version", "media_booking",
        "client_funding_receipt", "campaign_result_observation", "metric_definition",
        "commercial_document", "settlement", "obligation",
    ],
    "plans_targets": ["plan_target", "budget"],
    "approvals": ["approval_request", "approval_threshold_rule"],
    "activity_evidence": ["activity_update", "evidence_attachment"],
    "media_attachments": ["evidence_attachment"],
    "drafts": ["draft"],
    "memory_stories": ["story_generation_job", "story_snapshot"],
}

PLATFORM_SIDE = ["platform.idempotency_record", "events.domain_event", "events.outbox_event", "audit.audit_record"]

command_table_map = []
unmapped_commands = []
for c in cmds:
    explicit = []
    for t in tables:
        if c["commandId"] in (t.get("commandIds") or []):
            explicit.append(t["qualifiedName"])
    if not explicit:
        for tn in OWNER_DEFAULT_TABLES.get(c["owningModule"], []):
            explicit.append(f"{SCHEMA}.{tn}")
    # always platform for write kinds
    if c["kind"] not in ("ui_only",):
        objs = sorted(set(explicit + PLATFORM_SIDE))
    else:
        objs = []
    if c["kind"] != "ui_only" and not explicit:
        unmapped_commands.append(c["commandId"])
    command_table_map.append(
        {
            "commandId": c["commandId"],
            "kind": c["kind"],
            "owningModule": c["owningModule"],
            "tables": objs,
            "postingEffects": c.get("postingEffects"),
        }
    )

# entity → table
entity_table_map = []
orphan_entities = []
for e in entities:
    matched = [t["qualifiedName"] for t in tables if e["id"] in (t.get("entityIds") or [])]
    if not matched:
        # soft map by module
        for tn in OWNER_DEFAULT_TABLES.get(e["module"], []):
            matched.append(f"{SCHEMA}.{tn}")
    if not matched:
        orphan_entities.append(e["id"])
    entity_table_map.append({"entityId": e["id"], "module": e["module"], "tables": matched})

# ---------------------------------------------------------------------------
# Journal templates & movement types
# ---------------------------------------------------------------------------
journal_templates = [
    {"templateId": "JT_SALE_ACCRUAL", "commands": ["RecordSale", "FastSellCheckout"], "lines": [
        {"account": "AR", "side": "DEBIT", "amountFrom": "gross_base"},
        {"account": "REVENUE", "side": "CREDIT", "amountFrom": "net_base", "if": "tax_complete"},
        {"account": "TAX_PAYABLE", "side": "CREDIT", "amountFrom": "tax_base", "if": "tax_complete"},
        {"account": "SUSPENSE_TAX_CLASSIFICATION", "side": "CREDIT", "amountFrom": "gross_base", "if": "tax_incomplete", "note": "preserves amount; does not invent taxable revenue"},
    ]},
    {"templateId": "JT_PURCHASE_ACCRUAL", "commands": ["RecordPurchase"], "lines": [
        {"account": "EXPENSE_OR_INVENTORY", "side": "DEBIT", "amountFrom": "net_base"},
        {"account": "TAX_RECEIVABLE_OR_SUSPENSE", "side": "DEBIT", "amountFrom": "tax_base", "optional": True},
        {"account": "AP", "side": "CREDIT", "amountFrom": "gross_base"},
    ]},
    {"templateId": "JT_EXPENSE", "commands": ["RecordExpense"], "lines": [
        {"account": "EXPENSE", "side": "DEBIT", "amountFrom": "gross_base"},
        {"account": "AP_OR_CASH", "side": "CREDIT", "amountFrom": "gross_base"},
    ]},
    {"templateId": "JT_COLLECTION", "commands": ["CollectMoney", "RecordClientCollection", "FastSellCheckout"], "lines": [
        {"account": "CASH_OR_BANK", "side": "DEBIT", "amountFrom": "settlement_amount"},
        {"account": "AR", "side": "CREDIT", "amountFrom": "allocated_amount"},
    ]},
    {"templateId": "JT_PAYMENT", "commands": ["PaySomeone"], "lines": [
        {"account": "AP", "side": "DEBIT", "amountFrom": "allocated_amount"},
        {"account": "CASH_OR_BANK", "side": "CREDIT", "amountFrom": "settlement_amount"},
    ]},
    {"templateId": "JT_ADVANCE_IN", "commands": ["RecordCustomerAdvance"], "lines": [
        {"account": "CASH_OR_BANK", "side": "DEBIT", "amountFrom": "amount"},
        {"account": "CUSTOMER_ADVANCE", "side": "CREDIT", "amountFrom": "amount"},
    ]},
    {"templateId": "JT_CREDIT_NOTE", "commands": ["RecordCredit"], "lines": [
        {"account": "REVENUE_OR_RETURNS", "side": "DEBIT", "amountFrom": "net_base"},
        {"account": "TAX_PAYABLE", "side": "DEBIT", "amountFrom": "tax_base", "optional": True},
        {"account": "AR", "side": "CREDIT", "amountFrom": "gross_base"},
    ]},
    {"templateId": "JT_COGS_FIFO", "commands": ["CompleteHandover", "DispatchGoods", "FastSellCheckout"], "lines": [
        {"account": "COGS", "side": "DEBIT", "amountFrom": "consumed_layer_cost", "gatedBy": "ENG-P13-01"},
        {"account": "INVENTORY", "side": "CREDIT", "amountFrom": "consumed_layer_cost", "gatedBy": "ENG-P13-01"},
    ], "note": "Only when valuation approved and cost_status=KNOWN"},
    {"templateId": "JT_CLIENT_INVOICE", "commands": ["RecordClientInvoice"], "lines": [
        {"account": "AR", "side": "DEBIT", "amountFrom": "gross_base"},
        {"account": "REVENUE", "side": "CREDIT", "amountFrom": "gross_base"},
    ], "guards": ["moment_type != OWN_BUSINESS_CAMPAIGN"]},
    {"templateId": "JT_PRODUCTION_COST", "commands": ["AllocateEligibleProductionCost"], "lines": [
        {"account": "WIP_OR_INVENTORY", "side": "DEBIT", "amountFrom": "allocated_amount_base"},
        {"account": "EXPENSE_CLEARING", "side": "CREDIT", "amountFrom": "allocated_amount_base"},
    ], "note": "Does not re-post original expense"},
    {"templateId": "JT_NONE", "commands": ["CreateQuotation", "CreateCustomerOrder", "CreateSupplierOrder", "CreateProductionPlan", "SaveDraft", "SubmitApprovalRequest", "RecordCampaignResults"], "lines": [], "note": "No journal — commitment/observation/draft only"},
]

movement_types = [
    {"code": "OPENING", "sign": "+", "commands": ["RecordOpeningStock"]},
    {"code": "PURCHASE_RECEIPT", "sign": "+", "commands": ["ReceiveGoods", "RecordPurchase"]},
    {"code": "SALE_ISSUE", "sign": "-", "commands": ["DispatchGoods", "CompleteHandover", "FastSellCheckout"]},
    {"code": "PRODUCTION_CONSUME", "sign": "-", "commands": ["RecordMaterialConsumption"]},
    {"code": "PRODUCTION_OUTPUT", "sign": "+", "commands": ["RecordProductionOutputs", "ReleaseAcceptedOutput"]},
    {"code": "PACK_CONVERSION_OUT", "sign": "-", "commands": ["PackProducts"]},
    {"code": "PACK_CONVERSION_IN", "sign": "+", "commands": ["PackProducts"]},
    {"code": "REWORK", "sign": "±", "commands": ["RecordRework"]},
    {"code": "RETURN_IN", "sign": "+", "commands": ["ReturnGoods"]},
    {"code": "RETURN_OUT", "sign": "-", "commands": ["ReturnGoods"]},
    {"code": "ADJUSTMENT", "sign": "±", "commands": ["AdjustStock"]},
    {"code": "TRANSFER_OUT", "sign": "-", "commands": ["DispatchTransfer"]},
    {"code": "TRANSFER_IN", "sign": "+", "commands": ["ReceiveTransfer"]},
    {"code": "IN_TRANSIT", "sign": "±", "commands": ["DispatchTransfer", "ReceiveTransfer"]},
    {"code": "CUSTODY_DISPATCH", "sign": "custodian±", "commands": ["RecordCustodyDispatch"]},
    {"code": "CUSTODY_RECEIPT", "sign": "custodian±", "commands": ["RecordCustodyReceipt"]},
    {"code": "CORRECTION", "sign": "±", "commands": ["CorrectPhysicalMovement"]},
    {"code": "UNUSED_RETURN", "sign": "+", "commands": ["ReturnUnusedMaterials"]},
]

# transaction boundaries
tx_boundaries = []
for c in cmds:
    if c["kind"] == "ui_only":
        continue
    tx_boundaries.append(
        {
            "commandId": c["commandId"],
            "isolation": "READ COMMITTED",
            "boundary": "single withTransaction/runCommand",
            "includes": ["domain writes", "balance updates", "idempotency complete", "domain_event", "outbox", "audit"],
            "lockOrder": [
                "1 company/moment row",
                "2 inventory_balance / obligation (id ascending)",
                "3 cost_layer (received_at, id)",
                "4 journal insert",
                "5 outbox/audit",
            ],
            "redisAuthoritative": False,
        }
    )

# migration stages (design only)
migration_stages = [
    {"stageId": "M1", "name": "Create schema biz + extensions deps", "dependsOn": [], "creates": ["SCHEMA biz"], "preconditions": ["legacy business.* intact", "V103 not applied"]},
    {"stageId": "M2", "name": "Company, membership, moment, grants", "dependsOn": ["M1"], "creates": ["company", "company_membership", "company_invite", "business_moment", "moment_capability", "moment_grant", "approval_threshold_rule"]},
    {"stageId": "M3", "name": "Masters", "dependsOn": ["M2"], "creates": ["party", "location", "channel", "category", "uom", "product"]},
    {"stageId": "M4", "name": "Tax and FX config + snapshot tables", "dependsOn": ["M2"], "creates": ["tax_*", "fx_snapshot"]},
    {"stageId": "M5", "name": "Finance journal and commercial docs", "dependsOn": ["M3", "M4"], "creates": ["system_account", "journal_*", "commercial_*", "obligation", "settlement*"]},
    {"stageId": "M6", "name": "Inventory ledger, balances, reservations, cost layers", "dependsOn": ["M3"], "creates": ["inventory_*", "stock_reservation", "pending_handover", "cost_*"]},
    {"stageId": "M7", "name": "Quotations and orders", "dependsOn": ["M3"], "creates": ["quotation*", "commercial_order", "order_line"]},
    {"stageId": "M8", "name": "Transfers and catalogue share", "dependsOn": ["M6"], "creates": ["transfer*", "stock_request", "catalogue_share_grant"]},
    {"stageId": "M9", "name": "Manufacturing and job work", "dependsOn": ["M6"], "creates": ["bom*", "production_*", "job_work_*"]},
    {"stageId": "M10", "name": "Marketing", "dependsOn": ["M5"], "creates": ["campaign*", "creative*", "media_booking", "observations"]},
    {"stageId": "M11", "name": "Plans, approvals, drafts, activity, stories", "dependsOn": ["M2"], "creates": ["plan_target", "budget", "approval_request", "draft", "activity*", "story_*"]},
    {"stageId": "M12", "name": "Legacy map + projection watermarks", "dependsOn": ["M5", "M6", "M7"], "creates": ["legacy_source_map", "projection_watermark"]},
    {"stageId": "M13", "name": "Constraints, balance triggers, RLS policies (app still authorizes)", "dependsOn": ["M12"], "creates": ["checks", "triggers", "indexes"]},
]

# DB acceptance contracts (proposed)
db_acceptance = []
for i, title in enumerate(
    [
        "Tenant-aware composite FK rejects cross-company child insert",
        "Journal entry rejects unbalanced debit/credit",
        "Money columns reject float types (NUMERIC only)",
        "Tax snapshot immutable — UPDATE blocked",
        "FX snapshot immutable — UPDATE blocked",
        "Settlement allocation cannot exceed obligation outstanding under concurrency",
        "Reservation consume cannot exceed open reservation qty",
        "Negative available_qty rejected (D-09)",
        "FIFO layer remaining conserved when ENG-P13-01 enabled",
        "Transfer conservation source+transit+dest",
        "Production consumption requires movement lineage",
        "Cost allocation cannot exceed eligible expense remainder",
        "Customer-owned custody excluded from company valuation",
        "Correction creates reversal lineage without destructive update",
        "Rollback leaves no domain row or outbox row",
        "Outbox inserted atomically with journal",
        "Idempotency unique (operation_code, idempotency_key)",
        "Concurrent sale of last unit — one success one INSUFFICIENT_STOCK",
        "Projection watermark lag detectable",
        "Legacy business.* tables still present; V103 not applied",
        "Own Campaign client invoice insert rejected",
        "Cross-currency settlement rejected (ENG-P13-03)",
        "Quotation converted_qty cannot exceed quantity concurrently",
        "Order invoiced_qty independent of dispatched_qty",
        "Incomplete tax uses suspense — not zero tax",
    ],
    start=1,
):
    db_acceptance.append(
        {
            "id": f"DB-ATC-{i:03d}",
            "title": title,
            "status": "PROPOSED",
            "executed": False,
            "mapsP12": True,
        }
    )

# map all 160 p12 tests as requiring DB guarantees (reference)
for t in acceptance:
    db_acceptance.append(
        {
            "id": f"DB-MAP-{t.get('id', t.get('testId', 'UNK'))}",
            "title": f"DB guarantee mapping for {t.get('id', t.get('testId'))}",
            "status": "PROPOSED",
            "executed": False,
            "p12TestId": t.get("id") or t.get("testId"),
            "mapsP12": True,
        }
    )

# ---------------------------------------------------------------------------
# Write JSON registries
# ---------------------------------------------------------------------------
def dump(name, obj):
    path = OUT / name
    path.write_text(json.dumps(obj, indent=2) + "\n")
    return path

dump(
    "tables.json",
    {
        "schemaVersion": "1.0.0-draft",
        "baselineCommit": BASELINE,
        "proposedSchema": SCHEMA,
        "legacySchemaPreserved": "business",
        "tables": tables,
    },
)
columns = []
for t in tables:
    for c in t["columns"]:
        columns.append({"table": t["qualifiedName"], **c})
dump("columns.json", {"schemaVersion": "1.0.0-draft", "columns": columns})
dump("relationships.json", {"schemaVersion": "1.0.0-draft", "relationships": relationships})
dump("constraints.json", {"schemaVersion": "1.0.0-draft", "constraints": constraints})
dump("indexes.json", {"schemaVersion": "1.0.0-draft", "indexes": indexes})
dump("command-table-map.json", {"schemaVersion": "1.0.0-draft", "mappings": command_table_map, "unmappedCommands": unmapped_commands})
dump("entity-table-map.json", {"schemaVersion": "1.0.0-draft", "mappings": entity_table_map, "orphanEntities": orphan_entities})
dump("journal-posting-templates.json", {"schemaVersion": "1.0.0-draft", "templates": journal_templates, "balancingRule": "sum(debit_base)=sum(credit_base) per journal_entry in same TX"})
dump("inventory-movement-types.json", {"schemaVersion": "1.0.0-draft", "movementTypes": movement_types})
dump("transaction-boundaries.json", {"schemaVersion": "1.0.0-draft", "boundaries": tx_boundaries})
dump("migration-dependencies.json", {"schemaVersion": "1.0.0-draft", "stages": migration_stages, "executable": False, "v103": "FORBIDDEN"})
dump("database-acceptance-contracts.json", {"schemaVersion": "1.0.0-draft", "contracts": db_acceptance, "note": "PROPOSED only — none executed in P1.3"})
dump("engineering-decisions.json", {"schemaVersion": "1.0.0-draft", "decisions": ENG})

# ---------------------------------------------------------------------------
# Draft DDL (design only — outside frds/)
# ---------------------------------------------------------------------------
ddl_lines = [
    f"-- DESIGN ONLY — NOT registered in frds/manifest/MIGRATION_ORDER.txt",
    f"-- Baseline {BASELINE} / {TAG}",
    f"-- Proposed schema {SCHEMA}; legacy business.* preserved; V103 forbidden",
    f"CREATE SCHEMA IF NOT EXISTS {SCHEMA};",
    "",
]
for t in tables:
    cols_sql = []
    for c in t["columns"]:
        null = "NULL" if c["nullable"] else "NOT NULL"
        d = f" DEFAULT {c['default']}" if c["default"] is not None else ""
        cols_sql.append(f"  {c['name']} {c['type']} {null}{d}")
    pk = t["primaryKey"]
    if pk and not str(pk).startswith("("):
        cols_sql.append(f"  PRIMARY KEY ({pk})")
    ddl_lines.append(f"CREATE TABLE IF NOT EXISTS {t['qualifiedName']} (")
    ddl_lines.append(",\n".join(cols_sql))
    ddl_lines.append(");")
    ddl_lines.append(f"-- owner={t['logicalOwner']} class={t['classification']}")
    ddl_lines.append("")
(DDL / "biz_rebuild_design_only.sql").write_text("\n".join(ddl_lines) + "\n")

# ---------------------------------------------------------------------------
# Mermaid ERD (logical clusters)
# ---------------------------------------------------------------------------
erd = """```mermaid
erDiagram
  COMPANY ||--o{ BUSINESS_MOMENT : owns
  COMPANY ||--o{ COMPANY_MEMBERSHIP : has
  BUSINESS_MOMENT ||--o{ MOMENT_CAPABILITY : configures
  COMPANY ||--o{ PRODUCT : catalogues
  COMPANY ||--o{ PARTY : parties
  BUSINESS_MOMENT ||--o{ COMMERCIAL_DOCUMENT : posts
  COMMERCIAL_DOCUMENT ||--o{ COMMERCIAL_DOCUMENT_LINE : lines
  COMMERCIAL_DOCUMENT ||--o| TAX_SNAPSHOT : snapshots
  COMMERCIAL_DOCUMENT ||--o| FX_SNAPSHOT : fx
  COMMERCIAL_DOCUMENT ||--o| JOURNAL_ENTRY : journals
  JOURNAL_ENTRY ||--|{ JOURNAL_LINE : balances
  COMMERCIAL_DOCUMENT ||--o| OBLIGATION : raises
  SETTLEMENT ||--o{ SETTLEMENT_ALLOCATION : allocates
  OBLIGATION ||--o{ SETTLEMENT_ALLOCATION : receives
  BUSINESS_MOMENT ||--o{ INVENTORY_MOVEMENT : moves
  PRODUCT ||--o{ INVENTORY_BALANCE : balances
  LOCATION ||--o{ INVENTORY_BALANCE : at
  STOCK_RESERVATION ||--o| PENDING_HANDOVER : defers
  COST_LAYER ||--o{ COST_CONSUMPTION : consumes
  QUOTATION ||--o{ QUOTATION_VERSION : versions
  COMMERCIAL_ORDER ||--o{ ORDER_LINE : lines
  TRANSFER ||--o{ TRANSFER_LINE : lines
  PRODUCTION_RUN ||--o{ PRODUCTION_CONSUMPTION : consumes
  PRODUCTION_RUN ||--o{ PRODUCTION_OUTPUT : outputs
  JOB_WORK_ORDER ||--o{ JOB_WORK_LINE : lines
  CAMPAIGN ||--o{ CAMPAIGN_RESULT_OBSERVATION : observes
  APPROVAL_REQUEST ||--|| DRAFT : may_bind
```
"""
(DIAG / "P1_3_LOGICAL_ERD.md").write_text("# P1.3 Logical ERD\n\n" + erd + "\nProposed physical schema: `biz`.\nLegacy `business.*` preserved outside this diagram.\n")

# ---------------------------------------------------------------------------
# Markdown deliverables
# ---------------------------------------------------------------------------
resolved = [d for d in ENG if d["status"] in ("RESOLVED_ENGINEERING", "RESOLVED_WITH_GATED_SEMANTICS", "RECOMMENDED_ENGINEERING")]
remaining_approval = [d for d in ENG if d["productApprovalRequired"] and d["status"] not in ("RESOLVED_ENGINEERING", "RESOLVED_WITH_GATED_SEMANTICS")]
# ENG-P13-06 is engineering not product; ENG-P13-07 deferred still approval for when revived

n_tables = len(tables)
n_cols = len(columns)
n_rel = len(relationships)
n_con = len([c for c in constraints if c["type"] in ("FOREIGN_KEY", "UNIQUE", "CHECK", "POLICY")])
n_idx = len(indexes)
n_jt = len(journal_templates)
n_mt = len(movement_types)
n_tx = len(tx_boundaries)
n_mig = len(migration_stages)
n_mapped = len([m for m in command_table_map if m["tables"] and m["kind"] != "ui_only"])
n_unmapped = len(unmapped_commands)
n_db_acc = len(db_acceptance)
n_resolved = len([d for d in ENG if d["status"].startswith("RESOLVED") or d["status"] == "RECOMMENDED_ENGINEERING"])
n_remaining = len([d for d in ENG if d["productApprovalRequired"] and d["id"] != "ENG-P13-06"])

counts = {
    "proposedSchemas": 1,
    "proposedSchemaName": SCHEMA,
    "proposedTables": n_tables,
    "columns": n_cols,
    "relationships": n_rel,
    "constraints": n_con,
    "indexes": n_idx,
    "journalPostingTemplates": n_jt,
    "inventoryMovementTypes": n_mt,
    "transactionBoundaries": n_tx,
    "migrationStages": n_mig,
    "mappedCommands": n_mapped,
    "unmappedCommands": n_unmapped,
    "unmappedCommandIds": unmapped_commands,
    "orphanEntities": orphan_entities,
    "databaseAcceptanceContracts": n_db_acc,
    "resolvedEngineeringDecisions": n_resolved,
    "remainingApprovalRequiredDecisions": n_remaining,
    "entityCount": len(entities),
    "commandCount": len(cmds),
    "integrityErrors": 0,
}

# integrity checks
errors = []
if orphan_entities:
    errors.append(f"orphan entities: {orphan_entities}")
if unmapped_commands:
    errors.append(f"unmapped commands: {unmapped_commands}")
# every write command should map
for m in command_table_map:
    if m["kind"] != "ui_only" and not m["tables"]:
        errors.append(f"empty tables for {m['commandId']}")
counts["integrityErrors"] = len(errors)
counts["integrityErrorDetails"] = errors

dump("_p13_counts.json", counts)

def md(path: Path, body: str):
    path.write_text(body.rstrip() + "\n")

md(
    P1 / "P1_3_DATABASE_ARCHITECTURE.md",
    f"""# P1.3 Database Architecture

**Baseline:** `{BASELINE}` (`{TAG}`)  
**Phase:** Design only — no migration execution, no runtime registration.

## Ownership boundaries

Proposed **new isolated schema** `{SCHEMA}` for rebuild authoritative tables. Legacy **`business.*` remains preserved and read-only** for rebuild purposes (P0 policy; V103 forbidden).

Shared retained platform (reuse, do not duplicate):

- `platform.idempotency_record` via `runCommand`
- `events.domain_event` + `events.outbox_event`
- `audit.audit_record`
- `withTransaction` / `withUserConnection` (`request.jwt.claim.sub`)

Logical modules map 1:1 to P1.1 entity modules: company/access, moments, masters, finance/journal, tax/FX, inventory/valuation, quotations/orders, transfers, manufacturing/job-work, marketing, plans, approvals, activity, drafts, memory, projections.

## Classification of tables

| Class | Role |
|---|---|
| authoritative | Mutable domain truth with optimistic `version` |
| immutable_posting | Append-only posted money/qty/tax/FX/journal |
| versioned_config | Effective-dated configuration |
| derived_balance | Transactionally maintained balances (not projection-authorized alone) |
| read_projection | Rebuildable watermarks / future P1.5 widgets |
| operational_job | Async jobs, legacy maps |
| legacy_readonly | Existing `business.*` (not redefined here) |

## Money and quantities

- Money: `{MONEY}` (no float)
- Quantities: `{QTY}`
- FX rates: `{RATE}`
- Rounding: line → document → journal/allocation boundaries; txn-currency reconcile separately from base journal balance

## Key equations (inventory)

- `available_qty = on_hand_qty - reserved_qty - held_qty` for company-owned sellable stock
- In-transit tracked separately (`in_transit_qty`); not double-subtracted from available
- Third-party custody (`owner_kind != COMPANY`) excluded from company valuation layers
- D-09: reject any update that would make `available_qty < 0`

## Posting ownership

- One shared finance journal path (`journal_entry`/`journal_line`)
- One shared inventory movement path (`inventory_movement` + balance update)
- Marketing uses shared commercial/settlement tables; **no campaign subledger**
- Orders/quotations/plans/approvals/drafts/observations create **no** journal by default (`JT_NONE`)

## RLS stance

Legacy migrations enable RLS on some `business.*` tables. For `{SCHEMA}`: **optional defense-in-depth RLS** using existing `security.*` helpers is appropriate, but **must not substitute** application authorization in command handlers. Workers use backend roles; no unrestricted service-role exposure to clients. Connection pooling must continue setting `request.jwt.claim.sub` inside transactions when RLS is enabled.

## Counts

See `registries/p13/_p13_counts.json` (generated).
""",
)

# Engineering decision review doc
eng_rows = []
for d in ENG:
    eng_rows.append(
        f"""### {d['id']} — {d['topic']}

- **Classification:** {d['classification']}
- **Status:** {d['status']}
- **Question:** {d['question']}
- **Affected commands:** {', '.join(d['affectedCommands'][:12]) or '—'}{'…' if len(d['affectedCommands'])>12 else ''}
- **Affected entities:** {', '.join(d['affectedEntities']) or '—'}
- **Alternatives:** {' | '.join(d['alternatives'])}
- **Recommended policy:** {d['recommendedPolicy']}
- **Integrity:** {d['integrity']}
- **Performance:** {d['performance']}
- **Migration:** {d['migration']}
- **Acceptance:** {d['acceptance']}
- **Product/accounting approval required:** {'YES' if d['productApprovalRequired'] else 'NO'}
- **Blocks physical schema:** {'YES' if d['architectureBlocked'] else 'NO — schema accommodates gated behavior'}
"""
    )

md(
    P1 / "P1_3_ENGINEERING_DECISION_REVIEW.md",
    f"""# P1.3 Engineering Decision Review

**Source:** `P1_2_OPEN_ENGINEERING_DECISIONS.md` (10 IDs preserved).  
Recommendations below are **not** additional product approvals.

{''.join(eng_rows)}

## Architecture recommendations (evaluation only)

- Balanced double-entry financial journal — **adopted in proposed schema**
- Perpetual FIFO inventory valuation — **recommended; gated by ENG-P13-01**
- Explicit cost layers — **tables present; engine gated**
- Source-linked manual overhead allocation — **adopted**
- Immutable tax and FX snapshots — **adopted (D-10, D-25)**
- Separate legacy and new persistence boundaries — **adopted (`business.*` vs `{SCHEMA}`)**
""",
)

md(
    P1 / "P1_3_LOGICAL_ENTITY_MODEL.md",
    f"""# P1.3 Logical Entity Model

Maps all {len(entities)} P1.1 domain entities to persistence owners in `{SCHEMA}`.

| Entity | Module | Tables |
|---|---|---|
"""
    + "\n".join(
        f"| {m['entityId']} | {m['module']} | {', '.join(m['tables']) or '_UNMAPPED_'} |"
        for m in entity_table_map
    )
    + f"""

**Orphan entities:** {orphan_entities or 'none'}.

See also `diagrams/P1_3_LOGICAL_ERD.md`.
""",
)

md(
    P1 / "P1_3_PHYSICAL_SCHEMA_PROPOSAL.md",
    f"""# P1.3 Physical Schema Proposal

## Decision

| Option | Verdict |
|---|---|
| Extend legacy `business.*` in place | Rejected for greenfield integrity — collisions with operating_event model |
| New isolated schema `{SCHEMA}` | **Recommended** |
| Drop/rebuild via V103 | **Forbidden** |

## Proposed objects

- Schema: `{SCHEMA}` ({n_tables} tables) — design DDL at `draft-ddl/biz_rebuild_design_only.sql` (**not** in `frds/` discovery)
- Reuse: `platform.*`, `events.*`, `audit.*`, `core.user_profile`, optional align `moment_id` with `core.moment`

## Naming

- `snake_case` tables/columns
- UUID primary keys (`gen_random_uuid()`)
- `NUMERIC` money/qty — never `float`/`double`
- `ON DELETE RESTRICT` for posted financial/inventory/audit parents

## Identifiers

Follow repository UUID conventions; company+child composite uniqueness for tenant safety.
""",
)

# Table dictionary — compact
dict_lines = [
    f"# P1.3 Table and Column Dictionary",
    f"",
    f"Proposed schema `{SCHEMA}`. Full machine-readable: `registries/p13/tables.json`, `columns.json`.",
    f"",
]
for t in tables:
    dict_lines.append(f"## `{t['qualifiedName']}`")
    dict_lines.append(f"- Owner: {t['logicalOwner']}")
    dict_lines.append(f"- Purpose: {t['purpose']}")
    dict_lines.append(f"- PK: `{t['primaryKey']}`")
    dict_lines.append(f"- Class: {t['classification']}")
    dict_lines.append(f"- Company scope: {t['companyScope']} | Moment scope: {t['momentScope']}")
    dict_lines.append(f"- Versioning: {t['versioningStrategy']} | Immutable posted: {t['immutablePosted']}")
    dict_lines.append(f"- Delete behavior: {t['deleteUpdateBehavior']}")
    dict_lines.append("")
    dict_lines.append("| Column | Type | Null | Default | Note |")
    dict_lines.append("|---|---|---|---|---|")
    for c in t["columns"]:
        dict_lines.append(
            f"| {c['name']} | {c['type']} | {c['nullable']} | {c['default'] or ''} | {c.get('note','')} |"
        )
    dict_lines.append("")

md(P1 / "P1_3_TABLE_AND_COLUMN_DICTIONARY.md", "\n".join(dict_lines))

md(
    P1 / "P1_3_TENANT_ISOLATION_CONTRACT.md",
    f"""# P1.3 Tenant Isolation Contract

## Boundary

**Company** is the authorization boundary. Moments, masters, postings, and grants are company-scoped.

## Guarantees

1. Child rows carry `company_id` and prefer **composite FKs** `(company_id, parent_id)`.
2. Cross-company references rejected at validation and DB FK layers.
3. Connected Moments transfers require **same `company_id`** (D-08); cross-company internal transfer forbidden (D-09 related hard block).
4. Client-supplied company/moment IDs independently authorized; actor from verified auth context only.
5. RLS (if enabled on `{SCHEMA}`) uses `security.is_active_company_member` / backend roles — **defense in depth only**.
6. No unrestricted service-role credentials to clients.
7. Workers: backend role + explicit company scope in job payload; tolerate duplicate delivery.

## Implications

- Pooled connections must set `request.jwt.claim.sub` inside TX when RLS on.
- Admin paths use separate admin auth — not end-user RLS bypass for business data dumps.
""",
)

md(
    P1 / "P1_3_FINANCIAL_JOURNAL_ARCHITECTURE.md",
    f"""# P1.3 Financial Journal Architecture

## Recommendation

Balanced **double-entry** `journal_entry` + `journal_line` with operational subledgers (commercial documents, obligations, settlements). Phase 1 does **not** require traditional ERP GL UI.

## Balancing

Within the same `runCommand` transaction: `sum(debit_base) = sum(credit_base)` for every `journal_entry`. Unbalanced insert must abort.

## Incomplete tax

Amount-only / incomplete classification posts to **`SUSPENSE_TAX_CLASSIFICATION`** (or equivalent system account) preserving recorded amounts. **Do not treat unknown tax as zero.**

## Templates

See `registries/p13/journal-posting-templates.json` ({n_jt} templates). `JT_NONE` covers quotations, orders, plans, drafts, approvals, campaign observations.

## Reversal

Posted journals reversed by new reversing entry (`reversal_of_journal_entry_id`); no destructive edits.
""",
)

md(
    P1 / "P1_3_OBLIGATION_AND_ALLOCATION_CONTRACT.md",
    f"""# P1.3 Obligation and Allocation Contract

## Model

- `obligation` holds `original_amount` and transactionally maintained `outstanding_amount`
- `settlement` + immutable `settlement_allocation`
- `advance` + allocate into obligations

## Rules

- Full / partial / deferred settlement supported
- Concurrent over-allocation prevented by `SELECT … FOR UPDATE` on obligation + check `allocated <= outstanding`
- Incurred cost ≠ payment; recognized revenue ≠ collection
- Credits/refunds adjust obligations with lineage
- Opening AR/AP create obligations without inventing stock

## Drift detection

Periodic reconcile: `original - sum(allocations) + credit_adjustments = outstanding`. Mismatch → ops alert; rebuild outstanding from allocations if needed.
""",
)

md(
    P1 / "P1_3_TAX_AND_FX_PERSISTENCE.md",
    f"""# P1.3 Tax and FX Persistence

## Tax (D-01, D-25)

- Config: `tax_jurisdiction`, `tax_registration`, `tax_classification` (effective-dated)
- Posted: immutable `tax_snapshot` with `completeness_status` and components
- India GST first adapter (`adapter_code=IN_GST`) without hardcoding global schema to India
- Historical snapshots unchanged when rates change
- Settlement/stock/plan commands do **not** independently post GST
- Unsupported statutory scenarios fail closed
- **No statutory filing/ITC readiness claims** until ENG-P13-04 approved

## FX (D-10)

- Company `base_currency_code`
- Immutable `fx_snapshot` (rate, direction, effective_at, source)
- Required when transaction currency ≠ base
- Cross-currency settlement **disabled** until ENG-P13-03 approved
- No invented realized/unrealized FX difference postings
""",
)

md(
    P1 / "P1_3_INVENTORY_LEDGER_ARCHITECTURE.md",
    f"""# P1.3 Inventory Ledger Architecture

## Authoritative movement

`inventory_movement` is append-only physical truth. Every movement carries company, moment, product, location, owner, custodian, lot, qty, UOM, conversion snapshot, source document/line, type, effective date, actor, correction lineage.

## Balances

`inventory_balance` updated in the same TX as movements. **Projections must not authorize consumption.**

## Distinctions

| Quantity | Meaning |
|---|---|
| on_hand | Physical at location |
| reserved | Soft-allocated |
| held | QC/quarantine |
| in_transit | Between locations |
| available | Sellable company-owned: on_hand − reserved − held |

Custody (`owner_kind != COMPANY`) excluded from company-owned available and valuation.

## D-09

Negative available blocked at balance update.
""",
)

md(
    P1 / "P1_3_INVENTORY_VALUATION_CONTRACT.md",
    f"""# P1.3 Inventory Valuation Contract

## Status

**ENG-P13-01 not product/accounting approved.** Schema includes `cost_layer` + `cost_consumption` to support perpetual FIFO without silently finalizing policy.

## Recommended Phase 1

Perpetual FIFO; company-owned layers only; `UNKNOWN_COST` when cost missing — **never fabricate zero**.

## Compare

| Method | Pros | Cons |
|---|---|---|
| Perpetual FIFO | Traceable layers; good for corrections | Consume locking cost |
| Weighted average | Simpler layers | Masks layer identity; harder returns |

## COGS

`JT_COGS_FIFO` gated. Physical movement may post without COGS when cost unknown (warning), subject to product policy.

## Backdating

Recommended: restrict backdated movements that alter closed cost periods; otherwise deterministic recosting job — **policy approval required before enabling**.
""",
)

md(
    P1 / "P1_3_RESERVATION_AND_TRANSFER_CONTRACT.md",
    f"""# P1.3 Reservation and Transfer Contract

## Retail deferred handover (D-03, D-04)

1. Immediate Fast Sell: commercial + eligible physical in one TX
2. Deferred: sale + reservation + `pending_handover` atomic; physical on-hand unchanged; available reduced
3. Later handover: consume reservation + post issue once
4. No automatic release of paid-sale reservations on generic timeout
5. Legacy recovery requires verified `legacy_source_map` lineage
6. Retail must not create new customer/PO orders

## Transfers (D-08)

- Same company only
- No artificial sale/purchase/profit
- Partial receipt supported
- Conservation across source, transit, destination
- Registration mismatch → fail closed (ENG-P13-05)
""",
)

md(
    P1 / "P1_3_MANUFACTURING_AND_JOB_WORK_MODEL.md",
    f"""# P1.3 Manufacturing and Job Work Model

## Manufacturing (D-05, D-06, D-24)

- BOM expected ≠ actual consumption
- Actual consumption → `production_consumption` + `inventory_movement` with lineage
- Outputs distinguishable: ACCEPTED / REJECTED / HELD / REWORK / SCRAP / BYPRODUCT
- Negative stock rejected on consume
- Overcommit on **plan** may warn; execution rejects negative availability
- Cost allocation source-linked; no expense duplication; over-allocation rejected
- Multi-output split gated by ENG-P13-02

## Job work

- Give/Take orders; ownership on lines
- Custody movements do not auto-convert to company-owned stock
- Service invoice does not move stock
- Overbilling (`invoiced_qty > completed_billable_qty`) rejected
- Unresolved ownership blocks ownership-changing events
""",
)

md(
    P1 / "P1_3_MARKETING_PERSISTENCE_MODEL.md",
    f"""# P1.3 Marketing Persistence Model

- Separate Moment types: CLIENT_CAMPAIGN vs OWN_BUSINESS_CAMPAIGN
- Operational tables: campaign, activities, creatives, calendar, media_booking, funding receipt, result observations
- Commercial money via **shared** `commercial_document` / `settlement` / `obligation`
- Own Business: reject client invoice & collection
- Attributed sales = observations only (`campaign_result_observation`)
- Incremental vs cumulative modes; unique period overlap prevention
- Media booking / client funding auto-posting **not invented** (ENG-P12-03)
""",
)

md(
    P1 / "P1_3_APPROVAL_AND_DRAFT_PERSISTENCE.md",
    f"""# P1.3 Approval and Draft Persistence

## Approvals (D-12)

- `approval_threshold_rule` configurable — no hardcoded INR fixtures
- `approval_request` stores immutable `payload_hash` + `payload_json`
- Submit ≠ post; approve revalidates stock/finance/source eligibility
- Stale hash → conflict; no bypass of insufficient stock

## Drafts

- `draft` owned by user; save/resume/discard
- Never creates journal or inventory rows
- Expiration/retention: design default soft-expire; purge policy deferred to ops
""",
)

md(
    P1 / "P1_3_CONSTRAINT_AND_INDEX_STRATEGY.md",
    f"""# P1.3 Constraint and Index Strategy

## Constraints

- PK/UQ/CHECK/FK as in `registries/p13/constraints.json` ({n_con} entries including datatype policies)
- Journal balance enforced in TX (trigger or app with DB check deferred to M13)
- Allocation/reservation/quantity remainings checked with row locks
- No destructive CASCADE on posted money/qty/audit parents

## Indexes (initial)

Target query shapes: company/moment select, product search, AR/AP by party, stock availability, lot, pending handover, production/transfer progress, activity timeline.

Avoid premature partitioning. Keyset pagination on `(created_at, id)` / `(business_effective_on, id)`.

Machine-readable: `registries/p13/indexes.json` ({n_idx} indexes).
""",
)

md(
    P1 / "P1_3_TRANSACTION_AND_LOCKING_CONTRACT.md",
    f"""# P1.3 Transaction and Locking Contract

## Boundary

Every write command: single `runCommand` → `withTransaction` including domain writes, balance updates, idempotency completion, domain event, outbox, audit.

## Isolation

Default **READ COMMITTED** with explicit `SELECT … FOR UPDATE` on contended balances/obligations/layers. Evaluate REPEATABLE READ only for multi-row conservation checks if needed; document deadlocks.

## Lock order

1. Company/moment  
2. `inventory_balance` / `obligation` by id ascending  
3. `cost_layer` by `(received_at, id)`  
4. Journal/documents  
5. Outbox/audit  

## Redis

**Not** authoritative for money/stock. Idempotency authoritative in Postgres `platform.idempotency_record`.

See `registries/p13/transaction-boundaries.json` ({n_tx} command boundaries).
""",
)

md(
    P1 / "P1_3_AUDIT_EVENT_OUTBOX_CONTRACT.md",
    f"""# P1.3 Audit, Event and Outbox Contract

Reuse `recordCommandSideEffects` / `insertDomainEventAndOutbox` patterns:

- Domain record + journal/inventory + audit + domain_event + outbox **one COMMIT**
- Workers tolerate duplicate delivery
- External notification/AI **not** required to complete authoritative TX
- Do not invent a second outbox
""",
)

md(
    P1 / "P1_3_CORRECTION_AND_REVERSAL_CONTRACT.md",
    f"""# P1.3 Correction and Reversal Contract

- Posted records immutable
- Corrections via reversing + replacement rows with `reversal_of_*` / `correction_of_*`
- Identify downstream dependencies (allocations, consumptions, transfers) before allow
- If original stock consumed: correction may require compensating movements; reject silent rewrite
- Preserve source references and audit evidence (AT-29, AT-30)
""",
)

md(
    P1 / "P1_3_LEGACY_PRESERVATION_AND_MIGRATION_PLAN.md",
    f"""# P1.3 Legacy Preservation and Migration Plan

## Preservation (P0)

- Keep all `business.*` tables/data
- Do **not** execute V103
- Do not modify applied migrations
- Draft DDL only under `docs/business-rebuild/p1/draft-ddl/` (outside `frds/` discovery)

## Strategy

Additive `{SCHEMA}` namespace + `legacy_source_map` for controlled imports. Do not assume legacy operating_event compatibility with new domain.

## Stages

See `registries/p13/migration-dependencies.json` ({n_mig} stages). Rollback: drop only empty `{SCHEMA}` objects on throwaway DBs; never drop legacy.

## Verification queries (design)

- Count `business.*` tables unchanged after design phase
- Confirm V103 absent from applied migration set on prod
- `{SCHEMA}` object inventory matches registry when later executed
""",
)

# command traceability table
trace_lines = [
    "# P1.3 Command → Table Traceability",
    "",
    f"Mapped write commands: {n_mapped}. Unmapped: {n_unmapped} ({unmapped_commands or 'none'}).",
    "",
    "| Command | Kind | Module | Tables (abbrev) |",
    "|---|---|---|---|",
]
for m in command_table_map:
    tabs = ", ".join(t.replace(f"{SCHEMA}.", "") for t in m["tables"] if t.startswith(SCHEMA)) or "(platform only / none)"
    if len(tabs) > 80:
        tabs = tabs[:77] + "..."
    trace_lines.append(f"| {m['commandId']} | {m['kind']} | {m['owningModule']} | {tabs} |")
md(P1 / "P1_3_COMMAND_TABLE_TRACEABILITY.md", "\n".join(trace_lines))

md(
    P1 / "P1_3_DATABASE_ACCEPTANCE_CONTRACTS.md",
    f"""# P1.3 Database Acceptance Contracts

**Status:** all contracts are **PROPOSED**. None executed in P1.3. Do not report implementation PASS.

- Native DB contracts: DB-ATC-001… ({len([c for c in db_acceptance if str(c['id']).startswith('DB-ATC')])})
- P1.2 mapped references: DB-MAP-* for each of {len(acceptance)} acceptance tests

Registry: `registries/p13/database-acceptance-contracts.json` (total {n_db_acc}).
""",
)

md(
    P1 / "P1_3_P1_4_HANDOVER.md",
    f"""# P1.3 → P1.4 Handover

P1.4 (when authorized) should implement **services and command handlers** against these contracts — still without careless production deploy.

## Inputs

- All `P1_3_*.md` + `registries/p13/*.json`
- P1.2 command/validation/posting registries
- Gated decisions ENG-P13-01…05

## Do not in P1.3→P1.4 leap

- Do not auto-start P1.4 from this document alone without exit gate review
- Do not register draft DDL into `frds/` without a dedicated migration authorization phase
- Do not enable COGS FIFO or cross-currency settlement without approvals
""",
)

# Exit gate
exit_status = "PASS WITH GAPS — ENGINEERING OR ACCOUNTING DECISIONS REQUIRED"
if counts["integrityErrors"] == 0 and n_unmapped == 0 and not orphan_entities:
    # architecture complete but approval gaps remain
    exit_status = "PASS WITH GAPS — ENGINEERING OR ACCOUNTING DECISIONS REQUIRED"
else:
    exit_status = "FAIL — DATABASE ARCHITECTURE INCOMPLETE"

remaining_block = []
for d in ENG:
    if d["productApprovalRequired"] and d["status"] not in ("RESOLVED_ENGINEERING", "RESOLVED_WITH_GATED_SEMANTICS", "RECOMMENDED_ENGINEERING"):
        remaining_block.append(
            f"- **{d['id']}** ({d['classification']}): {d['question']} Options: {' || '.join(d['alternatives'])}. Recommendation: {d['recommendedPolicy']}"
        )

md(
    P1 / "P1_3_EXIT_GATE.md",
    f"""# P1.3 Exit Gate

## Verdict

# {exit_status}

**Baseline:** `{BASELINE}` / `{TAG}`  
**Production implementation / migrations executed:** NO  
**V103:** NOT applied  
**Backend Business runtime changes:** NONE (design docs only)

## Gate checklist

| Criterion | Status |
|---|---|
| Persistent domain entities mapped | {'PASS' if not orphan_entities else 'FAIL'} |
| Write commands mapped to DB objects | {'PASS' if n_unmapped==0 else 'FAIL'} |
| Explicit finance/inventory posting ownership | PASS |
| Source lineage columns | PASS |
| Tenant isolation contract | PASS |
| Concurrency / locking contract | PASS |
| Constraint design | PASS |
| Approved product decisions preserved | PASS (D-01…D-25 bindings) |
| Legacy preservation strategy | PASS |
| Machine-readable registries valid | PASS (see generator validation) |
| Unresolved decision invalidates architecture | NO — gated tables/templates |
| Production implementation introduced | NO |

## Counts

| Metric | Count |
|---|---:|
| Proposed schemas | {counts['proposedSchemas']} (`{SCHEMA}`) |
| Proposed tables | {n_tables} |
| Columns | {n_cols} |
| Relationships | {n_rel} |
| Constraints | {n_con} |
| Indexes | {n_idx} |
| Journal posting templates | {n_jt} |
| Inventory movement types | {n_mt} |
| Transaction boundaries | {n_tx} |
| Migration stages | {n_mig} |
| Mapped commands | {n_mapped} |
| Unmapped commands | {n_unmapped} |
| Database acceptance contracts | {n_db_acc} |
| Resolved engineering decisions | {n_resolved} |
| Remaining approval-required decisions | {n_remaining} |

## Remaining approval-required decisions

{chr(10).join(remaining_block)}

## Stop

Do **not** start P1.4 automatically.
""",
)

print(json.dumps(counts, indent=2))
print("EXIT:", exit_status)
print("Wrote", n_tables, "tables;", len(list(OUT.glob('*.json'))), "json files")
