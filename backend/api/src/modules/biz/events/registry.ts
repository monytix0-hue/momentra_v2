/**
 * WP-P2.9 — Foundation event registry (PascalCase persistence ↔ biz.v1.* canonical).
 *
 * DB `events.domain_event.event_name` CHECK requires PascalCase.
 * Freeze canonical identifiers remain `biz.v1.<family>.<Name>`.
 * Do not silently rename; this map is the contractual bridge.
 */
import { BIZ_EVENT_NAMESPACE } from '../module';

export const BIZ_EVENT_SCHEMA_VERSION = '1.0.0' as const;
export const BIZ_ENVELOPE_DOMAIN = 'BUSINESS_BIZ' as const;

export type BizEventFamily =
  | 'company'
  | 'moment'
  | 'master'
  | 'approvals'
  | 'drafts'
  | 'activity'
  | 'governance'
  | 'finance'
  | 'tax'
  | 'inventory'
  | 'orders';

export interface BizEventDefinition {
  /** Stored PascalCase event_name (DB). */
  eventName: string;
  /** Freeze canonical eventType. Null when not in the 121-event freeze registry. */
  canonicalEventType: string | null;
  family: BizEventFamily;
  /** Freeze registration status. */
  freezeStatus: 'REGISTERED' | 'EXTENSION_EVIDENCE' | 'SECURITY_AUDIT';
  producers: readonly string[];
}

/**
 * Assigned WP-P2.9 foundation subset + known producer extensions.
 * Finance/inventory/mfg/marketing/orders remain DEFINED-only (not implemented here).
 */
export const BIZ_FOUNDATION_EVENT_DEFINITIONS: readonly BizEventDefinition[] = [
  {
    eventName: 'CompanyCreated',
    canonicalEventType: 'biz.v1.company.CompanyCreated',
    family: 'company',
    freezeStatus: 'REGISTERED',
    producers: ['CreateCompany'],
  },
  {
    eventName: 'CompanySettingsUpdated',
    canonicalEventType: 'biz.v1.company.CompanySettingsUpdated',
    family: 'company',
    freezeStatus: 'REGISTERED',
    producers: ['UpdateCompanySettings'],
  },
  {
    eventName: 'MemberInvited',
    canonicalEventType: 'biz.v1.company.MemberInvited',
    family: 'company',
    freezeStatus: 'REGISTERED',
    producers: ['InviteCompanyMember'],
  },
  {
    eventName: 'MemberJoined',
    canonicalEventType: 'biz.v1.company.MemberJoined',
    family: 'company',
    freezeStatus: 'REGISTERED',
    producers: ['RedeemCompanyInvite'],
  },
  {
    eventName: 'RoleAssigned',
    canonicalEventType: 'biz.v1.company.RoleAssigned',
    family: 'company',
    freezeStatus: 'REGISTERED',
    producers: ['AssignRole'],
  },
  {
    eventName: 'AccessRevoked',
    canonicalEventType: 'biz.v1.company.AccessRevoked',
    family: 'company',
    freezeStatus: 'REGISTERED',
    producers: ['RevokeAccess'],
  },
  {
    eventName: 'ApprovalPolicyConfigured',
    canonicalEventType: 'biz.v1.company.ApprovalPolicyConfigured',
    family: 'company',
    freezeStatus: 'REGISTERED',
    producers: ['ConfigureApprovalPolicy'],
  },
  {
    eventName: 'SetupDraftCreated',
    canonicalEventType: 'biz.v1.moment.SetupDraftCreated',
    family: 'moment',
    freezeStatus: 'REGISTERED',
    producers: ['CreateMomentSetupDraft'],
  },
  {
    eventName: 'SetupUpdated',
    canonicalEventType: 'biz.v1.moment.SetupUpdated',
    family: 'moment',
    freezeStatus: 'REGISTERED',
    producers: ['UpdateMomentSetup'],
  },
  {
    eventName: 'CapabilitiesConfigured',
    canonicalEventType: 'biz.v1.moment.CapabilitiesConfigured',
    family: 'moment',
    freezeStatus: 'REGISTERED',
    producers: ['ConfigureMomentCapabilities'],
  },
  {
    eventName: 'MomentActivated',
    canonicalEventType: 'biz.v1.moment.MomentActivated',
    family: 'moment',
    freezeStatus: 'REGISTERED',
    producers: ['ActivateMoment'],
  },
  {
    eventName: 'MomentSettingsUpdated',
    canonicalEventType: 'biz.v1.moment.MomentSettingsUpdated',
    family: 'moment',
    freezeStatus: 'REGISTERED',
    producers: ['UpdateAuthorizedMomentSettings'],
  },
  {
    eventName: 'MomentClosed',
    canonicalEventType: 'biz.v1.moment.MomentClosed',
    family: 'moment',
    freezeStatus: 'REGISTERED',
    producers: ['CloseMoment'],
  },
  {
    eventName: 'MomentArchived',
    canonicalEventType: 'biz.v1.moment.MomentArchived',
    family: 'moment',
    freezeStatus: 'REGISTERED',
    producers: ['ArchiveMoment'],
  },
  {
    eventName: 'MomentReopened',
    canonicalEventType: 'biz.v1.moment.MomentReopened',
    family: 'moment',
    freezeStatus: 'REGISTERED',
    producers: ['ReopenMoment'],
  },
  {
    eventName: 'ProductUpserted',
    canonicalEventType: 'biz.v1.master.ProductUpserted',
    family: 'master',
    freezeStatus: 'REGISTERED',
    producers: ['CreateProduct', 'UpdateProduct'],
  },
  {
    eventName: 'MaterialUpserted',
    canonicalEventType: 'biz.v1.master.MaterialUpserted',
    family: 'master',
    freezeStatus: 'REGISTERED',
    producers: ['CreateMaterial'],
  },
  {
    eventName: 'PartyUpserted',
    canonicalEventType: 'biz.v1.master.PartyUpserted',
    family: 'master',
    freezeStatus: 'REGISTERED',
    producers: ['CreateCustomer', 'CreateSupplier'],
  },
  {
    eventName: 'LocationUpserted',
    canonicalEventType: 'biz.v1.master.LocationUpserted',
    family: 'master',
    freezeStatus: 'REGISTERED',
    producers: ['CreateLocation'],
  },
  {
    eventName: 'CategoryUpserted',
    canonicalEventType: 'biz.v1.master.CategoryUpserted',
    family: 'master',
    freezeStatus: 'REGISTERED',
    producers: ['CreateCategory', 'CreateSubcategory'],
  },
  {
    eventName: 'ChannelUpserted',
    canonicalEventType: 'biz.v1.master.ChannelUpserted',
    family: 'master',
    freezeStatus: 'REGISTERED',
    producers: ['CreateChannel'],
  },
  {
    eventName: 'UnitConversionConfigured',
    canonicalEventType: 'biz.v1.master.UnitConversionConfigured',
    family: 'master',
    freezeStatus: 'REGISTERED',
    producers: ['CreateUnitConversion'],
  },
  {
    eventName: 'ApprovalSubmitted',
    canonicalEventType: 'biz.v1.approvals.ApprovalSubmitted',
    family: 'approvals',
    freezeStatus: 'REGISTERED',
    producers: ['SubmitApprovalRequest'],
  },
  {
    eventName: 'ApprovalApproved',
    canonicalEventType: 'biz.v1.approvals.ApprovalApproved',
    family: 'approvals',
    freezeStatus: 'REGISTERED',
    producers: ['ApproveRequest'],
  },
  {
    eventName: 'ApprovalRejected',
    canonicalEventType: 'biz.v1.approvals.ApprovalRejected',
    family: 'approvals',
    freezeStatus: 'REGISTERED',
    producers: ['RejectRequest'],
  },
  {
    eventName: 'ApprovalWithdrawn',
    canonicalEventType: 'biz.v1.approvals.ApprovalWithdrawn',
    family: 'approvals',
    freezeStatus: 'REGISTERED',
    producers: ['WithdrawApprovalRequest'],
  },
  /**
   * Approved-request invalidation evidence from policy mutation (WP-P2.8).
   * Not a freeze-registered eventType — retained as EXTENSION_EVIDENCE (no silent rename).
   */
  {
    eventName: 'ApprovalRequestsStaled',
    canonicalEventType: null,
    family: 'approvals',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['ConfigureApprovalPolicy'],
  },
  /**
   * Restricted-moment owner/admin bypass audit signal — security evidence, not domain fan-out.
   */
  {
    eventName: 'RestrictedMomentOwnerAdminBypass',
    canonicalEventType: null,
    family: 'governance',
    freezeStatus: 'SECURITY_AUDIT',
    producers: ['authz.moment-access'],
  },
  /**
   * AMD-D12-001 — approved-command execution evidence (synthetic/test or future wired handlers).
   * Extension evidence — not a freeze-registered finance posting event.
   */
  {
    eventName: 'ApprovedCommandExecuted',
    canonicalEventType: null,
    family: 'approvals',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['executeApprovedCommand'],
  },
  {
    eventName: 'OpeningStockRecorded',
    canonicalEventType: 'biz.v1.inventory.OpeningStockRecorded',
    family: 'inventory',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['RecordOpeningStock'],
  },
  {
    eventName: 'StockReserved',
    canonicalEventType: 'biz.v1.inventory.StockReserved',
    family: 'inventory',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['ReserveStock'],
  },
  {
    eventName: 'ReservationReleased',
    canonicalEventType: 'biz.v1.inventory.ReservationReleased',
    family: 'inventory',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['ReleaseReservation'],
  },
  {
    eventName: 'QuotationCreated',
    canonicalEventType: 'biz.v1.orders.QuotationCreated',
    family: 'orders',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['CreateQuotation'],
  },
  {
    eventName: 'QuotationIssued',
    canonicalEventType: 'biz.v1.orders.QuotationIssued',
    family: 'orders',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['IssueQuotation'],
  },
  {
    eventName: 'QuotationAccepted',
    canonicalEventType: 'biz.v1.orders.QuotationAccepted',
    family: 'orders',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['AcceptQuotation'],
  },
  {
    eventName: 'QuotationConverted',
    canonicalEventType: 'biz.v1.orders.QuotationConverted',
    family: 'orders',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['ConvertQuotation'],
  },
  {
    eventName: 'CustomerOrderCreated',
    canonicalEventType: 'biz.v1.orders.CustomerOrderCreated',
    family: 'orders',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['CreateCustomerOrder'],
  },
  {
    eventName: 'SupplierOrderCreated',
    canonicalEventType: 'biz.v1.orders.SupplierOrderCreated',
    family: 'orders',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['CreateSupplierOrder'],
  },
  {
    eventName: 'GoodsReceived',
    canonicalEventType: 'biz.v1.inventory.GoodsReceived',
    family: 'inventory',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['ReceiveGoods'],
  },
  {
    eventName: 'GoodsDispatched',
    canonicalEventType: 'biz.v1.inventory.GoodsDispatched',
    family: 'inventory',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['DispatchGoods'],
  },
  {
    eventName: 'HandoverCompleted',
    canonicalEventType: 'biz.v1.inventory.HandoverCompleted',
    family: 'inventory',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['CompleteHandover'],
  },
  {
    eventName: 'StockTransferRequested',
    canonicalEventType: 'biz.v1.inventory.StockTransferRequested',
    family: 'inventory',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['RequestStockTransfer'],
  },
  {
    eventName: 'StockTransferApproved',
    canonicalEventType: 'biz.v1.inventory.StockTransferApproved',
    family: 'inventory',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['ApproveStockRequest'],
  },
  {
    eventName: 'StockTransferDispatched',
    canonicalEventType: 'biz.v1.inventory.StockTransferDispatched',
    family: 'inventory',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['DispatchTransfer'],
  },
  {
    eventName: 'StockTransferReceived',
    canonicalEventType: 'biz.v1.inventory.StockTransferReceived',
    family: 'inventory',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['ReceiveTransfer'],
  },
  {
    eventName: 'GoodsReturned',
    canonicalEventType: 'biz.v1.inventory.GoodsReturned',
    family: 'inventory',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['ReturnGoods'],
  },
  {
    eventName: 'StockAdjusted',
    canonicalEventType: 'biz.v1.inventory.StockAdjusted',
    family: 'inventory',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['AdjustStock'],
  },
  {
    eventName: 'OpeningCashRecorded',
    canonicalEventType: 'biz.v1.finance.OpeningCashRecorded',
    family: 'finance',
    freezeStatus: 'REGISTERED',
    producers: ['RecordOpeningCash'],
  },
  {
    eventName: 'OpeningBankRecorded',
    canonicalEventType: 'biz.v1.finance.OpeningBankRecorded',
    family: 'finance',
    freezeStatus: 'REGISTERED',
    producers: ['RecordOpeningBank'],
  },
  {
    eventName: 'OpeningReceivableRecorded',
    canonicalEventType: 'biz.v1.finance.OpeningReceivableRecorded',
    family: 'finance',
    freezeStatus: 'REGISTERED',
    producers: ['RecordOpeningReceivable'],
  },
  {
    eventName: 'OpeningPayableRecorded',
    canonicalEventType: 'biz.v1.finance.OpeningPayableRecorded',
    family: 'finance',
    freezeStatus: 'REGISTERED',
    producers: ['RecordOpeningPayable'],
  },
  {
    eventName: 'MoneyCollected',
    canonicalEventType: 'biz.v1.finance.MoneyCollected',
    family: 'finance',
    freezeStatus: 'REGISTERED',
    producers: ['CollectMoney'],
  },
  {
    eventName: 'MoneyPaid',
    canonicalEventType: 'biz.v1.finance.MoneyPaid',
    family: 'finance',
    freezeStatus: 'REGISTERED',
    producers: ['PaySomeone'],
  },
  {
    eventName: 'CustomerAdvanceRecorded',
    canonicalEventType: 'biz.v1.finance.CustomerAdvanceRecorded',
    family: 'finance',
    freezeStatus: 'REGISTERED',
    producers: ['RecordCustomerAdvance'],
  },
  {
    eventName: 'SupplierAdvanceRecorded',
    canonicalEventType: 'biz.v1.finance.SupplierAdvanceRecorded',
    family: 'finance',
    freezeStatus: 'REGISTERED',
    producers: ['RecordSupplierAdvance'],
  },
  {
    eventName: 'AdvanceAllocated',
    canonicalEventType: 'biz.v1.finance.AdvanceAllocated',
    family: 'finance',
    freezeStatus: 'REGISTERED',
    producers: ['AllocateAdvance'],
  },
  {
    eventName: 'TaxProfileConfigured',
    canonicalEventType: 'biz.v1.tax.TaxProfileConfigured',
    family: 'tax',
    freezeStatus: 'REGISTERED',
    producers: ['ConfigureTaxProfile'],
  },
  {
    eventName: 'IncompleteTaxClassificationResolved',
    canonicalEventType: 'biz.v1.tax.IncompleteTaxClassificationResolved',
    family: 'tax',
    freezeStatus: 'REGISTERED',
    producers: ['ResolveIncompleteTaxClassification'],
  },
  {
    eventName: 'FxSnapshotCaptured',
    canonicalEventType: 'biz.v1.finance.FxSnapshotCaptured',
    family: 'finance',
    freezeStatus: 'REGISTERED',
    producers: ['CaptureFxSnapshot'],
  },
  {
    eventName: 'PostedRecordCorrectedOrReversed',
    canonicalEventType: 'biz.v1.finance.PostedRecordCorrectedOrReversed',
    family: 'finance',
    freezeStatus: 'REGISTERED',
    producers: ['CorrectOrReversePostedRecord'],
  },
  {
    eventName: 'PurchaseRecorded',
    canonicalEventType: 'biz.v1.finance.PurchaseRecorded',
    family: 'finance',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['RecordPurchase'],
  },
  {
    eventName: 'SaleRecorded',
    canonicalEventType: 'biz.v1.finance.SaleRecorded',
    family: 'finance',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['RecordSale'],
  },
  {
    eventName: 'ExpenseRecorded',
    canonicalEventType: 'biz.v1.finance.ExpenseRecorded',
    family: 'finance',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['RecordExpense'],
  },
  {
    eventName: 'InvoiceSourceLinesLinked',
    canonicalEventType: 'biz.v1.finance.InvoiceSourceLinesLinked',
    family: 'finance',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['LinkInvoiceToSourceLines'],
  },
  {
    eventName: 'ProductionCostAllocated',
    canonicalEventType: 'biz.v1.finance.ProductionCostAllocated',
    family: 'finance',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['AllocateProductionCost'],
  },
  {
    eventName: 'MaterialConsumed',
    canonicalEventType: 'biz.v1.inventory.MaterialConsumed',
    family: 'inventory',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['RecordMaterialConsumption'],
  },
  {
    eventName: 'ProductionOutputRecorded',
    canonicalEventType: 'biz.v1.inventory.ProductionOutputRecorded',
    family: 'inventory',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['RecordProductionOutput'],
  },
  {
    eventName: 'CustodyDispatched',
    canonicalEventType: 'biz.v1.inventory.CustodyDispatched',
    family: 'inventory',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['DispatchCustody'],
  },
  {
    eventName: 'CustodyReceived',
    canonicalEventType: 'biz.v1.inventory.CustodyReceived',
    family: 'inventory',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['ReceiveCustody'],
  },
  {
    eventName: 'PhysicalMovementCorrected',
    canonicalEventType: 'biz.v1.inventory.PhysicalMovementCorrected',
    family: 'inventory',
    freezeStatus: 'EXTENSION_EVIDENCE',
    producers: ['CorrectPhysicalMovement'],
  },
] as const;

const BY_NAME = new Map(BIZ_FOUNDATION_EVENT_DEFINITIONS.map((d) => [d.eventName, d]));

export function resolveBizEventDefinition(eventName: string): BizEventDefinition | undefined {
  return BY_NAME.get(eventName);
}

/** Outbox topic: BIZ.V1.<FAMILY>.<EVENTNAME> when freeze-registered; else PASCAL upper. */
export function bizTopicCodeForEventName(eventName: string): string {
  const def = BY_NAME.get(eventName);
  if (def?.canonicalEventType) {
    return def.canonicalEventType.toUpperCase();
  }
  return eventName.toUpperCase();
}

export function bizCanonicalEventType(eventName: string): string | null {
  return BY_NAME.get(eventName)?.canonicalEventType ?? null;
}

export function isBizV1Namespace(value: string): boolean {
  return value === BIZ_EVENT_NAMESPACE || value.startsWith(`${BIZ_EVENT_NAMESPACE}.`);
}

/** Counts for evidence / inventory reconciliation. */
export function bizFoundationEventInventory() {
  const registered = BIZ_FOUNDATION_EVENT_DEFINITIONS.filter((d) => d.freezeStatus === 'REGISTERED');
  return {
    namespace: BIZ_EVENT_NAMESPACE,
    foundationDefined: BIZ_FOUNDATION_EVENT_DEFINITIONS.length,
    freezeRegisteredBridge: registered.length,
    extensionEvidence: BIZ_FOUNDATION_EVENT_DEFINITIONS.filter((d) => d.freezeStatus === 'EXTENSION_EVIDENCE')
      .length,
    securityAudit: BIZ_FOUNDATION_EVENT_DEFINITIONS.filter((d) => d.freezeStatus === 'SECURITY_AUDIT')
      .length,
    freezeTotalEvents: 121,
    note: 'Only foundation subset is implemented as producers; remaining freeze events stay DEFINED-only.',
  };
}
