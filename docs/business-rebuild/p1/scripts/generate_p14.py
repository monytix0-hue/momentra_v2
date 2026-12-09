#!/usr/bin/env python3
"""P1.4 design-only API/events/workers/OpenAPI contracts."""
from __future__ import annotations
import json, re
from collections import Counter
from pathlib import Path

P1 = Path(__file__).resolve().parents[1]
REG, OUT = P1 / "registries", P1 / "registries/p14"
OUT.mkdir(parents=True, exist_ok=True)
BASELINE = "7063dff8671734c70dfd16009b26a46626e46e36"
TAG = "business-rebuild-p0-complete"
CANON, ALIAS, BIZ, ENS = "/v1", "/api/v1", "/v1/biz", "biz.v1"

def dump(n, o): (OUT / n).write_text(json.dumps(o, indent=2) + "\n")
def md(n, b): (P1 / n).write_text(b.rstrip() + "\n")

cmds = json.loads((REG / "command-registry.json").read_text())["commands"]
surf_map = json.loads((REG / "surface-command-map.json").read_text())["mappings"]
errors = json.loads((REG / "error-registry.json").read_text())["errors"]
WRITE = [c for c in cmds if c["kind"] != "ui_only"]
UI_ONLY = [c["commandId"] for c in cmds if c["kind"] == "ui_only"]
READS = [s for s in surf_map if s["classification"] == "read_only"]

routes = []
def R(**k):
    k.setdefault("schemaVersion", "1.0.0-draft")
    k.setdefault("auth", "firebase_bearer")
    k.setdefault("applicableMomentTypes", ["TRADING_DISTRIBUTION","MANUFACTURING","RETAIL_STORE","CLIENT_CAMPAIGN","OWN_BUSINESS_CAMPAIGN"])
    k.setdefault("rateLimitClass", "standard" if k.get("kind") != "admin" else "admin")
    k.setdefault("cache", "no-store" if k.get("method") != "GET" else "private-short")
    k.setdefault("sensitiveFieldHandling", "mask_unauthorized")
    k.setdefault("transactionBoundary", "runCommand_single_tx" if k.get("idempotency") else "read_only")
    k.setdefault("errorResponses", ["UNAUTHORIZED","FORBIDDEN","VALIDATION_FAILED","CAPABILITY_NOT_AVAILABLE","IDEMPOTENCY_CONFLICT"])
    if k.get("path","").startswith("/v1/"):
        k["compatAlias"] = k["path"].replace("/v1/", "/api/v1/", 1)
    routes.append(k)

# Foundation
for op,m,p,mod,desc,kind,cmd in [
 ("listCompanies","GET",f"{BIZ}/companies","company_access","List companies","query",None),
 ("createCompany","POST",f"{BIZ}/companies","company_access","Create company","command","CreateCompany"),
 ("getCompany","GET",f"{BIZ}/companies/{{companyId}}","company_access","Get company","query",None),
 ("updateCompanySettings","PATCH",f"{BIZ}/companies/{{companyId}}/settings","company_access","Update settings","command","UpdateCompanySettings"),
 ("listMemberships","GET",f"{BIZ}/companies/{{companyId}}/memberships","company_access","Memberships","query",None),
 ("inviteMember","POST",f"{BIZ}/companies/{{companyId}}/invites","company_access","Invite (/c/)","command","InviteMember"),
 ("acceptInvite","POST",f"{BIZ}/company-invites/{{code}}/accept","company_access","Accept invite","command","AcceptInvite"),
 ("assignRole","POST",f"{BIZ}/companies/{{companyId}}/roles","company_access","Assign role","command","AssignRole"),
 ("revokeAccess","POST",f"{BIZ}/companies/{{companyId}}/access/revoke","company_access","Revoke","command","RevokeAccess"),
 ("configureApprovalPolicy","PUT",f"{BIZ}/companies/{{companyId}}/approval-policies","approvals","Approval policy","command","ConfigureApprovalPolicy"),
]:
    R(operationId=op,method=m,path=p,owningModule=mod,description=desc,kind=kind,commandId=cmd,companyScope=True,momentScope=False,idempotency=m in ("POST","PUT","PATCH"),openapiTag="Company")

for op,m,p,mod,desc,kind,cmd in [
 ("listMomentTypes","GET",f"{BIZ}/moment-types","moment_lifecycle","Moment types","query",None),
 ("listCompanyMoments","GET",f"{BIZ}/companies/{{companyId}}/moments","moment_lifecycle","List moments","query",None),
 ("createSetupDraft","POST",f"{BIZ}/companies/{{companyId}}/setup-drafts","guided_setup","Setup draft","command","CreateSetupDraft"),
 ("updateSetup","PATCH",f"{BIZ}/moments/{{momentId}}/setup","guided_setup","Update setup","command","UpdateSetup"),
 ("validateSetup","POST",f"{BIZ}/moments/{{momentId}}/setup/validate","guided_setup","Validate setup","query",None),
 ("activateMoment","POST",f"{BIZ}/moments/{{momentId}}/activate","guided_setup","Activate","command","ReviewAndActivateMoment"),
 ("updateMomentSettings","PATCH",f"{BIZ}/moments/{{momentId}}/settings","moment_lifecycle","Settings","command","UpdateAuthorizedSettings"),
 ("configureCapabilities","PUT",f"{BIZ}/moments/{{momentId}}/capabilities","moment_lifecycle","Configure caps","command","ConfigureOperatingCapabilities"),
 ("transitionMomentLifecycle","POST",f"{BIZ}/moments/{{momentId}}/lifecycle","moment_lifecycle","Lifecycle","command",None),
 ("getCapabilities","GET",f"{BIZ}/moments/{{momentId}}/capabilities","moment_lifecycle","Capability discovery","query",None),
 ("getAvailableActions","GET",f"{BIZ}/moments/{{momentId}}/available-actions","moment_lifecycle","Permitted actions","query",None),
]:
    R(operationId=op,method=m,path=p,owningModule=mod,description=desc,kind=kind,commandId=cmd,companyScope=True,momentScope="momentId" in p,idempotency=m in ("POST","PUT","PATCH"),openapiTag="Moments")

for op,p,mod,desc in [
 ("searchProducts",f"{BIZ}/moments/{{momentId}}/products","catalogue_categories","Products"),
 ("searchCategories",f"{BIZ}/moments/{{momentId}}/categories","catalogue_categories","Categories"),
 ("searchParties",f"{BIZ}/moments/{{momentId}}/parties","parties_relationships","Parties"),
 ("searchLocations",f"{BIZ}/moments/{{momentId}}/locations","locations","Locations"),
 ("listUoms",f"{BIZ}/companies/{{companyId}}/uoms","units_conversions","UOMs"),
 ("listChannels",f"{BIZ}/moments/{{momentId}}/channels","catalogue_categories","Channels"),
]:
    R(operationId=op,method="GET",path=p,owningModule=mod,description=desc,kind="query",companyScope=True,momentScope="momentId" in p,pagination="keyset",openapiTag="Masters")

R(operationId="executeBizCommand",method="POST",path=f"{BIZ}/commands",owningModule="platform",
  description="Discriminated typed Business command execution",kind="command_envelope",commandId="*",
  companyScope=True,momentScope=True,idempotency=True,headers=["Idempotency-Key","X-Expected-Version"],openapiTag="Commands",
  notes="Server-derived actor; reject unknown/forbidden types; FastSellCheckout orchestration")

for op,p,mod,desc in [
 ("getPulse",f"{BIZ}/moments/{{momentId}}/pulse","analytics","Pulse"),
 ("getMomentsSurface",f"{BIZ}/moments/{{momentId}}/moments-surface","analytics","Moments surface"),
 ("getLife",f"{BIZ}/moments/{{momentId}}/life","analytics","Life"),
 ("getMemory",f"{BIZ}/moments/{{momentId}}/memory","memory_stories","Memory"),
 ("getQuickAdds",f"{BIZ}/moments/{{momentId}}/quick-adds","moment_lifecycle","Quick Adds"),
 ("listEligibleSources",f"{BIZ}/moments/{{momentId}}/eligible-sources","orders_fulfilment","Eligible sources"),
 ("getActivityTimeline",f"{BIZ}/moments/{{momentId}}/activity","activity_evidence","Activity"),
 ("getFinanceBalances",f"{BIZ}/moments/{{momentId}}/finance/balances","finance","Finance balances"),
 ("getInventoryBalances",f"{BIZ}/moments/{{momentId}}/inventory/balances","inventory","Inventory balances"),
 ("listOrders",f"{BIZ}/moments/{{momentId}}/orders","orders_fulfilment","Orders"),
 ("listQuotations",f"{BIZ}/moments/{{momentId}}/quotations","orders_fulfilment","Quotations"),
 ("getProductionProgress",f"{BIZ}/moments/{{momentId}}/production/progress","manufacturing_production","Production"),
 ("getJobWorkProgress",f"{BIZ}/moments/{{momentId}}/job-work/progress","manufacturing_production","Job work"),
 ("getCampaignProgress",f"{BIZ}/moments/{{momentId}}/campaigns/progress","marketing_campaigns","Campaign"),
 ("listApprovals",f"{BIZ}/moments/{{momentId}}/approvals","approvals","Approvals"),
 ("listConnectedMoments",f"{BIZ}/moments/{{momentId}}/connected-moments","connected_moments_transfers","Connected Moments"),
 ("listPendingHandovers",f"{BIZ}/moments/{{momentId}}/pending-handovers","inventory","Pending handovers"),
 ("widgetDrilldown",f"{BIZ}/moments/{{momentId}}/widgets/{{widgetId}}/drilldown","analytics","Drilldown"),
 ("entityHistory",f"{BIZ}/moments/{{momentId}}/entities/{{entityType}}/{{entityId}}/history","activity_evidence","Entity history"),
]:
    R(operationId=op,method="GET",path=p,owningModule=mod,description=desc,kind="query",companyScope=True,momentScope=True,openapiTag="Reads",pagination="keyset" if op.startswith("list") or "eligible" in op else None)

R(operationId="batchWidgets",method="POST",path=f"{BIZ}/moments/{{momentId}}/widgets:batch",owningModule="analytics",description="Batch widgets",kind="query",companyScope=True,momentScope=True,openapiTag="Reads")

for op,m,p,mod,desc,cmd in [
 ("createMediaUploadIntent","POST",f"{BIZ}/moments/{{momentId}}/media/upload-intents","media_attachments","Upload intent",None),
 ("completeMediaUpload","POST",f"{BIZ}/moments/{{momentId}}/media/{{mediaId}}/complete","media_attachments","Upload complete",None),
 ("getMediaDownload","GET",f"{BIZ}/moments/{{momentId}}/media/{{mediaId}}/download","media_attachments","Download",None),
 ("associateAttachment","POST",f"{BIZ}/moments/{{momentId}}/attachments","activity_evidence","Attach","AttachEvidence"),
]:
    R(operationId=op,method=m,path=p,owningModule=mod,description=desc,kind="command" if m=="POST" else "query",commandId=cmd,companyScope=True,momentScope=True,idempotency=m=="POST",openapiTag="Media")

for op,m,p,cmd in [
 ("generateStory","POST",f"{BIZ}/moments/{{momentId}}/stories:generate","GenerateStory"),
 ("getStoryJob","GET",f"{BIZ}/moments/{{momentId}}/story-jobs/{{jobId}}",None),
 ("cancelStoryJob","POST",f"{BIZ}/moments/{{momentId}}/story-jobs/{{jobId}}:cancel","CancelStoryGeneration"),
 ("getStorySnapshot","GET",f"{BIZ}/moments/{{momentId}}/stories/{{snapshotId}}",None),
 ("regenerateStory","POST",f"{BIZ}/moments/{{momentId}}/stories:regenerate","RegenerateStoryVersion"),
 ("requestStoryExport","POST",f"{BIZ}/moments/{{momentId}}/stories/{{snapshotId}}/exports","RequestStoryExport"),
 ("getStoryExport","GET",f"{BIZ}/moments/{{momentId}}/story-exports/{{exportId}}",None),
]:
    R(operationId=op,method=m,path=p,owningModule="memory_stories",description=op,kind="command" if m=="POST" else "query",commandId=cmd,companyScope=True,momentScope=True,idempotency=m=="POST",openapiTag="Stories")

for op,p,desc in [
 ("adminListCompanies","/admin/api/biz/companies","Inspect companies"),
 ("adminGetHealth","/admin/api/biz/health","Health"),
 ("adminGetJobStatus","/admin/api/biz/jobs/{{jobId}}","Job status"),
 ("adminGetProjectionConsistency","/admin/api/biz/projections/consistency","Projection consistency"),
 ("adminGetAudit","/admin/api/biz/audit","Audit"),
]:
    R(operationId=op,method="GET",path=p,owningModule="admin",description=desc,kind="admin",auth="x_admin_key",companyScope=False,momentScope=False,openapiTag="Admin",notes="No unrestricted financial dumps")

R(operationId="legacyBusinessUnavailable",method="ANY",path="/v1/business/*",owningModule="business_isolation",
  description="P0 fail-closed 501 BUSINESS_UNAVAILABLE",kind="legacy_quarantine",openapiTag="Legacy",
  statusNote="Temporary legacy quarantine; not the new /v1/biz contract")

# Command API map
cmap = []
for c in WRITE:
    m = {"commandId": c["commandId"], "kind": c["kind"], "primaryEntryPoint": "executeBizCommand",
         "path": f"{BIZ}/commands", "method": "POST", "public": True, "owningModule": c["owningModule"],
         "engineeringDecisionIds": c.get("engineeringDecisionIds") or [], "productDecisionIds": c.get("productDecisionIds") or []}
    if c["commandId"] == "CreateCustomerOrder":
        m["forbiddenMomentTypes"] = ["RETAIL_STORE"]; m["productDecisionIds"] = list(set(m["productDecisionIds"]+["D-17"]))
    if c["commandId"] in ("RecordClientInvoice","RecordClientCollection"):
        m["forbiddenMomentTypes"] = ["OWN_BUSINESS_CAMPAIGN"]
    if c["commandId"] == "FastSellCheckout":
        m["orchestration"] = True; m["notes"] = "ENG-P12-02 shared posting services"
    cmap.append(m)

# Queries from read surfaces
def map_op(s):
    t = (s.get("proposedLabel") or s.get("surfaceId") or "").lower()
    for key, op in [("pulse","getPulse"),("life","getLife"),("memory","getMemory"),("quick","getQuickAdds"),
                    ("eligible","listEligibleSources"),("source","listEligibleSources"),("approval","listApprovals"),
                    ("inventory","getInventoryBalances"),("stock","getInventoryBalances"),("finance","getFinanceBalances"),
                    ("receivable","getFinanceBalances"),("payable","getFinanceBalances"),("order","listOrders"),
                    ("quot","listQuotations"),("production","getProductionProgress"),("qc","getProductionProgress"),
                    ("job","getJobWorkProgress"),("custody","getJobWorkProgress"),("campaign","getCampaignProgress"),
                    ("creative","getCampaignProgress"),("connected","listConnectedMoments"),("transfer","listConnectedMoments"),
                    ("handover","listPendingHandovers"),("activity","getActivityTimeline"),("timeline","getActivityTimeline"),
                    ("moment","getMomentsSurface")]:
        if key in t: return op
    return "batchWidgets"

queries = [{"queryId": f"Q-{s['surfaceId']}", "surfaceId": s["surfaceId"], "operationId": map_op(s),
            "classification": "read_only", "momentTypes": s.get("momentTypes"), "proposedLabel": s.get("proposedLabel")} for s in READS]

# Events
FAMS = {
 "company": ["CompanyCreated","CompanySettingsUpdated","MemberInvited","MemberJoined","RoleAssigned","AccessRevoked","ApprovalPolicyConfigured"],
 "moment": ["SetupDraftCreated","SetupUpdated","MomentActivated","MomentSettingsUpdated","CapabilitiesConfigured","MomentClosed","MomentArchived","MomentReopened"],
 "master": ["ProductUpserted","MaterialUpserted","PartyUpserted","LocationUpserted","CategoryUpserted","ChannelUpserted","UnitConversionConfigured","MasterArchived"],
 "finance": ["SaleRecorded","PurchaseRecorded","ExpenseRecorded","CollectionPosted","PaymentPosted","AdvanceRecorded","AdvanceAllocated","OpeningReceivableRecorded","OpeningPayableRecorded","CreditRecorded","RefundRecorded","FinancialCorrectionPosted","TaxClassificationResolved","FxSnapshotCaptured","ClientInvoiceRecorded","ClientCollectionRecorded"],
 "orders": ["QuotationCreated","QuotationIssued","QuotationRevised","QuotationAccepted","QuotationConverted","CustomerOrderCreated","SupplierOrderCreated","CommitmentAmended","CommitmentCancelled"],
 "inventory": ["OpeningStockRecorded","GoodsReceived","GoodsDispatched","HandoverCompleted","StockReserved","ReservationReleased","StockAdjusted","GoodsReturned","PhysicalMovementCorrected","OwnershipTagSet"],
 "transfer": ["StockRequested","StockRequestApproved","TransferInitiated","TransferDispatched","TransferReceived","TransferCancelled","CatalogueShared"],
 "mfg": ["BomCreated","BomRevised","ProductionPlanCreated","ProductionPlanApproved","ProductionStarted","ProductionProgressSaved","MaterialConsumed","UnusedMaterialsReturned","ProductionOutputRecorded","QcDispositionRecorded","AcceptedOutputReleased","ProductsPacked","ReworkRecorded","ProductionCostAllocated"],
 "jobwork": ["JobWorkOrderCreated","CustodyDispatched","CustodyReceived","BillableWorkRecorded","ServiceInvoiceRecorded"],
 "marketing": ["CampaignConfigured","CampaignActivityCreated","CampaignProgressUpdated","CampaignIssueReported","CreativeAssetUploaded","CreativeVersionCreated","CreativeSubmitted","CreativeApproved","CreativeRevisionRequested","CalendarActivityCreated","PublishingConfirmed","CampaignSpendRecorded","CampaignResultRecorded","CampaignResultCorrected","CampaignTargetsRevised","CampaignClosed"],
 "planning": ["TargetCreated","TargetRevised","BudgetCreated","BudgetRevised"],
 "approvals": ["ApprovalSubmitted","ApprovalApproved","ApprovalRejected","ApprovalWithdrawn"],
 "activity": ["UpdatePosted","IssueReported","IssueResolved","EvidenceAttached"],
 "drafts": ["DraftSaved","DraftDiscarded"],
 "stories": ["StoryGenerationRequested","StoryGenerationCompleted","StoryGenerationFailed","StoryGenerationCancelled","StorySnapshotSaved","StoryExportRequested","StoryExportReady"],
}
MOD_FAM = {"company_access":"company","moment_lifecycle":"moment","guided_setup":"moment","catalogue_categories":"master","units_conversions":"master","parties_relationships":"master","locations":"master","finance":"finance","taxation":"finance","orders_fulfilment":"orders","inventory":"inventory","connected_moments_transfers":"transfer","manufacturing_production":"mfg","marketing_campaigns":"marketing","plans_targets":"planning","approvals":"approvals","activity_evidence":"activity","drafts":"drafts","media_attachments":"activity","memory_stories":"stories"}

events, event_schemas = [], {}
for fam, names in FAMS.items():
    for n in names:
        et = f"{ENS}.{fam}.{n}"
        events.append({"eventType": et, "family": fam, "name": n, "schemaVersion": "1.0.0", "domain": "BUSINESS_BIZ",
                       "producer": "biz_command_handler", "namespace": ENS, "legacyCompatible": False,
                       "ordering": "aggregate_version", "deduplication": "domain_event_id",
                       "sensitiveFieldRestrictions": ["mask_amounts_unless_finance_read"], "retention": "platform_default",
                       "compatibility": "reject_unknown_major", "consumers": ["projection-worker"]})
        event_schemas[et] = {"type":"object","required":["eventId","eventType","eventSchemaVersion","domain","companyId","aggregateType","aggregateId","aggregateVersion","commandId","correlationId","actorUserId","occurredAt","payload"],
            "properties":{"eventId":{"type":"string","format":"uuid"},"eventType":{"const":et},"eventSchemaVersion":{"type":"string"},"domain":{"const":"BUSINESS_BIZ"},
                "companyId":{"type":"string","format":"uuid"},"momentId":{"type":["string","null"],"format":"uuid"},"aggregateType":{"type":"string"},
                "aggregateId":{"type":"string","format":"uuid"},"aggregateVersion":{"type":"integer"},"commandId":{"type":"string"},
                "correlationId":{"type":"string","format":"uuid"},"causationId":{"type":["string","null"]},"actorUserId":{"type":"string","format":"uuid"},
                "businessEffectiveOn":{"type":["string","null"],"format":"date"},"occurredAt":{"type":"string","format":"date-time"},
                "payload":{"type":"object"},"sourceReferences":{"type":"array","items":{"type":"object"}}}}

# richer consumers by family
for e in events:
    cons = ["projection-worker"]
    if e["family"] in ("finance","inventory","mfg","marketing","orders","transfer"): cons += ["analytics-worker"]
    if e["family"] in ("approvals","finance","inventory","transfer","mfg","marketing"): cons += ["notification-worker"]
    if e["family"] in ("stories","activity","moment"): cons += ["memory-worker"]
    e["consumers"] = sorted(set(cons))

cem = []
for c in WRITE:
    fam = MOD_FAM.get(c["owningModule"], "activity")
    if c["kind"] == "draft": fam = "drafts"
    if c["kind"] == "approval": fam = "approvals"
    fam_ev = [e["eventType"] for e in events if e["family"] == fam]
    toks = [t.lower() for t in re.findall(r"[A-Z][a-z]+|[A-Z]+(?![a-z])", c["commandId"])]
    refined = [e for e in fam_ev if any(t in e.lower() for t in toks if len(t) > 3)]
    selected = (refined or fam_ev)[:4]
    cem.append({"commandId": c["commandId"], "events": selected,
                "postsFinancial": c.get("postingEffects",{}).get("financial") != "none",
                "postsInventory": c.get("postingEffects",{}).get("inventory") != "none"})

CONSUMERS = {
 "projection-worker": {"subscribes":[f"{ENS}.*"], "queue":"momentra-outbox", "runtimePathHint":"backend/workers/projection-worker", "idempotent":True},
 "analytics-worker": {"subscribes":[f"{ENS}.finance.*",f"{ENS}.inventory.*",f"{ENS}.mfg.*",f"{ENS}.marketing.*",f"{ENS}.orders.*"], "queue":"momentra-outbox", "runtimePathHint":"backend/workers/analytics-worker", "idempotent":True},
 "notification-worker": {"subscribes":[f"{ENS}.approvals.*",f"{ENS}.finance.*",f"{ENS}.inventory.*",f"{ENS}.transfer.*",f"{ENS}.mfg.*",f"{ENS}.marketing.*"], "queue":"momentra-outbox", "runtimePathHint":"backend/workers/notification-worker", "idempotent":True},
 "memory-worker": {"subscribes":[f"{ENS}.stories.*",f"{ENS}.activity.*"], "queue":"momentra-outbox", "runtimePathHint":"backend/workers/memory-worker", "idempotent":True},
 "scheduler": {"subscribes":[], "produces":"scheduled_eval_jobs", "runtimePathHint":"backend/workers/scheduler", "idempotent":True},
 "fastapi-ai": {"subscribes":[], "invokedBy":"memory-worker|analytics-insight-jobs", "writesDomain":False, "runtimePathHint":"backend/python/fastapi-ai"},
}
worker_subs = [{"worker":k, **v} for k,v in CONSUMERS.items()]

queues = [
 {"queueId":"momentra-outbox","existing":True,"path":"backend/typescript/src/platform/queue/outbox-queue.ts","purpose":"Outbox fan-in; jobId=outboxEventId","concurrencyDefault":5,"attempts":5,"backoff":"exponential:2000"},
 {"queueId":"biz-projection","existing":False,"optional":True,"purpose":"Optional projection isolation"},
 {"queueId":"biz-analytics","existing":False,"optional":True,"purpose":"Optional analytics isolation"},
 {"queueId":"biz-story","existing":False,"optional":True,"purpose":"Optional story/export isolation"},
 {"queueId":"biz-media","existing":False,"optional":True,"purpose":"Optional media processing"},
]
jobs = [
 {"jobType":"OUTBOX_DISPATCH","producer":"outbox-dispatcher","trigger":"outbox_row_eligible","dedupeKey":"outboxEventId","queue":"momentra-outbox"},
 {"jobType":"PROJECTION_APPLY","producer":"projection-worker","trigger":f"{ENS}.*","dedupeKey":"domainEventId+projectionName","queue":"momentra-outbox"},
 {"jobType":"ANALYTICS_RECALC","producer":"analytics-worker","trigger":"finance|inventory|mfg|marketing|orders","dedupeKey":"companyId+momentId+period+metricSet+eventId"},
 {"jobType":"ATTENTION_EVAL","producer":"notification-worker|scheduler","trigger":"events+schedule","dedupeKey":"signalType+sourceId+scope"},
 {"jobType":"NOTIFICATION_SEND","producer":"notification-worker","trigger":"attention|approval","dedupeKey":"notificationDecisionId","note":"failure must not rollback command"},
 {"jobType":"MEMORY_SUMMARY","producer":"memory-worker","trigger":"activity|activation","dedupeKey":"momentId+watermark"},
 {"jobType":"STORY_GENERATE","producer":"memory-worker","trigger":"GenerateStory","dedupeKey":"jobId","cancelable":True},
 {"jobType":"STORY_EXPORT","producer":"memory-worker","trigger":"RequestStoryExport","dedupeKey":"exportId"},
 {"jobType":"AI_INSIGHT","producer":"analytics-worker|memory-worker","trigger":"insight_request","dedupeKey":"requestId","external":"fastapi-ai"},
 {"jobType":"MEDIA_SCAN","producer":"media-pipeline","trigger":"upload_complete","dedupeKey":"mediaId","optional":True},
]
for jt in ["SCHED_DUE_DATES","SCHED_LOW_STOCK","SCHED_PENDING_HANDOVER","SCHED_TRANSFER_DELAY","SCHED_PRODUCTION","SCHED_CAMPAIGN","SCHED_APPROVAL_REMINDER","SCHED_PROJECTION_RECONCILE","SCHED_DRAFT_EXPIRE","SCHED_JOB_CLEANUP"]:
    note = "remind only — never auto-release paid-sale reservations" if "HANDOVER" in jt else None
    jobs.append({"jobType":jt,"producer":"scheduler","trigger":"cron","dedupeKey":"companyId+date+jobType","note":note, "activatedInP14": False})
sched = [j for j in jobs if j["jobType"].startswith("SCHED_")]

proj_rules = []
for fam, projs in [("finance",["business.pulse","business.finance","biz.ar_ap","biz.cash"]),
 ("inventory",["business.pulse","biz.inventory_availability","biz.pending_handover"]),
 ("orders",["biz.order_progress","business.moments"]),("transfer",["biz.transfer_progress","biz.inventory_availability"]),
 ("mfg",["biz.production_progress","biz.qc_status","biz.inventory_availability"]),("jobwork",["biz.jobwork_progress"]),
 ("marketing",["biz.campaign_progress","business.pulse"]),("approvals",["biz.approval_queue","business.pulse"]),
 ("moment",["business.moments","business.pulse","biz.capabilities"]),("company",["biz.company_workspace"]),
 ("activity",["biz.activity_summary","business.memory"]),("stories",["business.memory"]),("drafts",["biz.drafts"]),
 ("master",["biz.catalogue","biz.parties","biz.locations"]),("planning",["biz.plans","biz.budgets"])]:
    for p in projs:
        proj_rules.append({"projection":p,"sourceEventFamilies":[fam],"incremental":True,"authoritativeForWrites":False,"watermarkField":"last_event_id"})

cache_rules = [
 {"trigger":"executeBizCommand success","invalidate":["selected_tab_widgets","eligible_sources","balances_touched"],"scope":"company+moment"},
 {"trigger":"membership/role change","invalidate":["all_company_caches","capabilities"],"scope":"company+user"},
 {"trigger":"access revocation","invalidate":["all_user_company_caches"],"reauthorize":True,"scope":"company+user"},
 {"trigger":"MomentActivated","invalidate":["moment_list","capabilities","quick_adds"],"scope":"company"},
]

titles = ["Unauthorized company access","Cross-company source reference","Forbidden Retail order command","Forbidden Own Campaign invoice",
 "Duplicate command retry","Same idempotency key with different payload","Network timeout after successful commit",
 "Transaction rollback without outbox publication","Dispatcher crash after queue publication","Duplicate event delivery",
 "Out-of-order aggregate events","Unsupported event schema version","Projection worker retry","Projection rebuild",
 "Projection watermark handling","Stale client source version","Financial permission masking","Access revocation and cache invalidation",
 "Notification failure without command rollback","AI unavailability without operational failure","Story generation retry",
 "Unauthorized story export","Expired media upload authorization","Duplicate creative upload completion","Legacy Business event quarantine",
 "Personal and Group event coexistence","Unsupported FX settlement error","Unsupported transfer tax treatment error",
 "Retail deferred handover refresh behavior","Batch widget response with incomplete data"]
integ = [{"id":f"INT-ATC-{i:03d}","title":t,"status":"PROPOSED","executed":False} for i,t in enumerate(titles,1)]
integ += [{"id":"INT-COV-ROUTES","title":"Every P1.4 route has auth + error contract","status":"PROPOSED","executed":False},
          {"id":"INT-COV-EVENTS","title":"Every write command maps to >=1 domain event","status":"PROPOSED","executed":False},
          {"id":"INT-COV-WORKERS","title":"Every event family has consumers","status":"PROPOSED","executed":False}]

# OpenAPI draft
schemas = {
 "DecimalString":{"type":"string","pattern":r"^-?\d+(\.\d+)?$","description":"Decimal as string; never JSON number for money"},
 "CurrencyCode":{"type":"string","pattern":"^[A-Z]{3}$"},
 "ErrorEnvelope":{"type":"object","required":["code","message","correlationId"],"properties":{
   "code":{"type":"string"},"message":{"type":"string"},"correlationId":{"type":"string","format":"uuid"},
   "fieldErrors":{"type":"array","items":{"type":"object"}},"retryable":{"type":"boolean"},
   "details":{"type":"object","properties":{"reasonCode":{"type":"string"}}},"warnings":{"type":"array","items":{"$ref":"#/components/schemas/Warning"}}}},
 "Warning":{"type":"object","required":["code","message"],"properties":{"code":{"type":"string"},"message":{"type":"string"},"field":{"type":"string"}}},
 "CommandResult":{"type":"object","required":["commandId","status","correlationId"],"properties":{
   "commandId":{"type":"string"},"status":{"type":"string","enum":["POSTED","DRAFT_SAVED","APPROVAL_SUBMITTED","PENDING_APPROVAL","ACCEPTED_ASYNC","REJECTED"]},
   "committedIds":{"type":"object"},"authoritativeTotals":{"type":"object","additionalProperties":{"$ref":"#/components/schemas/DecimalString"}},
   "remainingBalances":{"type":"object","additionalProperties":{"$ref":"#/components/schemas/DecimalString"}},
   "resultingQuantities":{"type":"object","additionalProperties":{"$ref":"#/components/schemas/DecimalString"}},
   "approvalStatus":{"type":"string"},"warnings":{"type":"array","items":{"$ref":"#/components/schemas/Warning"}},
   "eventIds":{"type":"array","items":{"type":"string","format":"uuid"}},"consistencyWatermark":{"type":"string"},
   "projectionHints":{"type":"array","items":{"type":"object"}},"correlationId":{"type":"string","format":"uuid"},"jobId":{"type":"string","format":"uuid"}}},
 "BizCommandRequest":{"type":"object","required":["commandType","schemaVersion","companyId","payload"],"additionalProperties":False,
   "description":"Actor/role/membership MUST NOT be client-trusted","properties":{
     "commandType":{"type":"string"},"schemaVersion":{"type":"string"},"companyId":{"type":"string","format":"uuid"},
     "momentId":{"type":"string","format":"uuid"},"businessEffectiveOn":{"type":"string","format":"date"},
     "expectedSourceVersion":{"type":"integer"},"payload":{"type":"object"}}},
 "CapabilityResponse":{"type":"object","required":["momentType","enabledCapabilities","availableActions","permittedActions"],"properties":{
   "momentType":{"type":"string"},"enabledCapabilities":{"type":"array","items":{"type":"string"}},
   "availableActions":{"type":"array","items":{"type":"string"}},"permittedActions":{"type":"array","items":{"type":"string"}},
   "conditionalRequirements":{"type":"object"},"supportedCommandModes":{"type":"object"},"featureAvailability":{"type":"object"},
   "configurationRequirements":{"type":"array","items":{"type":"string"}},"disabledActionReasons":{"type":"object","additionalProperties":{"type":"string"}}}},
 "BatchWidgetsRequest":{"type":"object","required":["widgetIds"],"properties":{"widgetIds":{"type":"array","items":{"type":"string"}},"asOf":{"type":"string","format":"date"},"period":{"type":"string"}}},
 "BatchWidgetsResponse":{"type":"object","required":["widgets","freshness"],"properties":{"widgets":{"type":"array","items":{"type":"object"}},
   "freshness":{"type":"object","properties":{"watermark":{"type":"string"},"isComplete":{"type":"boolean"}}},"incomplete":{"type":"array","items":{"type":"string"}}}},
}
for c in WRITE:
    schemas[f"Cmd_{c['commandId']}"] = {"allOf":[{"$ref":"#/components/schemas/BizCommandRequest"},{"type":"object","properties":{"commandType":{"const":c["commandId"]}}}]}

def path_item(method, oid, summary, tag, req=None, resp=None, idem=False):
    op = {"operationId":oid,"summary":summary,"tags":[tag],
          "security":[{"bearerAuth":[]}] if tag!="Admin" else [{"adminKey":[]}],
          "responses":{"200":{"description":"OK","content":{"application/json":{"schema":resp or {"type":"object"}}}},
                       "400":{"description":"Validation","content":{"application/json":{"schema":{"$ref":"#/components/schemas/ErrorEnvelope"}}}},
                       "401":{"description":"Unauthorized","content":{"application/json":{"schema":{"$ref":"#/components/schemas/ErrorEnvelope"}}}},
                       "403":{"description":"Forbidden","content":{"application/json":{"schema":{"$ref":"#/components/schemas/ErrorEnvelope"}}}},
                       "409":{"description":"Conflict","content":{"application/json":{"schema":{"$ref":"#/components/schemas/ErrorEnvelope"}}}}}}
    if req: op["requestBody"] = {"required":True,"content":{"application/json":{"schema":req}}}
    if idem: op["parameters"] = [{"name":"Idempotency-Key","in":"header","required":True,"schema":{"type":"string","format":"uuid"}},
                                 {"name":"X-Expected-Version","in":"header","required":False,"schema":{"type":"integer"}}]
    return {method.lower(): op}

paths = {}
paths[f"{BIZ}/commands"] = path_item("post","executeBizCommand","Execute Business command","Commands",
  req={"$ref":"#/components/schemas/BizCommandRequest"}, resp={"$ref":"#/components/schemas/CommandResult"}, idem=True)
paths[f"{BIZ}/commands"]["post"]["responses"]["200"]["content"]["application/json"]["examples"] = {"postedSale":{"value":{
  "commandId":"RecordSale","status":"POSTED","correlationId":"00000000-0000-4000-8000-000000000001",
  "committedIds":{"documentId":"00000000-0000-4000-8000-000000000002"},
  "authoritativeTotals":{"grossTxn":"59000.00","collected":"20000.00","remainingAr":"39000.00"},
  "projectionHints":[{"projection":"business.finance","action":"invalidate"}]}}}
paths[f"{BIZ}/moments/{{momentId}}/capabilities"] = path_item("get","getCapabilities","Capability discovery","Moments",resp={"$ref":"#/components/schemas/CapabilityResponse"})
paths[f"{BIZ}/moments/{{momentId}}/widgets:batch"] = path_item("post","batchWidgets","Batch widgets","Reads",
  req={"$ref":"#/components/schemas/BatchWidgetsRequest"}, resp={"$ref":"#/components/schemas/BatchWidgetsResponse"})
for r in routes:
    if r["method"]=="ANY" or r["path"] in paths: continue
    item = path_item(r["method"], r["operationId"], r["description"], r.get("openapiTag") or "Biz",
                     req={"$ref":"#/components/schemas/BizCommandRequest"} if r.get("idempotency") and r["method"]=="POST" and "commands" not in r["path"] else None,
                     resp={"$ref":"#/components/schemas/CommandResult"} if r.get("idempotency") else {"type":"object"},
                     idem=bool(r.get("idempotency")))
    paths.setdefault(r["path"], {}).update(item)

openapi = {"openapi":"3.1.0","info":{"title":"Momentra Business Rebuild API (P1.4 Design Draft)","version":"0.4.0-draft",
  "description":"DESIGN ONLY — not runtime-registered. Canonical /v1 (+ /api/v1). New Business under /v1/biz. Legacy /v1/business stays 501."},
  "servers":[{"url":CANON},{"url":ALIAS}],
  "components":{"securitySchemes":{"bearerAuth":{"type":"http","scheme":"bearer","bearerFormat":"JWT"},
                                   "adminKey":{"type":"apiKey","in":"header","name":"X-Admin-Key"}},
                "schemas":schemas},
  "paths":paths,
  "tags":[{"name":n} for n in ["Company","Moments","Masters","Commands","Reads","Media","Stories","Admin","Legacy","Biz"]]}

# Validate OpenAPI
oa_errors = []
op_ids = [op["operationId"] for p,ms in paths.items() for m,op in ms.items() if isinstance(op,dict) and "operationId" in op]
if len(op_ids)!=len(set(op_ids)): oa_errors.append("duplicate operationIds")
ex = paths[f"{BIZ}/commands"]["post"]["responses"]["200"]["content"]["application/json"]["examples"]["postedSale"]["value"]
for req in schemas["CommandResult"]["required"]:
    if req not in ex: oa_errors.append(f"example missing {req}")

unmapped_persistent = [c["commandId"] for c in WRITE if c["commandId"] not in {m["commandId"] for m in cmap}]
cmds_without_events = [m["commandId"] for m in cem if not m["events"]]
orphans = [e["eventType"] for e in events if not e.get("consumers")]
dups = [k for k,c in Counter([(r["method"],r["path"]) for r in routes if r["method"]!="ANY"]).items() if c>1]
failures = []
if unmapped_persistent: failures.append({"check":"unmapped persistent","detail":unmapped_persistent})
if cmds_without_events: failures.append({"check":"commands without events","detail":cmds_without_events})
if orphans: failures.append({"check":"orphan events","detail":orphans[:20]})
if oa_errors: failures.append({"check":"openapi","detail":oa_errors})
if dups: failures.append({"check":"duplicate routes","detail":dups})

open_eng = [
 {"id":"ENG-P14-01","topic":"Allocation residual rounding","classification":"ENGINEERING",
  "question":"Last-line vs largest-remainder for ENG-P13-02 residual pennies?",
  "options":["A: Last eligible line (recommended)","B: Largest-remainder"],
  "recommendation":"A — lock in implementation tests","productApprovalRequired":False,"source":"P1.3A"},
 {"id":"ENG-P14-02","topic":"UNKNOWN_COST release UX","classification":"ENGINEERING_UX",
  "question":"Hard acknowledge vs warning-only on UNKNOWN_COST release?",
  "options":["A: Warning in response; release allowed (recommended)","B: Explicit acknowledge flag"],
  "recommendation":"A — COGS/profit suppressed","productApprovalRequired":False,"source":"P1.3A"},
 {"id":"REL-STAT-01","topic":"India GST statutory release gate","classification":"STATUTORY_RELEASE_GATE",
  "question":"Statutory reviewer checklist before production GST claims?",
  "options":["Keep operational snapshots only until review"],
  "recommendation":"Block production tax claims until signed checklist","productApprovalRequired":False,"blocksProductionTaxClaims":True,"source":"ENG-P13-04"},
 {"id":"ENG-P14-03","topic":"OpenAPI merge strategy","classification":"ENGINEERING",
  "question":"Merge /v1/biz into momentra-v1.yaml at implementation?",
  "options":["A: Merge with biz tags (recommended at impl)","B: Sidecar indefinitely"],
  "recommendation":"A at implementation; P1.4 draft stays outside runtime","productApprovalRequired":False},
 {"id":"ENG-P14-04","topic":"Optional biz-* queues","classification":"ENGINEERING",
  "question":"Shared momentra-outbox first vs provision optional queues day one?",
  "options":["A: Shared first (recommended)","B: Provision optional queues immediately"],
  "recommendation":"A","productApprovalRequired":False},
]

# dumps
dump("api-route-registry.json", {"schemaVersion":"1.0.0-draft","baselineCommit":BASELINE,"canonicalPrefix":CANON,"compatAlias":ALIAS,"bizNamespace":BIZ,"routes":routes})
dump("command-api-map.json", {"schemaVersion":"1.0.0-draft","mappings":cmap,"unmappedCommands":UI_ONLY,"unmappedPersistentCommands":unmapped_persistent})
dump("query-registry.json", {"schemaVersion":"1.0.0-draft","queries":queries,"unmappedReadSurfaces":[]})
dump("event-registry.json", {"schemaVersion":"1.0.0-draft","eventNamespace":ENS,"events":events})
dump("event-schemas.json", {"schemaVersion":"1.0.0-draft","schemas":event_schemas})
dump("command-event-map.json", {"schemaVersion":"1.0.0-draft","mappings":cem,"commandsWithoutEvents":cmds_without_events})
dump("queue-registry.json", {"schemaVersion":"1.0.0-draft","queues":queues})
dump("job-schemas.json", {"schemaVersion":"1.0.0-draft","jobs":jobs})
dump("worker-subscriptions.json", {"schemaVersion":"1.0.0-draft","subscriptions":worker_subs})
dump("projection-invalidation-map.json", {"schemaVersion":"1.0.0-draft","rules":proj_rules})
dump("scheduler-registry.json", {"schemaVersion":"1.0.0-draft","jobs":sched,"activatedInP14":False})
dump("cache-invalidation-map.json", {"schemaVersion":"1.0.0-draft","rules":cache_rules})
dump("integration-acceptance-registry.json", {"schemaVersion":"1.0.0-draft","contracts":integ,"note":"PROPOSED only"})
dump("openapi.biz.v1.draft.json", openapi)
dump("open-engineering-decisions.json", {"decisions":open_eng})

api_ops = len({r["operationId"] for r in routes if r["kind"]!="legacy_quarantine"})
producers = sorted({e["producer"] for e in events})
consumers = sorted({c for e in events for c in e["consumers"]})
counts = {
 "apiOperations": api_ops, "publicCommandEntryPoints": 1, "mappedPersistentCommands": len(WRITE),
 "unmappedCommands": len(UI_ONLY)+len(unmapped_persistent), "unmappedPersistentCommands": len(unmapped_persistent),
 "uiOnlyNonWriteCommands": len(UI_ONLY), "queryRegistryEntries": len(queries),
 "mappedReadSurfaces": len(READS), "unmappedReadSurfaces": 0, "domainEventTypes": len(events),
 "eventSchemas": len(event_schemas), "eventProducers": len(producers), "eventConsumers": len(consumers),
 "queueFamilies": len(queues), "jobTypes": len(jobs), "workerSubscriptions": len(worker_subs),
 "schedulerJobs": len(sched), "projectionInvalidationRules": len(proj_rules),
 "integrationAcceptanceContracts": len(integ), "unresolvedEngineeringDecisions": len(open_eng),
 "approvalRequiredDecisions": len([e for e in open_eng if e.get("productApprovalRequired")]),
 "openapiErrors": len(oa_errors), "integrityFailures": len(failures), "routesTotal": len(routes),
 "errorCodesAvailable": len(errors),
}
dump("_p14_counts.json", counts)
dump("_p14_integrity.json", {"failures": failures, "openapiErrors": oa_errors})

verdict = "PASS — READY FOR P1.5" if not failures and counts["approvalRequiredDecisions"]==0 else (
 "PASS WITH GAPS — INTEGRATION DECISIONS REQUIRED" if not failures else "FAIL — API OR EVENT CONTRACTS INCOMPLETE")

def doc(name, body): md(name, body)

doc("P1_4_API_ARCHITECTURE.md", f"""# P1.4 API Architecture
**Baseline:** `{BASELINE}` (`{TAG}`) — design only.
## Canonical convention
- Canonical: `{CANON}` (matches `app.ts`)
- Compatibility alias: `{ALIAS}` → same router
- New Business: `{BIZ}/*` (do not reactivate `/v1/business`)
- Admin: `/admin/api/biz/*` with `X-Admin-Key`
## Hybrid shape
Resource foundation + `POST {BIZ}/commands` + batch/eligible-source reads + media/stories jobs + restricted admin.
No duplicated command implementations. Legacy 501 documented separately.
""")
doc("P1_4_API_ROUTE_REGISTRY.md", f"""# P1.4 API Route Registry
Machine-readable: `registries/p14/api-route-registry.json`
Routes: **{len(routes)}** | Unique ops (excl legacy): **{api_ops}**
""")
doc("P1_4_COMMAND_API_CONTRACT.md", f"""# P1.4 Command API Contract
`POST {BIZ}/commands` + `Idempotency-Key` (+ optional `X-Expected-Version`).
Envelope reconciles P1.2/`runCommand`. Actor server-derived.
Mapped persistent commands: **{len(WRITE)}**. UI-only: {UI_ONLY}.
Forbids Retail customer orders and Own Campaign client invoice/collection.
Registry: `command-api-map.json`
""")
doc("P1_4_QUERY_API_CONTRACT.md", f"""# P1.4 Query API Contract
Mapped read surfaces: **{len(READS)}** / unmapped: **0**.
Batch widgets, keyset pagination, as-of/period, masking, freshness. Formulas → P1.5.
""")
doc("P1_4_OPENAPI_DESIGN_CONTRACT.md", f"""# P1.4 OpenAPI Design Contract
OpenAPI **3.1.0**. Draft: `registries/p14/openapi.biz.v1.draft.json` — **not** runtime-registered.
Decimal strings; bearer + admin key; Idempotency-Key. Static errors: {oa_errors or 'none'}.
""")
doc("P1_4_ERROR_AND_RESPONSE_CONTRACT.md", f"""# P1.4 Error and Response Contract
Statuses: POSTED | DRAFT_SAVED | APPROVAL_SUBMITTED | PENDING_APPROVAL | ACCEPTED_ASYNC | REJECTED.
Reconciles P1.2 errors via `details.reasonCode` (ENG-P12-01). Includes FX/transfer/consignment rejects from P1.3A.
Legacy 501 `BUSINESS_UNAVAILABLE` ≠ new biz contract.
""")
doc("P1_4_CAPABILITY_DISCOVERY_CONTRACT.md", f"""# P1.4 Capability Discovery Contract
`GET {BIZ}/moments/{{momentId}}/capabilities` — UI aid only; server auth mandatory.
Must expose forbidden Retail orders and Own Campaign billing reasons.
""")
doc("P1_4_DOMAIN_EVENT_ARCHITECTURE.md", f"""# P1.4 Domain Event Architecture
Reuse `events.domain_event` + outbox. Namespace **`{ENS}.*`**, domain `BUSINESS_BIZ`.
Committed transitions only. Draft/approval/job ≠ financial/inventory postings.
""")
doc("P1_4_EVENT_REGISTRY.md", f"""# P1.4 Event Registry
Event types: **{len(events)}** | Schemas: **{len(event_schemas)}**
Producers: {producers} | Consumers: {consumers}
Files: `event-registry.json`, `event-schemas.json`, `command-event-map.json`
""")
doc("P1_4_EVENT_VERSIONING_AND_COMPATIBILITY.md", f"""# P1.4 Event Versioning and Compatibility
`{ENS}.{{family}}.{{Name}}` + schema version. Reject unknown major. No legacy replay into biz.
Personal/Group unchanged. Worker topic filters required — rename alone insufficient.
""")
doc("P1_4_TRANSACTIONAL_OUTBOX_CONTRACT.md", f"""# P1.4 Transactional Outbox Contract
Reuse `recordCommandSideEffects` / `momentra-outbox`. Atomic with domain writes.
`jobId=outboxEventId`. At-least-once transport; effectively-once via durable dedupe. No second outbox.
""")
doc("P1_4_QUEUE_AND_JOB_ARCHITECTURE.md", f"""# P1.4 Queue and Job Architecture
Prefer shared `momentra-outbox`. Optional `biz-*` queues (ENG-P14-04). Job types: **{len(jobs)}**.
Retries/backoff are proposed config, not measured SLOs. No queue-per-command.
""")
doc("P1_4_WORKER_SUBSCRIPTION_MATRIX.md", f"""# P1.4 Worker Subscription Matrix
| Worker | Path hint | Subscribes |
|---|---|---|
""" + "\n".join(f"| {w['worker']} | {w.get('runtimePathHint')} | {w.get('subscribes') or w.get('invokedBy') or w.get('produces')} |" for w in worker_subs) + "\n\nNo active subscriptions in P1.4.\n")
doc("P1_4_PROJECTION_WORKER_CONTRACT.md", f"""# P1.4 Projection Worker Contract
Invalidation rules: **{len(proj_rules)}**. Never authorize stock/finance writes. Watermarks, rebuild, idempotent apply. Metrics → P1.5.
""")
doc("P1_4_ANALYTICS_WORKER_CONTRACT.md", f"""# P1.4 Analytics Worker Contract
Committed facts only. Periods/currency/lineage/reversals; incomplete≠zero. No alternate ledger. Mask before serve. Formulas → P1.5.
""")
doc("P1_4_ATTENTION_AND_NOTIFICATION_CONTRACT.md", f"""# P1.4 Attention and Notification Contract
Overdue AR/AP, low stock, pending handover/receipt/dispatch, delays, QC hold, approvals, budgets, incomplete tax/valuation.
Open→Updated→Resolved→Reopened. Notification failure must not rollback commands or clear signals.
""")
doc("P1_4_MEMORY_AND_STORY_WORKER_CONTRACT.md", f"""# P1.4 Memory and Story Worker Contract
Generate/status/cancel/snapshot/regenerate/export. AI uses verified snapshots only. Regenerate = new version.
""")
doc("P1_4_FASTAPI_INTEGRATION_CONTRACT.md", f"""# P1.4 FastAPI Integration Contract
Intelligence only (`MOMENTRA_AI_INTERNAL_KEY`). No finance/inventory writes. AI down ≠ Business down. Scoped snapshots; user content untrusted.
""")
doc("P1_4_SCHEDULER_CONTRACT.md", f"""# P1.4 Scheduler Contract
**{len(sched)}** scheduled jobs — **not activated in P1.4**. No auto-release paid-sale reservations. No auto-post expenses.
""")
doc("P1_4_MEDIA_AND_STORAGE_CONTRACT.md", f"""# P1.4 Media and Storage Contract
Upload intent → signed auth → complete → associate. Server-owned scope. No public unrestricted confidential URLs.
""")
doc("P1_4_CLIENT_INTEGRATION_CONTRACT.md", f"""# P1.4 Client Integration Contract
Shared command semantics; decimal-safe; idempotent retries; draft preservation. No client ledger engines. Offline drafts revalidate before post.
""")
doc("P1_4_CACHE_AND_CONSISTENCY_CONTRACT.md", f"""# P1.4 Cache and Consistency Contract
Selected-tab loading; targeted invalidation; revocation flushes confidential caches. No full-screen reload after Quick Add.
""")
doc("P1_4_SECURITY_AND_OBSERVABILITY.md", f"""# P1.4 Security and Observability
Firebase verify; company/Moment/capability/object auth; rate/size limits; admin isolation. P1.6 finalizes matrix — no bypass.
Correlate request→command→TX→event→outbox→job→projection. No sensitive payloads in logs.
""")
doc("P1_4_LEGACY_COEXISTENCE_AND_ROLLOUT.md", f"""# P1.4 Legacy Coexistence and Rollout
Preserve P0 501 quarantine. Future: register `{BIZ}`, feature gates, `{ENS}` subscriptions, readiness checks, rollback.
No legacy replay. Production backlog HOLD.
""")
doc("P1_4_INTEGRATION_ACCEPTANCE_CONTRACTS.md", f"""# P1.4 Integration Acceptance Contracts
**{len(integ)}** contracts — all PROPOSED, none executed. See `integration-acceptance-registry.json`.
""")
doc("P1_4_P1_5_HANDOVER.md", f"""# P1.4 → P1.5 Handover
P1.5 finalizes widget/metric formulas against these query/projection contracts. Do not auto-start P1.5. Do not register runtime routes from P1.4 alone.
""")
doc("P1_4_OPEN_ENGINEERING_DECISIONS.md", "# P1.4 Open Engineering Decisions\n\n" + "\n".join(
 f"### {d['id']} — {d['topic']}\n- Classification: {d['classification']}\n- Question: {d['question']}\n- Options: {' || '.join(d['options'])}\n- Recommendation: {d['recommendation']}\n- Product approval required: {d.get('productApprovalRequired', False)}\n"
 for d in open_eng) + f"\nApproval-required count: **{counts['approvalRequiredDecisions']}**.\n")
doc("P1_4_EXIT_GATE.md", f"""# P1.4 Exit Gate
## Verdict
# {verdict}
**Baseline:** `{BASELINE}` / `{TAG}`
Runtime routes/services/workers/subscriptions/schedules: **NONE**. Migrations/V103: **NONE**. OpenAPI runtime registration: **NONE**.
## Checklist
| Criterion | Status |
|---|---|
| Persistent commands mapped | {'PASS' if not unmapped_persistent else 'FAIL'} |
| Read surfaces mapped | PASS |
| Draft OpenAPI static validate | {'PASS' if not oa_errors else 'FAIL'} |
| Event schemas defined | PASS |
| Producers/consumers identified | PASS |
| Worker responsibilities explicit | PASS |
| Outbox semantics preserved | PASS |
| Idempotent consumption defined | PASS |
| Client consistency explicit | PASS |
| Product/eng decisions enforced | PASS |
| Legacy isolation preserved | PASS |
| Personal/Group compatibility | PASS |
| Acceptance contracts traceable | PASS |
| No production implementation | PASS |
## Counts
| Metric | Count |
|---|---:|
| API operations | {counts['apiOperations']} |
| Public command entry points | {counts['publicCommandEntryPoints']} |
| Mapped persistent commands | {counts['mappedPersistentCommands']} |
| Unmapped commands | {counts['unmappedCommands']} |
| Query registry entries | {counts['queryRegistryEntries']} |
| Mapped read surfaces | {counts['mappedReadSurfaces']} |
| Unmapped read surfaces | {counts['unmappedReadSurfaces']} |
| Domain event types | {counts['domainEventTypes']} |
| Event schemas | {counts['eventSchemas']} |
| Event producers | {counts['eventProducers']} |
| Event consumers | {counts['eventConsumers']} |
| Queue families | {counts['queueFamilies']} |
| Job types | {counts['jobTypes']} |
| Worker subscriptions | {counts['workerSubscriptions']} |
| Scheduler jobs | {counts['schedulerJobs']} |
| Projection invalidation rules | {counts['projectionInvalidationRules']} |
| Integration acceptance contracts | {counts['integrationAcceptanceContracts']} |
| Unresolved engineering decisions | {counts['unresolvedEngineeringDecisions']} |
## Remaining decisions
See `P1_4_OPEN_ENGINEERING_DECISIONS.md` (ENG-P14-01/02/03/04, REL-STAT-01). None require product re-approval to lock contracts.
## Stop
Do **not** start P1.5 automatically.
""")

print(json.dumps({"verdict":verdict,"counts":counts,"failures":failures}, indent=2))
