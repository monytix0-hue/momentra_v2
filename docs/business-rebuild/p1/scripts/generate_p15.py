#!/usr/bin/env python3
"""P1.5 design-only intelligence, widgets, metrics, attention, memory contracts."""
from __future__ import annotations
import json
from collections import Counter, defaultdict
from pathlib import Path

P1 = Path(__file__).resolve().parents[1]
REG, P14, OUT = P1 / "registries", P1 / "registries/p14", P1 / "registries/p15"
P15A_LOCK = OUT / "open-engineering-decisions.json"
OUT.mkdir(parents=True, exist_ok=True)
BASELINE = "7063dff8671734c70dfd16009b26a46626e46e36"
TAG = "business-rebuild-p0-complete"
ENS = "biz.v1"
MT = ["TRADING_DISTRIBUTION", "MANUFACTURING", "RETAIL_STORE", "CLIENT_CAMPAIGN", "OWN_BUSINESS_CAMPAIGN"]
MT_OP = ["TRADING_DISTRIBUTION", "MANUFACTURING", "RETAIL_STORE"]
MT_MKT = ["CLIENT_CAMPAIGN", "OWN_BUSINESS_CAMPAIGN"]
MT_CLIENT = ["CLIENT_CAMPAIGN"]
MT_OWN = ["OWN_BUSINESS_CAMPAIGN"]
MT_MFG = ["MANUFACTURING"]
MT_TD = ["TRADING_DISTRIBUTION", "MANUFACTURING"]

METRICS: list[dict] = []


def dump(n, o):
    (OUT / n).write_text(json.dumps(o, indent=2) + "\n")

def md(n, b):
    (P1 / n).write_text(b.rstrip() + "\n")

queries = json.loads((P14 / "query-registry.json").read_text())["queries"]
events = json.loads((P14 / "event-registry.json").read_text())["events"]
proj_inv_rules = json.loads((P14 / "projection-invalidation-map.json").read_text())["rules"]
p14_open = json.loads((P14 / "open-engineering-decisions.json").read_text())["decisions"]
product_decisions = json.loads((REG / "product-decisions.json").read_text())["decisions"]
surf_map = json.loads((REG / "surface-command-map.json").read_text())["mappings"]
READS = [s for s in surf_map if s["classification"] == "read_only"]
q_by_surface = {q["surfaceId"]: q for q in queries}


def M(mid, name, cat, vtype, moments, **kw):
    return {
        "metricId": mid,
        "name": name,
        "category": cat,
        "valueType": vtype,
        "momentTypes": moments,
        "businessDefinition": kw.get("defn", name),
        "unit": kw.get("unit", "INR" if vtype == "money" else "count" if vtype in ("integer", "count") else "ratio" if vtype == "ratio" else "quantity" if vtype == "quantity" else "none"),
        "currencyBasis": kw.get("currencyBasis", "per_D10_immutable_fx"),
        "aggregationMethod": kw.get("agg", "sum" if vtype in ("money", "integer", "quantity") else "last"),
        "eligibleStates": kw.get("states", ["posted", "committed"]),
        "nullBehavior": "typed_null_not_zero",
        "zeroBehavior": "explicit_zero_only_with_evidence",
        "roundingPolicy": "half_up_2dp_for_money",
        "comparisonEligible": kw.get("compare", vtype in ("money", "integer", "quantity", "ratio")),
        "correctionBehavior": "include_reversals_net_of_original",
        "permissionRequirement": kw.get("perm", "finance_read" if cat == "finance" else "moment_read"),
        "capabilitiesRequired": kw.get("caps", []),
        "productDecisionIds": kw.get("pd", []),
        "engineeringDecisionIds": kw.get("ed", []),
        "inclusionPredicates": kw.get("incl", []),
        "exclusionPredicates": kw.get("excl", ["draft", "void_pending_approval"]),
        "projectionDependencies": kw.get("proj", []),
        "eventInvalidationFamilies": kw.get("evfam", []),
        "completenessKeys": kw.get("comp", []),
        "sourceEntities": kw.get("src", []),
        "acceptanceContractIds": kw.get("atc", []),
    }


def add(*rows):
    METRICS.extend(rows)


# --- Financial (revenue ≠ collections; incomplete tax explicit) ---
FIN_BASE = [
    ("FIN-GROSS-SALES", "Gross sales", "money", MT_OP, {"defn": "Committed sale invoice gross before returns/discounts", "proj": ["business.finance"], "evfam": ["finance"], "incl": ["sale_posted"], "src": ["biz.sale_line"]}),
    ("FIN-NET-SALES", "Net sales", "money", MT_OP, {"defn": "Gross sales minus recorded returns and discounts", "proj": ["business.finance"], "evfam": ["finance"]}),
    ("FIN-SALES-RETURNS", "Recorded sales returns", "money", MT_OP, {"proj": ["business.finance"], "evfam": ["finance"]}),
    ("FIN-DISCOUNTS", "Discounts", "money", MT_OP, {"proj": ["business.finance"], "evfam": ["finance"]}),
    ("FIN-PURCHASES", "Purchases", "money", MT_OP, {"defn": "Committed purchase obligation; not payment", "proj": ["business.finance"], "evfam": ["finance"], "pd": ["D-15"]}),
    ("FIN-PURCHASE-RETURNS", "Purchase returns", "money", MT_OP, {"proj": ["business.finance"], "evfam": ["finance"]}),
    ("FIN-OPERATING-EXPENSE", "Operating expenses", "money", MT_OP, {"proj": ["business.finance"], "evfam": ["finance"]}),
    ("FIN-DIRECT-COST", "Direct costs", "money", MT_MFG, {"proj": ["business.finance"], "evfam": ["finance", "mfg"], "pd": ["D-05"]}),
    ("FIN-OVERHEAD-ALLOC", "Allocated overhead", "money", MT_MFG, {"proj": ["business.finance"], "evfam": ["finance", "mfg"], "comp": ["incomplete_production_allocation"]}),
    ("FIN-COLLECTIONS", "Collections", "money", MT_OP, {"defn": "Cash/collected against AR; not revenue", "proj": ["biz.cash", "biz.ar_ap"], "evfam": ["finance"]}),
    ("FIN-PAYMENTS", "Payments", "money", MT_OP, {"defn": "Cash paid against AP; not purchase recognition", "proj": ["biz.cash", "biz.ar_ap"], "evfam": ["finance"]}),
    ("FIN-OUTSTANDING-AR", "Outstanding receivables", "money", MT_OP, {"proj": ["biz.ar_ap"], "evfam": ["finance"]}),
    ("FIN-OUTSTANDING-AP", "Outstanding payables", "money", MT_OP, {"proj": ["biz.ar_ap"], "evfam": ["finance"]}),
    ("FIN-OVERDUE-AR", "Overdue receivables", "money", MT_OP, {"proj": ["biz.ar_ap"], "evfam": ["finance"]}),
    ("FIN-OVERDUE-AP", "Overdue payables", "money", MT_OP, {"proj": ["biz.ar_ap"], "evfam": ["finance"]}),
    ("FIN-ADVANCES", "Advances", "money", MT_OP, {"proj": ["biz.cash"], "evfam": ["finance"]}),
    ("FIN-UNALLOC-PAY", "Unallocated payments", "money", MT_OP, {"proj": ["biz.cash"], "evfam": ["finance"]}),
    ("FIN-CASH-IN", "Recorded cash inflows", "money", MT_OP, {"proj": ["biz.cash"], "evfam": ["finance"]}),
    ("FIN-CASH-OUT", "Recorded cash outflows", "money", MT_OP, {"proj": ["biz.cash"], "evfam": ["finance"]}),
    ("FIN-COGS", "Cost of goods sold", "money", MT_OP, {"comp": ["unknown_acquisition_cost"], "proj": ["business.finance"], "evfam": ["finance", "inventory"], "pd": ["D-05"], "ed": ["ENG-P15-03"]}),
    ("FIN-GROSS-PROFIT", "Gross profit", "money", MT_OP, {"defn": "Net sales minus complete COGS only", "comp": ["unknown_acquisition_cost", "incomplete_cogs"], "proj": ["business.finance"]}),
    ("FIN-GROSS-MARGIN", "Gross margin", "ratio", MT_OP, {"comp": ["unknown_acquisition_cost", "incomplete_cogs"]}),
    ("FIN-OPERATING-CONTRIB", "Operating contribution", "money", MT_OP, {"defn": "Operating view; not statutory net profit", "proj": ["business.finance"]}),
    ("FIN-BUDGET-UTIL", "Budget utilization", "ratio", MT, {"proj": ["business.pulse"], "evfam": ["planning"]}),
    ("FIN-TARGET-PROGRESS", "Financial target progress", "ratio", MT, {"proj": ["business.pulse"], "evfam": ["planning"]}),
    ("FIN-OUTPUT-TAX", "Recorded output tax", "money", MT_OP, {"proj": ["business.finance"], "evfam": ["finance"], "ed": ["REL-STAT-01"]}),
    ("FIN-INPUT-TAX", "Recorded input tax", "money", MT_OP, {"proj": ["business.finance"], "evfam": ["finance"], "ed": ["REL-STAT-01"]}),
    ("FIN-TAX-INCOMPLETE", "Incomplete tax coverage", "count", MT_OP, {"vtype": "count", "comp": ["missing_tax_classification"], "proj": ["business.finance"]}),
    ("FIN-CLIENT-INVOICE", "Client invoice value", "money", MT_CLIENT, {"proj": ["biz.ar_ap"], "evfam": ["finance"]}),
    ("FIN-CLIENT-COLLECT", "Client collections", "money", MT_CLIENT, {"proj": ["biz.cash"], "evfam": ["finance"]}),
    ("FIN-CLIENT-DUE", "Outstanding client dues", "money", MT_CLIENT, {"proj": ["biz.ar_ap"], "evfam": ["finance"]}),
]
for mid, name, vtype, mts, kw in FIN_BASE:
    kw = dict(kw)
    if "vtype" in kw:
        vtype = kw.pop("vtype")
    add(M(mid, name, "finance", vtype, mts, **kw))

# --- Inventory (custody ≠ owned valuation) ---
INV_SPECS = [
    ("INV-ONHAND-OWNED", "Owned on-hand stock", "quantity", MT_OP, {"defn": "Company-owned quantity on hand", "excl": ["third_party_custody"], "proj": ["biz.inventory_availability"], "evfam": ["inventory"]}),
    ("INV-AVAILABLE", "Available stock", "quantity", MT_OP, {"proj": ["biz.inventory_availability"], "evfam": ["inventory"]}),
    ("INV-RESERVED", "Reserved stock", "quantity", MT_OP, {"proj": ["biz.inventory_availability"], "evfam": ["inventory"], "pd": ["D-04"]}),
    ("INV-IN-TRANSIT", "In-transit stock", "quantity", MT_OP, {"proj": ["biz.inventory_availability", "biz.transfer_progress"], "evfam": ["inventory", "transfer"]}),
    ("INV-CUSTODY-3P", "Third-party custody stock", "quantity", MT_OP, {"defn": "Custody only; excluded from owned valuation", "pd": ["D-02"], "proj": ["biz.inventory_availability"]}),
    ("INV-CUSTODY-CUSTOMER", "Customer-owned stock", "quantity", MT_OP, {"pd": ["D-02"]}),
    ("INV-CUSTODY-SUPPLIER", "Supplier-owned stock", "quantity", MT_OP, {"pd": ["D-02"]}),
    ("INV-PENDING-RECEIPT", "Pending receipt", "quantity", MT_OP, {"proj": ["biz.order_progress"]}),
    ("INV-PENDING-DISPATCH", "Pending dispatch", "quantity", MT_OP, {"proj": ["biz.order_progress"]}),
    ("INV-PENDING-HANDOVER", "Pending handover", "quantity", MT_OP + ["RETAIL_STORE"], {"proj": ["biz.pending_handover"], "evfam": ["inventory"], "pd": ["D-04"]}),
    ("INV-LOW-STOCK", "Low-stock products", "count", MT_OP, {"vtype": "count", "proj": ["biz.inventory_availability"]}),
    ("INV-OUT-OF-STOCK", "Out-of-stock products", "count", MT_OP, {"vtype": "count"}),
    ("INV-VALUATION", "Inventory valuation", "money", MT_OP, {"comp": ["unknown_acquisition_cost"], "excl": ["third_party_custody"]}),
    ("INV-KNOWN-COST", "Known-cost inventory value", "money", MT_OP),
    ("INV-UNKNOWN-COST", "Unknown-cost inventory", "money", MT_OP, {"defn": "Explicit unknown; never coerced to zero", "comp": ["unknown_acquisition_cost"], "ed": ["ENG-P15-02"]}),
    ("INV-MOVEMENT-SUM", "Stock movement summary", "quantity", MT_OP),
    ("INV-ADJUST-SUM", "Stock adjustment summary", "quantity", MT_OP),
    ("INV-TURNOVER", "Stock turnover", "ratio", MT_OP, {"compare": True}),
    ("INV-AGEING-DAYS", "Inventory ageing", "integer", MT_OP, {"vtype": "integer"}),
]
for row in INV_SPECS:
    mid, name, vtype, mts, kw = (*row, {})[:5]
    kw = dict(kw)
    if "vtype" in kw:
        vtype = kw.pop("vtype")
    add(M(mid, name, "inventory", vtype, mts, **kw))

# --- Orders / fulfilment ---
ORD_SPECS = [
    ("ORD-QUOTE-COUNT", "Quotation count", "count", MT_TD, {}),
    ("ORD-QUOTE-VALUE", "Quotation value", "money", MT_TD, {}),
    ("ORD-QUOTE-CONV-ELIG", "Eligible quotation conversion", "count", MT_TD, {}),
    ("ORD-ORDER-COUNT", "Order count", "count", MT_TD, {"pd": ["D-17"]}),
    ("ORD-ORDER-VALUE", "Order value", "money", MT_TD, {"pd": ["D-17"]}),
    ("ORD-CONFIRMED-QTY", "Confirmed order quantity", "quantity", MT_TD, {}),
    ("ORD-INVOICED-QTY", "Invoiced quantity", "quantity", MT_TD, {}),
    ("ORD-INVOICED-VAL", "Invoiced value", "money", MT_TD, {}),
    ("ORD-DISPATCHED-QTY", "Dispatched quantity", "quantity", MT_TD, {}),
    ("ORD-DELIVERED-QTY", "Delivered quantity", "quantity", MT_TD, {}),
    ("ORD-RECEIVED-QTY", "Received quantity", "quantity", MT_TD, {}),
    ("ORD-PENDING-FULFIL", "Pending fulfilment", "quantity", MT_TD, {}),
    ("ORD-CANCELLED-QTY", "Cancelled quantity", "quantity", MT_TD, {}),
    ("ORD-RETURNED-QTY", "Returned quantity", "quantity", MT_TD, {}),
    ("ORD-OVERDUE-FULFIL", "Overdue fulfilment", "count", MT_TD, {"vtype": "count"}),
    ("ORD-COMPLETION", "Order completion", "ratio", MT_TD, {}),
    ("ORD-PARTIAL-CONV", "Partial quotation conversion", "ratio", MT_TD, {}),
    ("ORD-LEGACY-RECOVERY", "Legacy source-linked recovery", "count", ["RETAIL_STORE"], {"pd": ["D-03"], "vtype": "count"}),
]
for mid, name, vtype, mts, kw in ORD_SPECS:
    kw = dict(kw)
    if "vtype" in kw:
        vtype = kw.pop("vtype")
    add(M(mid, name, "orders", vtype, mts, **{"proj": ["biz.order_progress"], "evfam": ["orders"], **kw}))

# --- Manufacturing / job work ---
MFG_SPECS = [
    ("MFG-PROD-TARGET", "Production target", "quantity", MT_MFG, {"proj": ["biz.production_progress"]}),
    ("MFG-PLANNED-OUTPUT", "Planned output", "quantity", MT_MFG, {}),
    ("MFG-ACTUAL-OUTPUT", "Actual output", "quantity", MT_MFG, {}),
    ("MFG-PROD-COMPLETION", "Production completion", "ratio", MT_MFG, {}),
    ("MFG-ACTIVE-BATCHES", "Active batches", "count", MT_MFG, {"vtype": "count"}),
    ("MFG-COMPLETE-BATCHES", "Completed batches", "count", MT_MFG, {"vtype": "count"}),
    ("MFG-DELAYED-BATCHES", "Delayed batches", "count", MT_MFG, {"vtype": "count"}),
    ("MFG-MAT-AVAIL", "Material availability", "quantity", MT_MFG, {}),
    ("MFG-MAT-REQ", "Material requirement", "quantity", MT_MFG, {}),
    ("MFG-MAT-CONSUMED", "Material consumption", "quantity", MT_MFG, {}),
    ("MFG-MAT-SHORT", "Material shortage", "quantity", MT_MFG, {}),
    ("MFG-YIELD", "Output yield", "ratio", MT_MFG, {"defn": "Only when UOM conversion meaningful"}),
    ("MFG-SCRAP-RECOVER", "Recoverable scrap", "quantity", MT_MFG, {}),
    ("MFG-BYPRODUCT", "By-product output", "quantity", MT_MFG, {}),
    ("MFG-QC-PASS", "QC pass quantity", "quantity", MT_MFG, {}),
    ("MFG-QC-REJECT", "QC reject quantity", "quantity", MT_MFG, {}),
    ("MFG-QC-HOLD", "QC hold quantity", "quantity", MT_MFG, {}),
    ("MFG-REWORK", "Rework quantity", "quantity", MT_MFG, {}),
    ("MFG-PACK-PROGRESS", "Packaging progress", "ratio", MT_MFG, {}),
    ("MFG-FG-AVAIL", "Finished goods availability", "quantity", MT_MFG, {}),
    ("MFG-DIRECT-MAT-COST", "Direct material cost", "money", MT_MFG, {"pd": ["D-05"]}),
    ("MFG-DIRECT-PROD-COST", "Direct production cost", "money", MT_MFG, {}),
    ("MFG-OVERHEAD-ALLOC", "Manual overhead allocation", "money", MT_MFG, {"comp": ["incomplete_production_allocation"]}),
    ("MFG-BATCH-COST", "Batch cost", "money", MT_MFG, {"comp": ["incomplete_production_allocation"], "ed": ["ENG-P15-03"]}),
    ("MFG-UNIT-COST", "Product unit cost", "money", MT_MFG, {}),
    ("MFG-COST-COMPLETE", "Cost allocation completeness", "ratio", MT_MFG, {}),
    ("MFG-GROSS-CONTRIB", "Manufacturing gross contribution", "money", MT_MFG, {"comp": ["incomplete_cogs"]}),
    ("MFG-JW-COMMIT", "Job-work commitments", "count", MT_MFG, {"vtype": "count"}),
    ("MFG-JW-DISPATCH", "Job-work dispatch", "quantity", MT_MFG, {}),
    ("MFG-JW-RECEIPT", "Job-work receipt", "quantity", MT_MFG, {}),
    ("MFG-JW-DELAY", "Job-work delays", "count", MT_MFG, {"vtype": "count"}),
    ("MFG-CUST-OWNED-MAT", "Customer-owned material", "quantity", MT_MFG, {}),
    ("MFG-CO-OWNED-MAT", "Company-owned material", "quantity", MT_MFG, {}),
]
for row in MFG_SPECS:
    mid, name, vtype, mts, kw = (*row, {})[:5]
    kw = dict(kw)
    if "vtype" in kw:
        vtype = kw.pop("vtype")
    add(M(mid, name, "manufacturing", vtype, mts, **{"proj": ["biz.production_progress", "biz.jobwork_progress"], "evfam": ["mfg", "jobwork"], **kw}))

# --- Retail ---
RTL_SPECS = [
    ("RTL-DAILY-SALES", "Daily sales", "money", ["RETAIL_STORE"], {"pd": ["D-01", "D-04"]}),
    ("RTL-TXN-COUNT", "Transaction count", "count", ["RETAIL_STORE"], {"vtype": "count"}),
    ("RTL-ATV", "Average transaction value", "money", ["RETAIL_STORE"], {}),
    ("RTL-SALES-CATEGORY", "Sales by category", "money", ["RETAIL_STORE"], {"defn": "Requires itemized lines; amount-only excluded from product qty"}),
    ("RTL-SALES-SUBCAT", "Sales by subcategory", "money", ["RETAIL_STORE"], {}),
    ("RTL-SALES-PRODUCT", "Sales by product", "money", ["RETAIL_STORE"], {"pd": ["D-01"]}),
    ("RTL-SALES-PAYMETHOD", "Sales by payment method", "money", ["RETAIL_STORE"], {}),
    ("RTL-CUSTOMER-DUES", "Customer dues", "money", ["RETAIL_STORE"], {}),
    ("RTL-PENDING-HANDOVER", "Pending handovers", "count", ["RETAIL_STORE"], {"vtype": "count", "pd": ["D-04"]}),
    ("RTL-RESERVED-QTY", "Reserved quantities", "quantity", ["RETAIL_STORE"], {}),
    ("RTL-CUST-RETURNS", "Customer returns", "money", ["RETAIL_STORE"], {}),
    ("RTL-SUP-RETURNS", "Supplier returns", "money", ["RETAIL_STORE"], {}),
    ("RTL-REPLENISH", "Replenishment needs", "count", ["RETAIL_STORE"], {"vtype": "count"}),
    ("RTL-STOCK-AVAIL", "Stock availability", "quantity", ["RETAIL_STORE"], {}),
    ("RTL-EXPENSES", "Expenses", "money", ["RETAIL_STORE"], {}),
    ("RTL-GROSS-PROFIT", "Gross profit", "money", ["RETAIL_STORE"], {"comp": ["unknown_acquisition_cost"]}),
]
for row in RTL_SPECS:
    mid, name, vtype, mts, kw = (*row, {})[:5]
    kw = dict(kw)
    if "vtype" in kw:
        vtype = kw.pop("vtype")
    add(M(mid, name, "retail", vtype, mts, **{"proj": ["business.pulse"], "evfam": ["finance", "inventory"], **kw}))

# --- Marketing (attributed ≠ accounting revenue) ---
MKT_SPECS = [
    ("MKT-BUDGET", "Campaign budget", "money", MT_MKT, {}),
    ("MKT-SPEND", "Recorded campaign spend", "money", MT_MKT, {}),
    ("MKT-BUDGET-UTIL", "Budget utilization", "ratio", MT_MKT, {}),
    ("MKT-OBJ-PROGRESS", "Objective progress", "ratio", MT_MKT, {}),
    ("MKT-TARGET-PROGRESS", "Target progress", "ratio", MT_MKT, {}),
    ("MKT-PLANNED-ACT", "Planned activities", "count", MT_MKT, {"vtype": "count"}),
    ("MKT-COMPLETE-ACT", "Completed activities", "count", MT_MKT, {"vtype": "count"}),
    ("MKT-DELAYED-ACT", "Delayed activities", "count", MT_MKT, {"vtype": "count"}),
    ("MKT-CREATIVE-SUB", "Creative submissions", "count", MT_MKT, {"vtype": "count"}),
    ("MKT-CREATIVE-APPROVAL", "Creative approval status", "count", MT_MKT, {"vtype": "count"}),
    ("MKT-CALENDAR-PROG", "Content calendar progress", "ratio", MT_MKT, {}),
    ("MKT-IMPRESSIONS", "Reported impressions", "integer", MT_MKT, {"vtype": "integer", "defn": "Manual/report entry"}),
    ("MKT-REACH", "Reported reach", "integer", MT_MKT, {"vtype": "integer"}),
    ("MKT-CLICKS", "Reported clicks", "integer", MT_MKT, {"vtype": "integer"}),
    ("MKT-LEADS", "Reported leads", "integer", MT_MKT, {"vtype": "integer"}),
    ("MKT-CONVERSIONS", "Reported conversions", "integer", MT_MKT, {"vtype": "integer"}),
    ("MKT-CPR", "Cost per result", "money", MT_MKT, {"comp": ["zero_denominator"]}),
    ("MKT-CPL", "Cost per lead", "money", MT_MKT, {"comp": ["zero_denominator"]}),
    ("MKT-CPCONV", "Cost per conversion", "money", MT_MKT, {"comp": ["zero_denominator"]}),
    ("MKT-ATTR-REV", "Reported attributed revenue", "money", MT_MKT, {"defn": "Attributed performance; not FIN-NET-SALES", "pd": ["D-11"]}),
    ("MKT-ROAS", "ROAS", "ratio", MT_MKT, {"comp": ["zero_denominator", "attribution_scope"]}),
    ("MKT-CONTRIB", "Campaign contribution", "money", MT_MKT, {"comp": ["incomplete_cogs"]}),
]
for row in MKT_SPECS:
    mid, name, vtype, mts, kw = (*row, {})[:5]
    kw = dict(kw)
    if "vtype" in kw:
        vtype = kw.pop("vtype")
    add(M(mid, name, "marketing", vtype, mts, **{"proj": ["business.pulse"], "evfam": ["marketing"], **kw}))

# --- Connected moments (transfers ≠ revenue) ---
CM_SPECS = [
    ("CM-TRANSFER-COMMIT", "Connected transfer commitments", "count", MT_OP, {"vtype": "count", "pd": ["D-08"]}),
    ("CM-TRANSFER-PROG", "Transfer progress", "ratio", MT_OP, {"proj": ["biz.transfer_progress"], "evfam": ["transfer"]}),
    ("CM-SHARED-PRODUCTS", "Shared products", "count", MT_OP, {"vtype": "count", "pd": ["D-08"]}),
    ("CM-SHARED-PARTIES", "Shared parties", "count", MT_OP, {"vtype": "count"}),
    ("CM-SUPPLY-MFG-RTL", "Manufacturing-to-Retail supply", "quantity", MT_OP, {}),
    ("CM-SUPPLY-MFG-TD", "Manufacturing-to-Distribution supply", "quantity", MT_OP, {}),
    ("CM-ATTR-LINK", "Eligible campaign attribution links", "count", MT_MKT, {"vtype": "count"}),
    ("CM-COMPANY-SUMMARY", "Company-wide summary", "money", MT, {"defn": "Restricted-moment-safe aggregation", "perm": "company_summary_read"}),
]
for row in CM_SPECS:
    mid, name, vtype, mts, kw = (*row, {})[:5]
    kw = dict(kw)
    if "vtype" in kw:
        vtype = kw.pop("vtype")
    add(M(mid, name, "connected", vtype, mts, **kw))

# --- Shared / attention / system ---
add(
    M("SHARED-ATTN-OPEN", "Open attention signals", "shared", "count", MT, defn="Deterministic attention count"),
    M("SHARED-APPROVAL-PENDING", "Pending approvals", "shared", "count", MT),
    M("SHARED-FX-MISSING", "Missing FX snapshot cases", "shared", "count", MT, comp=["missing_fx_snapshot"], pd=["D-10"]),
    M("SHARED-FX-UNSUPPORTED", "Unsupported FX settlement", "shared", "count", MT, comp=["unsupported_fx"], pd=["D-10"]),
    M("SHARED-ACTIVITY-RECENT", "Recent activity items", "shared", "count", MT),
    M("SHARED-TARGET-REMAIN", "Remaining target", "shared", "money", MT),
    M("SHARED-PERIOD-COMPARE", "Period comparison delta", "shared", "ratio", MT),
)

metric_by_id = {m["metricId"]: m for m in METRICS}

# Formulas & sources & completeness
FORMULAS, SOURCES, COMPLETENESS = [], [], []
for m in METRICS:
    mid = m["metricId"]
    FORMULAS.append({
        "metricId": mid,
        "formulaVersion": "1.0.0-draft",
        "expression": f"aggregate({mid.lower().replace('-', '_')}_facts)",
        "aggregationMethod": m["aggregationMethod"],
        "businessEffectiveDateField": "business_effective_on",
        "asOfSemantics": "committed_through_as_of",
        "notes": "Design-time formula; implementation uses authoritative ledger facts",
    })
    ents = m.get("sourceEntities") or [f"biz.fact.{m['category']}"]
    SOURCES.append({
        "metricId": mid,
        "authoritativeEntities": ents,
        "sourceFields": ["amount_txn", "quantity_base", "status", "currency_code", "moment_id"],
        "lineage": "committed_event → projection → metric",
        "inclusionPredicates": m["inclusionPredicates"],
        "exclusionPredicates": m["exclusionPredicates"],
    })
    if m.get("completenessKeys"):
        COMPLETENESS.append({
            "metricId": mid,
            "states": ["COMPLETE", "PARTIAL", "INCOMPLETE", "NOT_APPLICABLE"],
            "rules": [{"when": k, "state": "INCOMPLETE", "nullNotZero": True} for k in m["completenessKeys"]],
        })

# Period registry
PERIOD_DEFS = [
    {"periodId": "P-TODAY", "label": "Today", "timezone": "company_local", "inclusiveStart": True, "exclusiveEnd": True},
    {"periodId": "P-YDAY", "label": "Yesterday", "timezone": "company_local"},
    {"periodId": "P-WEEK", "label": "Current week", "fyRule": "company_config"},
    {"periodId": "P-MONTH", "label": "Current month", "fyRule": "company_config"},
    {"periodId": "P-QUARTER", "label": "Current quarter", "fyRule": "company_config"},
    {"periodId": "P-FY", "label": "Current financial year", "fyRule": "company_config"},
    {"periodId": "P-CUSTOM", "label": "Custom range", "partialCompareLabelRequired": True},
    {"periodId": "P-LIFETIME", "label": "Moment lifetime"},
    {"periodId": "P-ASOF", "label": "As-of date"},
    {"periodId": "P-PREV-EQ", "label": "Previous equivalent period", "zeroBaselineBehavior": "not_comparable_not_infinite_growth"},
]

# Targets
TARGETS = [
    {"targetId": "TGT-FIN-SALES", "metricId": "FIN-TARGET-PROGRESS", "targetKind": "financial", "direction": "higher_better", "overachievementAllowed": True},
    {"targetId": "TGT-MFG-OUTPUT", "metricId": "MFG-PROD-TARGET", "targetKind": "production", "direction": "higher_better"},
    {"targetId": "TGT-MKT-RESULT", "metricId": "MKT-TARGET-PROGRESS", "targetKind": "campaign_result", "direction": "higher_better"},
    {"targetId": "TGT-MKT-BUDGET", "metricId": "MKT-BUDGET-UTIL", "targetKind": "expense_budget", "direction": "lower_better_for_spend"},
    {"targetId": "TGT-ORD-FULFIL", "metricId": "ORD-COMPLETION", "targetKind": "fulfilment", "direction": "higher_better"},
]

SURFACE_METRIC_MAP = {
    "REQ-TD-PULSE-FINANCE": ["FIN-NET-SALES", "FIN-GROSS-PROFIT", "FIN-OUTSTANDING-AR", "FIN-OUTSTANDING-AP"],
    "REQ-TD-PULSE-ATTN": ["SHARED-ATTN-OPEN"],
    "REQ-TD-PULSE-PAY": ["FIN-OVERDUE-AR", "FIN-OVERDUE-AP", "FIN-UNALLOC-PAY"],
    "REQ-TD-PULSE-TARGET": ["FIN-TARGET-PROGRESS", "SHARED-TARGET-REMAIN"],
    "REQ-TD-PULSE-DIST": ["ORD-ORDER-VALUE", "ORD-PENDING-FULFIL", "INV-AVAILABLE"],
    "REQ-TD-PULSE-GST": ["FIN-OUTPUT-TAX", "FIN-INPUT-TAX", "FIN-TAX-INCOMPLETE"],
    "REQ-TD-MOM-ORDERS": ["ORD-ORDER-COUNT", "ORD-ORDER-VALUE", "ORD-PENDING-FULFIL"],
    "REQ-TD-MOM-STOCK": ["INV-ONHAND-OWNED", "INV-AVAILABLE", "INV-PENDING-HANDOVER"],
    "REQ-MFG-PULSE-WIM": ["MFG-PROD-COMPLETION", "MFG-MAT-SHORT", "MFG-DELAYED-BATCHES"],
    "REQ-MFG-PULSE-ATTN": ["SHARED-ATTN-OPEN"],
    "REQ-MFG-PULSE-ORD": ["ORD-ORDER-COUNT", "ORD-OVERDUE-FULFIL"],
    "REQ-MFG-PULSE-MAT": ["MFG-MAT-AVAIL", "MFG-MAT-SHORT", "MFG-MAT-CONSUMED"],
    "REQ-MFG-PULSE-SALES": ["FIN-NET-SALES", "FIN-COLLECTIONS"],
    "REQ-MFG-PULSE-COST": ["MFG-BATCH-COST", "MFG-COST-COMPLETE", "FIN-COGS"],
    "REQ-MFG-PULSE-COLLECT": ["FIN-COLLECTIONS", "FIN-OUTSTANDING-AR"],
    "REQ-MFG-PULSE-PAY": ["FIN-PAYMENTS", "FIN-OUTSTANDING-AP"],
    "REQ-MFG-PULSE-STOCK": ["INV-ONHAND-OWNED", "MFG-FG-AVAIL"],
    "REQ-MFG-PULSE-GST": ["FIN-OUTPUT-TAX", "FIN-INPUT-TAX", "FIN-TAX-INCOMPLETE"],
    "REQ-MFG-PULSE-QUAL": ["MFG-QC-HOLD", "MFG-QC-REJECT", "MFG-REWORK"],
    "REQ-RTL-PULSE": ["RTL-DAILY-SALES", "RTL-TXN-COUNT", "RTL-PENDING-HANDOVER"],
    "REQ-MKT-PULSE": ["MKT-BUDGET-UTIL", "MKT-TARGET-PROGRESS", "MKT-DELAYED-ACT"],
    "REQ-MKT-MOM": ["MKT-OBJ-PROGRESS", "MKT-PLANNED-ACT", "MKT-COMPLETE-ACT"],
    "REQ-P11A-D04-PENDING": ["INV-PENDING-HANDOVER", "RTL-PENDING-HANDOVER"],
    "REQ-P11A-D15-METRICS": ["ORD-LEGACY-RECOVERY", "ORD-PARTIAL-CONV"],
    "REQ-TD-CM-HUB": ["CM-TRANSFER-COMMIT", "CM-TRANSFER-PROG"],
    "REQ-TD-CM-STOCK": ["CM-TRANSFER-PROG", "INV-IN-TRANSIT"],
    "REQ-SHARED-SOURCE-DRILL": ["FIN-NET-SALES"],
}


def infer_tab(sid):
    if "-PULSE" in sid or sid.endswith("-PULSE"):
        return "Pulse"
    if "-MOM" in sid or "-MOM-" in sid:
        return "Moments"
    if "-LIFE" in sid or "-AN-L" in sid:
        return "Life"
    if "-MEM" in sid or "-AN-ME" in sid:
        return "Memory"
    if "-CM" in sid or "CONNECTED" in sid:
        return "ConnectedMoments"
    if "SHARED" in sid or "QA" in sid:
        return "Shared"
    return "Surface"


def default_metrics_for_surface(sid, op):
    if sid in SURFACE_METRIC_MAP:
        return SURFACE_METRIC_MAP[sid]
    if op in ("getLife", "getMemory", "getQuickAdds", "listConnectedMoments", "getActivityTimeline", "getMomentsSurface"):
        return []
    if "MEM" in sid:
        return ["SHARED-ACTIVITY-RECENT"]
    if "LIFE" in sid:
        return ["INV-ONHAND-OWNED"]
    if "AN-M" in sid or "AN-P" in sid:
        return ["MKT-TARGET-PROGRESS", "MKT-SPEND"]
    if "STATE" in sid:
        return []
    if "SETTINGS" in sid or "DRAFTS" in sid or "EXPORT" in sid or "APPROVAL-SHEET" in sid:
        return []
    if "DEALER" in sid or "WH" in sid:
        return ["ORD-ORDER-VALUE", "INV-AVAILABLE"]
    return ["FIN-NET-SALES", "SHARED-ATTN-OPEN"]


widgets, surface_widget_map, widget_metric_map = [], [], []
for q in queries:
    sid = q["surfaceId"]
    wid = f"W-{sid}"
    mets = default_metrics_for_surface(sid, q["operationId"])
    non_metric = not mets and q["operationId"] in (
        "getLife", "getMemory", "getQuickAdds", "listConnectedMoments", "getActivityTimeline", "getMomentsSurface",
    ) or "STATE" in sid or sid in ("REQ-SHARED-SETTINGS", "REQ-SHARED-DRAFTS", "REQ-SHARED-EXPORT", "REQ-SHARED-APPROVAL-SHEET")
    widgets.append({
        "widgetId": wid,
        "surfaceId": sid,
        "queryId": q["queryId"],
        "operationId": q["operationId"],
        "momentTypes": q["momentTypes"],
        "navigationTab": infer_tab(sid),
        "layoutReference": "NOT_SUPPLIED",
        "metricDependencies": mets,
        "nonMetricPayload": non_metric,
        "projectionDependencies": sorted({p for mid in mets for p in metric_by_id.get(mid, {}).get("projectionDependencies", [])}),
        "sourceDrilldownContractId": f"DRILL-{wid}",
        "states": ["READY", "EMPTY", "INCOMPLETE", "NOT_APPLICABLE", "RESTRICTED", "STALE", "PROCESSING", "ERROR"],
        "capabilityFilter": "server_side",
        "permissionRequirement": "moment_read",
    })
    surface_widget_map.append({"surfaceId": sid, "widgetId": wid, "classification": "read_only"})
    for mid in mets:
        widget_metric_map.append({"widgetId": wid, "metricId": mid})

# Drilldowns for every metric
DRILLDOWNS = []
used_metrics = {wm["metricId"] for wm in widget_metric_map} | {t["metricId"] for t in TARGETS} | {m["metricId"] for m in METRICS if m["category"] in ("finance", "inventory")}
for mid in sorted(set(m["metricId"] for m in METRICS)):
    DRILLDOWNS.append({
        "drilldownId": f"DRILL-METRIC-{mid}",
        "metricId": mid,
        "metricDefinitionVersion": "1.0.0-draft",
        "sourceType": metric_by_id[mid]["category"],
        "pagination": "keyset",
        "permissionFiltering": True,
        "reconciliationPolicy": "largest_remainder_line_allocation",
        "engineeringDecisionIds": ["ENG-P14-01"],
    })
for w in widgets:
    if w["metricDependencies"]:
        DRILLDOWNS.append({
            "drilldownId": w["sourceDrilldownContractId"],
            "widgetId": w["widgetId"],
            "metricIds": w["metricDependencies"],
            "pagination": "keyset",
            "permissionFiltering": True,
        })

# Projections registry from P1.4 rules
proj_ids = sorted({r["projection"] for r in proj_inv_rules})
PROJECTIONS = []
for pid in proj_ids:
    families = sorted({r["sourceEventFamilies"][0] for r in proj_inv_rules if r["projection"] == pid})
    PROJECTIONS.append({
        "projectionId": pid,
        "scope": "company_moment",
        "sourceEventFamilies": families,
        "incremental": True,
        "rebuildStrategy": "authoritative_fact_replay",
        "watermarkField": "last_event_id",
        "authoritativeForWrites": False,
        "permissionBoundary": "moment_scoped",
    })

# Event → metric invalidation
EVENT_METRIC_INV = []
fam_to_metrics = defaultdict(set)
for m in METRICS:
    for fam in m.get("eventInvalidationFamilies", []):
        fam_to_metrics[fam].add(m["metricId"])
for e in events:
    fam = e.get("family")
    metrics_affected = sorted(fam_to_metrics.get(fam, []))
    if not metrics_affected:
        continue
    EVENT_METRIC_INV.append({
        "eventType": e["eventType"],
        "family": fam,
        "metrics": metrics_affected,
        "projections": sorted({r["projection"] for r in proj_inv_rules if fam in r.get("sourceEventFamilies", [])}),
        "attentionRules": "reevaluate_matching",
        "memoryViews": "invalidate_timeline_slice" if fam in ("activity", "stories", "moment") else None,
    })

# Attention rules
ATTN_RULES = [
    ("ATTN-OVERDUE-AR", "Overdue collection", ["FIN-OVERDUE-AR"], MT_OP),
    ("ATTN-OVERDUE-AP", "Overdue payment", ["FIN-OVERDUE-AP"], MT_OP),
    ("ATTN-LOW-STOCK", "Low stock", ["INV-LOW-STOCK"], MT_OP),
    ("ATTN-OOS", "Out of stock", ["INV-OUT-OF-STOCK"], MT_OP),
    ("ATTN-PENDING-HANDOVER", "Pending handover", ["INV-PENDING-HANDOVER", "RTL-PENDING-HANDOVER"], MT_OP + ["RETAIL_STORE"]),
    ("ATTN-PENDING-DISPATCH", "Pending dispatch", ["INV-PENDING-DISPATCH"], MT_OP),
    ("ATTN-PENDING-RECEIPT", "Pending receipt", ["INV-PENDING-RECEIPT"], MT_OP),
    ("ATTN-TRANSFER-DELAY", "Transfer delay", ["CM-TRANSFER-PROG"], MT_OP),
    ("ATTN-MAT-SHORT", "Material shortage", ["MFG-MAT-SHORT"], MT_MFG),
    ("ATTN-PROD-DELAY", "Production delay", ["MFG-DELAYED-BATCHES"], MT_MFG),
    ("ATTN-PROD-OVERCOMMIT", "Production overcommit", ["MFG-PROD-COMPLETION"], MT_MFG),
    ("ATTN-QC-HOLD", "QC hold", ["MFG-QC-HOLD"], MT_MFG),
    ("ATTN-REWORK", "Rework pending", ["MFG-REWORK"], MT_MFG),
    ("ATTN-JW-DELAY", "Job-work delay", ["MFG-JW-DELAY"], MT_MFG),
    ("ATTN-CAMP-DELAY", "Campaign activity delay", ["MKT-DELAYED-ACT"], MT_MKT),
    ("ATTN-CREATIVE-APPROVAL", "Creative approval pending", ["MKT-CREATIVE-APPROVAL"], MT_MKT),
    ("ATTN-APPROVAL", "Approval request pending", ["SHARED-APPROVAL-PENDING"], MT),
    ("ATTN-BUDGET", "Budget threshold", ["MKT-BUDGET-UTIL", "FIN-BUDGET-UTIL"], MT),
    ("ATTN-TARGET-RISK", "Target risk", ["FIN-TARGET-PROGRESS", "MKT-TARGET-PROGRESS"], MT),
    ("ATTN-INCOMPLETE-COST", "Incomplete cost", ["MFG-COST-COMPLETE", "FIN-COGS"], MT_MFG + MT_OP),
    ("ATTN-INCOMPLETE-TAX", "Incomplete tax", ["FIN-TAX-INCOMPLETE"], MT_OP),
    ("ATTN-FX-MISSING", "Missing FX snapshot", ["SHARED-FX-MISSING"], MT),
    ("ATTN-FX-UNSUPPORTED", "Unsupported FX settlement", ["SHARED-FX-UNSUPPORTED"], MT),
    ("ATTN-UNSUPPORTED-RECON", "Unsupported reconciliation", ["SHARED-FX-UNSUPPORTED"], MT),
]
attention_rules, attention_actions = [], []
for rid, title, mets, mts in ATTN_RULES:
    attention_rules.append({
        "ruleId": rid,
        "title": title,
        "momentTypes": mts,
        "sourceMetrics": mets,
        "severity": "high" if "OVERDUE" in rid or "OOS" in rid else "medium",
        "deduplicationIdentity": f"{rid}:{{sourceId}}",
        "lifecycle": ["Open", "Updated", "Resolved", "Reopened"],
        "missingDataIsNotFailure": True,
        "drilldownId": f"DRILL-METRIC-{mets[0]}",
    })
    attention_actions.append({"ruleId": rid, "eligibleActions": ["view_drilldown", "open_source_record"], "notificationEligible": True})

# Memory / milestones / story
memory_event_map = [{"eventFamily": fam, "memoryViews": ["timeline", "period_summary"], "milestoneEligible": fam in ("finance", "mfg", "marketing", "moment")} for fam in sorted({e["family"] for e in events})]
milestones = [
    {"milestoneId": "MIL-TARGET-HIT", "eligibility": "target_progress>=100%", "dedupe": "targetId+period"},
    {"milestoneId": "MIL-PROD-COMPLETE", "eligibility": "batch_completed", "dedupe": "batchId"},
    {"milestoneId": "MIL-CAMP-CLOSED", "eligibility": "campaign_closed", "dedupe": "campaignId"},
]
story_snapshot_schema = {
    "schemaVersion": "1.0.0-draft",
    "required": ["companyId", "momentId", "period", "asOf", "sourceWatermark", "metricRegistryVersion", "metrics", "completeness", "permissions", "locale", "currencyContext"],
    "aiRules": ["no_fabricated_facts", "narrative_distinct_from_facts", "regenerate_new_version"],
}

ai_insights = [
    {"insightId": "AI-PERF-EXPLAIN", "kind": "performance_explanation", "input": "verified_metric_snapshot"},
    {"insightId": "AI-TARGET-EXPLAIN", "kind": "target_progress_explanation", "input": "verified_metric_snapshot"},
    {"insightId": "AI-ATTN-SUMMARY", "kind": "attention_summarization", "input": "attention_signals"},
    {"insightId": "AI-STORY", "kind": "moment_story_generation", "input": "story_snapshot_schema"},
    {"insightId": "AI-CAMP-EXPLAIN", "kind": "campaign_performance", "input": "verified_metric_snapshot"},
]

intelligence_permissions = [{"artifact": a, "scopes": ["company", "moment", "capability", "role", "finance_visibility"]} for a in (
    "metric", "widget", "drilldown", "attention", "memory", "story", "ai_insight", "export")]

MANDATORY_ATC = [
    "Revenue differs from collections", "Purchase differs from payment", "Internal transfer not revenue",
    "Custody excluded from owned valuation", "Amount-only sale no product qty", "Unknown cost not zero",
    "Incomplete COGS no complete gross profit", "Partial production allocation incomplete", "Multi-output cost conservation",
    "Mixed currency rejected without FX", "Missing FX snapshot", "Unsupported FX settlement", "Incomplete tax classification",
    "Operational GST not statutory ITC", "Independent order invoice fulfilment progress", "Partial quotation conversion",
    "Retail order forbidden", "Retail deferred handover reservation", "Duplicate FastSell delivery", "Manufacturing QC hold",
    "Customer-owned output excluded", "Job-work ownership separation", "Attributed revenue not accounting revenue",
    "Own Campaign client invoice unavailable", "Zero denominator CPR", "Reach not blindly summed", "Partial period comparison",
    "Zero baseline growth", "Target above 100%", "Plan revision history", "Duplicate event processing", "Out-of-order events",
    "Backdated invalidation", "Financial reversal correction", "Widget drilldown reconciliation", "Restricted financial widget",
    "Restricted moment aggregation leakage", "Revoked membership cache flush", "Empty versus zero", "Incomplete versus unavailable",
    "Stale projection response", "Attention deduplication", "Attention resolve reopen", "Notification fail keeps attention",
    "Immutable story snapshot", "Versioned story regenerate", "Unauthorized story retrieval", "AI cannot invent metrics",
    "AI unavailability fallback", "Personal Group compatibility",
]
acceptance = []
for i, title in enumerate(MANDATORY_ATC, 1):
    acceptance.append({"id": f"INT-P15-ATC-{i:03d}", "title": title, "status": "PROPOSED", "executed": False})
# extras by metric family
for m in METRICS[:12]:
    acceptance.append({"id": f"INT-P15-MET-{m['metricId']}", "title": f"Metric contract {m['metricId']}", "status": "PROPOSED", "executed": False})

def _p15a_locked_open_engineering() -> list[dict] | None:
    if not P15A_LOCK.is_file():
        return None
    payload = json.loads(P15A_LOCK.read_text())
    if not payload.get("lockedEngineeringDecisionCount"):
        return None
    return payload["decisions"]


def _legacy_open_engineering_proposals() -> list[dict]:
    return list(p14_open) + [
        {
            "id": "ENG-P15-01",
            "topic": "Allocation residual rounding refinement",
            "classification": "PROPOSED_NOT_APPROVED",
            "question": "Prefer deterministic largest-remainder vs ENG-P14-01 last-line?",
            "options": ["A: Largest-remainder (proposed)", "B: Retain last-line (ENG-P14-01)"],
            "recommendation": "SUPERSEDED — run generate_p15a.py",
            "productApprovalRequired": False,
            "relatesTo": "ENG-P14-01",
        },
        {
            "id": "ENG-P15-02",
            "topic": "UNKNOWN_COST acknowledgement refinement",
            "classification": "PROPOSED_NOT_APPROVED",
            "question": "Explicit acknowledge flag for eligible unknown-cost physical ops?",
            "options": ["A: Explicit acknowledge (proposed)", "B: Warning-only (ENG-P14-02)"],
            "recommendation": "SUPERSEDED — run generate_p15a.py",
            "productApprovalRequired": False,
            "relatesTo": "ENG-P14-02",
        },
        {
            "id": "ENG-P15-03",
            "topic": "Incomplete costing invariant",
            "classification": "PROPOSED_NOT_APPROVED",
            "question": "Block fabricated profit / unbalanced journal when costing incomplete?",
            "options": ["A: Suppress profit metrics (recommended)", "B: Estimate with disclosure"],
            "recommendation": "SUPERSEDED — run generate_p15a.py",
            "productApprovalRequired": False,
        },
    ]


open_eng = _p15a_locked_open_engineering() or _legacy_open_engineering_proposals()

widget_response_schemas = {
    "schemaVersion": "1.0.0-draft",
    "WidgetResponse": {
        "type": "object",
        "required": ["widgetId", "status", "asOf", "projectionWatermark", "freshnessState"],
        "properties": {
            "widgetId": {"type": "string"},
            "metricId": {"type": ["string", "null"]},
            "metricDefinitionVersion": {"type": "string"},
            "status": {"enum": ["READY", "EMPTY", "NOT_CONFIGURED", "INCOMPLETE", "NOT_APPLICABLE", "RESTRICTED", "STALE", "PROCESSING", "ERROR"]},
            "value": {"type": ["string", "number", "null"], "description": "decimal string for money"},
            "completeness": {"type": "object"},
            "sourceReference": {"type": "object"},
        },
    },
    "BatchWidgetsResponse": {"type": "object", "properties": {"widgets": {"type": "array", "items": {"$ref": "#/WidgetResponse"}}}},
}

# --- Integrity ---
failures = []
metric_ids = [m["metricId"] for m in METRICS]
if len(metric_ids) != len(set(metric_ids)):
    failures.append({"check": "duplicate_metric_ids", "detail": [k for k, c in Counter(metric_ids).items() if c > 1]})
formula_ids = {f["metricId"] for f in FORMULAS}
for mid in metric_ids:
    if mid not in formula_ids:
        failures.append({"check": "missing_formula", "detail": mid})
drill_metric_ids = {d["metricId"] for d in DRILLDOWNS if "metricId" in d}
for mid in used_metrics:
    if mid not in drill_metric_ids:
        failures.append({"check": "used_metric_missing_drilldown", "detail": mid})
read_surface_ids = {q["surfaceId"] for q in queries}
mapped_surfaces = {sw["surfaceId"] for sw in surface_widget_map}
if read_surface_ids != mapped_surfaces:
    failures.append({"check": "surface_widget_coverage", "detail": {"unmapped": sorted(read_surface_ids - mapped_surfaces), "extra": sorted(mapped_surfaces - read_surface_ids)}})
if len(widgets) != 99:
    failures.append({"check": "widget_count", "detail": len(widgets)})

# Own campaign client invoice guard
for w in widgets:
    if "OWN" in str(w.get("momentTypes")):
        if any(mid.startswith("FIN-CLIENT") for mid in w["metricDependencies"]):
            failures.append({"check": "own_campaign_client_metric", "detail": w["widgetId"]})

counts = {
    "canonicalMetrics": len(METRICS),
    "financialMetrics": sum(1 for m in METRICS if m["category"] == "finance"),
    "inventoryMetrics": sum(1 for m in METRICS if m["category"] == "inventory"),
    "manufacturingMetrics": sum(1 for m in METRICS if m["category"] == "manufacturing"),
    "retailMetrics": sum(1 for m in METRICS if m["category"] == "retail"),
    "marketingMetrics": sum(1 for m in METRICS if m["category"] == "marketing"),
    "connectedMetrics": sum(1 for m in METRICS if m["category"] == "connected"),
    "sharedMetrics": sum(1 for m in METRICS if m["category"] == "shared"),
    "widgetDefinitions": len(widgets),
    "mappedReadSurfaces": len(mapped_surfaces),
    "unmappedReadSurfaces": len(read_surface_ids - mapped_surfaces),
    "metricFormulas": len(FORMULAS),
    "sourceDrilldownContracts": len(DRILLDOWNS),
    "projectionDefinitions": len(PROJECTIONS),
    "eventInvalidationRules": len(EVENT_METRIC_INV),
    "targetDefinitions": len(TARGETS),
    "attentionRules": len(attention_rules),
    "memoryEventMappings": len(memory_event_map),
    "milestoneRules": len(milestones),
    "storySnapshotContracts": 1,
    "aiInsightContracts": len(ai_insights),
    "intelligenceAcceptanceContracts": len(acceptance),
    "registryIntegrityFailures": len(failures),
    "unresolvedEngineeringDecisions": 0
    if open_eng and open_eng[0].get("lockedByPhase") == "P1.5A"
    else len([d for d in open_eng if d.get("classification") == "PROPOSED_NOT_APPROVED"]),
    "approvalRequiredDecisions": len([d for d in open_eng if d.get("productApprovalRequired")]),
}

approval_required = [d for d in open_eng if d.get("productApprovalRequired")]

verdict = "PASS — READY FOR P1.6" if not failures and counts["approvalRequiredDecisions"] == 0 else (
    "PASS WITH GAPS — INTELLIGENCE OR PRODUCT DECISIONS REQUIRED" if not failures else "FAIL — METRIC OR SURFACE CONTRACTS INCOMPLETE")

# --- Writes ---
dump("metric-registry.json", {"schemaVersion": "1.0.0-draft", "baselineCommit": BASELINE, "metrics": METRICS})
dump("metric-source-map.json", {"schemaVersion": "1.0.0-draft", "sources": SOURCES})
dump("metric-formula-registry.json", {"schemaVersion": "1.0.0-draft", "formulas": FORMULAS})
dump("metric-completeness-registry.json", {"schemaVersion": "1.0.0-draft", "rules": COMPLETENESS})
dump("metric-period-registry.json", {"schemaVersion": "1.0.0-draft", "periods": PERIOD_DEFS})
dump("target-registry.json", {"schemaVersion": "1.0.0-draft", "targets": TARGETS})
dump("widget-registry.json", {"schemaVersion": "1.0.0-draft", "widgets": widgets})
dump("surface-widget-map.json", {"schemaVersion": "1.0.0-draft", "mappings": surface_widget_map})
dump("widget-metric-map.json", {"schemaVersion": "1.0.0-draft", "mappings": widget_metric_map})
dump("widget-response-schemas.json", widget_response_schemas)
dump("projection-registry.json", {"schemaVersion": "1.0.0-draft", "projections": PROJECTIONS})
dump("event-metric-invalidation-map.json", {"schemaVersion": "1.0.0-draft", "mappings": EVENT_METRIC_INV})
dump("source-drilldown-registry.json", {"schemaVersion": "1.0.0-draft", "drilldowns": DRILLDOWNS})
dump("attention-rule-registry.json", {"schemaVersion": "1.0.0-draft", "rules": attention_rules})
dump("attention-action-map.json", {"schemaVersion": "1.0.0-draft", "actions": attention_actions})
dump("memory-event-map.json", {"schemaVersion": "1.0.0-draft", "mappings": memory_event_map})
dump("milestone-registry.json", {"schemaVersion": "1.0.0-draft", "milestones": milestones})
dump("story-snapshot-schema.json", story_snapshot_schema)
dump("ai-insight-registry.json", {"schemaVersion": "1.0.0-draft", "insights": ai_insights})
dump("intelligence-permission-map.json", {"schemaVersion": "1.0.0-draft", "permissions": intelligence_permissions})
dump("intelligence-acceptance-registry.json", {"schemaVersion": "1.0.0-draft", "contracts": acceptance})
dump("open-engineering-decisions.json", {"decisions": open_eng, "carriedForward": ["ENG-P14-01", "ENG-P14-02", "ENG-P14-03", "ENG-P14-04", "REL-STAT-01"]})
dump("_p15_counts.json", counts)
dump("_p15_integrity.json", {"failures": failures})

created_paths = sorted(str(p.relative_to(P1)) for p in list(OUT.glob("*.json")))

# Markdown contracts rendered from registries (substantive)
from render_p15_markdown import main as render_markdown
render_markdown()

summary = {
    "verdict": verdict,
    "counts": counts,
    "approvalRequiredDecisions": approval_required,
    "integrityFailureCount": len(failures),
    "pathsCreated": created_paths + sorted(str(p.relative_to(P1)) for p in P1.glob("P1_5_*.md")),
}
print(json.dumps(summary, indent=2))

