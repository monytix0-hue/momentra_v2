/**
 * WP-P2.8 — Canonical command registration (extends WP-P2.7).
 *
 * Distinguishes architecture-defined vs implemented vs registered-handler vs
 * enabled vs executable. Does not register all 130 persistent commands.
 */
import { AppError, ErrorCode } from '../../platform/errors/errors';
import {
  P28_APPROVAL_LIFECYCLE_COMMANDS,
  P28_DEFERRED_APPROVAL_DOMAIN_COMMANDS,
} from './approval-commands';
import { P26_MASTER_COMMANDS } from './master-commands';
import { P34_ADVANCE_COMMANDS } from './advance-commands';
import { P32_OPENING_CASH_BANK_COMMANDS } from './opening-cash-bank-commands';
import { P33_OBLIGATION_COMMANDS } from './obligation-commands';
import { P34_SETTLEMENT_COMMANDS } from './settlement-commands';
import { P35_TAX_COMMANDS } from './tax-commands';
import { P36_FX_COMMANDS } from './fx-commands';
import { P37_CORRECTION_COMMANDS } from './correction-commands';
import { P42_OPENING_STOCK_COMMANDS } from './opening-stock-commands';
import { P44_RESERVATION_COMMANDS } from './reservation-commands';
import { P45_ORDER_COMMANDS } from './order-commands';
import { P46_FULFILMENT_COMMANDS } from './fulfilment-commands';
import { P47_TRANSFER_COMMANDS } from './transfer-commands';
import { P48_RETURN_ADJUST_COMMANDS } from './return-adjust-commands';
import { P_ACQUISITION_COMMANDS } from './acquisition-commands';
import { P_COMMERCIAL_COMMANDS } from './commercial-commands';
import { P_PRODUCTION_COST_COMMANDS } from './production-cost-commands';
import { P_PRODUCTION_COMMANDS } from './production-commands';
import { P_PHYSICAL_CORRECTION_COMMANDS } from './physical-correction-commands';
import { P_B082_CLOSURE_COMMANDS } from './closure-commands';
import { OFFLINE_AUTHZ_WINDOWS } from './authz/offline-windows';

/**
 * Architecture-wide persistent command count.
 * Freeze 130 + AMD-FIN-002 additions (RecordOpeningCash, RecordOpeningBank, RecordSupplierAdvance) = 133.
 * UI-only excluded.
 */
export const ARCHITECTURE_PERSISTENT_COMMAND_COUNT = 133;
export const ARCHITECTURE_COMMAND_CATALOG_COUNT = 134; // includes RejectRetailOrderCreation ui_only

export const BIZ_COMMAND_SCHEMA_VERSION = 'biz.v1' as const;

export type OfflineEligibility =
  | 'OFFLINE_QUEUEABLE'
  | 'OFFLINE_QUEUEABLE_WITH_DEPENDENCIES'
  | 'LOCAL_DRAFT_ONLY'
  | 'ONLINE_REQUIRED'
  | 'NOT_APPLICABLE';

/** Implemented + enabled handlers through WP-P2.7 (resource routes + gateway). */
export const P27_IMPLEMENTED_COMMANDS = [
  'CreateCompany',
  'UpdateCompanySettings',
  'InviteCompanyMember',
  'RedeemCompanyInvite',
  'RevokeAccess',
  'AssignRole',
  'CreateMomentSetupDraft',
  'UpdateMomentSetup',
  'ConfigureMomentCapabilities',
  'ActivateMoment',
  'UpdateAuthorizedMomentSettings',
  'CloseMoment',
  'ArchiveMoment',
  'ReopenMoment',
  ...P26_MASTER_COMMANDS,
] as const;

export type P27ImplementedCommand = (typeof P27_IMPLEMENTED_COMMANDS)[number];

/**
 * Executable command set through F-P32-OPEN.
 * Name retains P28_ prefix for call-site stability; includes P2.8 approval lifecycle,
 * P3.2/AMD-FIN-002 opening cash/bank, P3.3 opening receivable/payable, P3.4 settlement foundation.
 */
export const P28_IMPLEMENTED_COMMANDS = [
  ...P27_IMPLEMENTED_COMMANDS,
  ...P28_APPROVAL_LIFECYCLE_COMMANDS,
  ...P32_OPENING_CASH_BANK_COMMANDS,
  ...P33_OBLIGATION_COMMANDS,
  ...P34_SETTLEMENT_COMMANDS,
  ...P34_ADVANCE_COMMANDS,
  ...P35_TAX_COMMANDS,
  ...P36_FX_COMMANDS,
  ...P37_CORRECTION_COMMANDS,
  ...P42_OPENING_STOCK_COMMANDS,
  ...P44_RESERVATION_COMMANDS,
  ...P45_ORDER_COMMANDS,
  ...P46_FULFILMENT_COMMANDS,
  ...P47_TRANSFER_COMMANDS,
  ...P48_RETURN_ADJUST_COMMANDS,
  ...P_ACQUISITION_COMMANDS,
  ...P_COMMERCIAL_COMMANDS,
  ...P_PRODUCTION_COST_COMMANDS,
  ...P_PRODUCTION_COMMANDS,
  ...P_PHYSICAL_CORRECTION_COMMANDS,
  ...P_B082_CLOSURE_COMMANDS,
] as const;

export type P28ImplementedCommand = (typeof P28_IMPLEMENTED_COMMANDS)[number];

/** Client aliases → registered implemented command id. */
export const COMMAND_ALIASES: Readonly<Record<string, P28ImplementedCommand>> = {
  InviteMember: 'InviteCompanyMember',
  AcceptInvite: 'RedeemCompanyInvite',
  AssignMomentRole: 'AssignRole',
  ConfigureApproval: 'ConfigureApprovalPolicy',
  SubmitApproval: 'SubmitApprovalRequest',
  WithdrawApproval: 'WithdrawApprovalRequest',
};

/**
 * Approval-bound domain commands that remain fail-closed until their engines exist.
 * Lifecycle commands are implemented in WP-P2.8 and are NOT listed here.
 */
export const APPROVAL_ENGINE_COMMANDS = [...P28_DEFERRED_APPROVAL_DOMAIN_COMMANDS] as const;

export const UI_ONLY_NONPERSISTENT_COMMANDS = ['RejectRetailOrderCreation'] as const;

/** Compact offline eligibility for implemented commands (server-side metadata only). */
export const IMPLEMENTED_OFFLINE_ELIGIBILITY: Readonly<
  Record<P28ImplementedCommand, OfflineEligibility>
> = {
  CreateCompany: 'ONLINE_REQUIRED',
  UpdateCompanySettings: 'ONLINE_REQUIRED',
  InviteCompanyMember: 'ONLINE_REQUIRED',
  RedeemCompanyInvite: 'ONLINE_REQUIRED',
  RevokeAccess: 'ONLINE_REQUIRED',
  AssignRole: 'ONLINE_REQUIRED',
  CreateMomentSetupDraft: 'ONLINE_REQUIRED',
  UpdateMomentSetup: 'ONLINE_REQUIRED',
  ConfigureMomentCapabilities: 'ONLINE_REQUIRED',
  ActivateMoment: 'ONLINE_REQUIRED',
  UpdateAuthorizedMomentSettings: 'ONLINE_REQUIRED',
  CloseMoment: 'ONLINE_REQUIRED',
  ArchiveMoment: 'ONLINE_REQUIRED',
  ReopenMoment: 'ONLINE_REQUIRED',
  CreateProduct: 'OFFLINE_QUEUEABLE_WITH_DEPENDENCIES',
  UpdateProduct: 'OFFLINE_QUEUEABLE_WITH_DEPENDENCIES',
  CreateMaterial: 'OFFLINE_QUEUEABLE_WITH_DEPENDENCIES',
  CreateCategory: 'OFFLINE_QUEUEABLE',
  CreateSubcategory: 'OFFLINE_QUEUEABLE',
  CreateCustomer: 'OFFLINE_QUEUEABLE',
  CreateSupplier: 'OFFLINE_QUEUEABLE',
  CreateLocation: 'OFFLINE_QUEUEABLE',
  CreateChannel: 'OFFLINE_QUEUEABLE',
  CreateUnitConversion: 'OFFLINE_QUEUEABLE',
  ConfigureApprovalPolicy: 'ONLINE_REQUIRED',
  SubmitApprovalRequest: 'ONLINE_REQUIRED',
  ApproveRequest: 'ONLINE_REQUIRED',
  RejectRequest: 'ONLINE_REQUIRED',
  WithdrawApprovalRequest: 'ONLINE_REQUIRED',
  RecordOpeningCash: 'ONLINE_REQUIRED',
  RecordOpeningBank: 'ONLINE_REQUIRED',
  RecordOpeningReceivable: 'ONLINE_REQUIRED',
  RecordOpeningPayable: 'ONLINE_REQUIRED',
  CollectMoney: 'ONLINE_REQUIRED',
  PaySomeone: 'ONLINE_REQUIRED',
  RecordCustomerAdvance: 'ONLINE_REQUIRED',
  RecordSupplierAdvance: 'ONLINE_REQUIRED',
  AllocateAdvance: 'ONLINE_REQUIRED',
  ConfigureTaxProfile: 'ONLINE_REQUIRED',
  ResolveIncompleteTaxClassification: 'ONLINE_REQUIRED',
  CaptureFxSnapshot: 'ONLINE_REQUIRED',
  CorrectOrReversePostedRecord: 'ONLINE_REQUIRED',
  RecordOpeningStock: 'ONLINE_REQUIRED',
  ReserveStock: 'ONLINE_REQUIRED',
  ReleaseReservation: 'ONLINE_REQUIRED',
  CreateQuotation: 'ONLINE_REQUIRED',
  IssueQuotation: 'ONLINE_REQUIRED',
  AcceptQuotation: 'ONLINE_REQUIRED',
  ConvertQuotation: 'ONLINE_REQUIRED',
  CreateCustomerOrder: 'ONLINE_REQUIRED',
  CreateSupplierOrder: 'ONLINE_REQUIRED',
  ReceiveGoods: 'ONLINE_REQUIRED',
  DispatchGoods: 'ONLINE_REQUIRED',
  CompleteHandover: 'ONLINE_REQUIRED',
  RequestStockTransfer: 'ONLINE_REQUIRED',
  ApproveStockRequest: 'ONLINE_REQUIRED',
  DispatchTransfer: 'ONLINE_REQUIRED',
  ReceiveTransfer: 'ONLINE_REQUIRED',
  ReturnGoods: 'ONLINE_REQUIRED',
  AdjustStock: 'ONLINE_REQUIRED',
  RecordPurchase: 'ONLINE_REQUIRED',
  LinkInvoiceToSourceLines: 'ONLINE_REQUIRED',
  RecordSale: 'ONLINE_REQUIRED',
  RecordExpense: 'ONLINE_REQUIRED',
  AllocateProductionCost: 'ONLINE_REQUIRED',
  RecordMaterialConsumption: 'ONLINE_REQUIRED',
  RecordProductionOutput: 'ONLINE_REQUIRED',
  DispatchCustody: 'ONLINE_REQUIRED',
  ReceiveCustody: 'ONLINE_REQUIRED',
  CorrectPhysicalMovement: 'ONLINE_REQUIRED',
  CreateBusinessPlan: 'ONLINE_REQUIRED',
  ReviseBusinessPlan: 'ONLINE_REQUIRED',
  ArchiveBusinessPlan: 'ONLINE_REQUIRED',
  DefineBusinessTarget: 'ONLINE_REQUIRED',
  ReviseBusinessTarget: 'ONLINE_REQUIRED',
  PostBusinessUpdate: 'ONLINE_REQUIRED',
  CorrectBusinessUpdate: 'ONLINE_REQUIRED',
  RegisterBusinessDocument: 'ONLINE_REQUIRED',
  ArchiveBusinessDocument: 'ONLINE_REQUIRED',
  RecordCampaignCreative: 'ONLINE_REQUIRED',
  UpsertCampaignCalendarEntry: 'ONLINE_REQUIRED',
  RecordCampaignActivity: 'ONLINE_REQUIRED',
  RecordCampaignResult: 'ONLINE_REQUIRED',
  CorrectCampaignResult: 'ONLINE_REQUIRED',
  SubmitCreativeForApproval: 'ONLINE_REQUIRED',
  DecideCreativeApproval: 'ONLINE_REQUIRED',
};

export type CommandRegistrationState =
  | 'ARCHITECTURE_DEFINED'
  | 'IMPLEMENTED'
  | 'REGISTERED_HANDLER'
  | 'ENABLED'
  | 'EXECUTABLE'
  | 'APPROVAL_BOUND_FAIL_CLOSED'
  | 'UI_ONLY_NONPERSISTENT'
  | 'UNSUPPORTED';

export function isP27ImplementedCommand(value: string): value is P27ImplementedCommand {
  return (P27_IMPLEMENTED_COMMANDS as readonly string[]).includes(value);
}

export function isP28ImplementedCommand(value: string): value is P28ImplementedCommand {
  return (P28_IMPLEMENTED_COMMANDS as readonly string[]).includes(value);
}

export function resolveCommandType(raw: string): string {
  const trimmed = raw.trim();
  return COMMAND_ALIASES[trimmed] ?? trimmed;
}

export function assertSupportedSchemaVersion(schemaVersion: string): void {
  if (schemaVersion !== BIZ_COMMAND_SCHEMA_VERSION) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `Unsupported command schema version: ${schemaVersion}.`, 400, {
      reasonCode: 'UNSUPPORTED_SCHEMA_VERSION',
      schemaVersion,
      supported: [BIZ_COMMAND_SCHEMA_VERSION],
    });
  }
}

export function classifyCommand(commandType: string): {
  resolvedType: string;
  state: CommandRegistrationState;
  offlineEligibility: OfflineEligibility | null;
} {
  const resolvedType = resolveCommandType(commandType);

  if ((UI_ONLY_NONPERSISTENT_COMMANDS as readonly string[]).includes(resolvedType)) {
    return { resolvedType, state: 'UI_ONLY_NONPERSISTENT', offlineEligibility: 'NOT_APPLICABLE' };
  }
  if ((APPROVAL_ENGINE_COMMANDS as readonly string[]).includes(resolvedType)) {
    return { resolvedType, state: 'APPROVAL_BOUND_FAIL_CLOSED', offlineEligibility: 'ONLINE_REQUIRED' };
  }
  if (isP28ImplementedCommand(resolvedType)) {
    return {
      resolvedType,
      state: 'EXECUTABLE',
      offlineEligibility: IMPLEMENTED_OFFLINE_ELIGIBILITY[resolvedType],
    };
  }
  return { resolvedType, state: 'UNSUPPORTED', offlineEligibility: null };
}

export function assertExecutableCommand(commandType: string): P28ImplementedCommand {
  const { resolvedType, state } = classifyCommand(commandType);

  if (state === 'UI_ONLY_NONPERSISTENT') {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      `${resolvedType} is UI-only and is not a persistent executable command.`,
      400,
      { reasonCode: 'UI_ONLY_NONPERSISTENT', commandType: resolvedType }
    );
  }
  if (state === 'APPROVAL_BOUND_FAIL_CLOSED') {
    throw new AppError(
      ErrorCode.APPROVAL_REQUIRED,
      `Approval-bound domain command ${resolvedType} is not available (deferred engine).`,
      403,
      { reasonCode: 'APPROVAL_DOMAIN_ENGINE_UNAVAILABLE', commandType: resolvedType }
    );
  }
  if (state !== 'EXECUTABLE' || !isP28ImplementedCommand(resolvedType)) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      `Command ${resolvedType} is not registered or not implemented.`,
      400,
      { reasonCode: 'UNSUPPORTED_COMMAND', commandType: resolvedType }
    );
  }
  return resolvedType;
}

export function commandRegistrationInventory() {
  return {
    architecturePersistentCommandCount: ARCHITECTURE_PERSISTENT_COMMAND_COUNT,
    architectureCatalogCount: ARCHITECTURE_COMMAND_CATALOG_COUNT,
    implementedCommandCount: P28_IMPLEMENTED_COMMANDS.length,
    registeredHandlerCount: P28_IMPLEMENTED_COMMANDS.length,
    enabledCommandCount: P28_IMPLEMENTED_COMMANDS.length,
    executableCommands: [...P28_IMPLEMENTED_COMMANDS],
    approvalLifecycleCommands: [...P28_APPROVAL_LIFECYCLE_COMMANDS],
    approvalFailClosedCount: APPROVAL_ENGINE_COMMANDS.length,
    uiOnlyNonpersistent: [...UI_ONLY_NONPERSISTENT_COMMANDS],
    offlineAuthzWindows: { ...OFFLINE_AUTHZ_WINDOWS },
    schemaVersion: BIZ_COMMAND_SCHEMA_VERSION,
  };
}

/** @deprecated Prefer P28_IMPLEMENTED_COMMANDS */
export const BIZ_COMMAND_OPS = P28_IMPLEMENTED_COMMANDS;
