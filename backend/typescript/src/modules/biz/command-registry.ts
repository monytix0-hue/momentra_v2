/**
 * WP-P2.7 — Canonical command registration.
 *
 * Distinguishes architecture-defined vs implemented vs registered-handler vs
 * enabled vs executable. Does not register all 130 persistent commands.
 */
import { AppError, ErrorCode } from '../../platform/errors/errors';
import { P26_MASTER_COMMANDS } from './master-commands';
import { OFFLINE_AUTHZ_WINDOWS } from './authz/offline-windows';

/** Architecture-wide persistent command count (freeze). UI-only excluded from 130. */
export const ARCHITECTURE_PERSISTENT_COMMAND_COUNT = 130;
export const ARCHITECTURE_COMMAND_CATALOG_COUNT = 131; // includes RejectRetailOrderCreation ui_only

export const BIZ_COMMAND_SCHEMA_VERSION = 'biz.v1' as const;

export type OfflineEligibility =
  | 'OFFLINE_QUEUEABLE'
  | 'OFFLINE_QUEUEABLE_WITH_DEPENDENCIES'
  | 'LOCAL_DRAFT_ONLY'
  | 'ONLINE_REQUIRED'
  | 'NOT_APPLICABLE';

/** Implemented + enabled handlers for WP-P2.7 (resource routes + gateway). */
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

/** Client aliases → registered implemented command id. */
export const COMMAND_ALIASES: Readonly<Record<string, P27ImplementedCommand>> = {
  InviteMember: 'InviteCompanyMember',
  AcceptInvite: 'RedeemCompanyInvite',
  AssignMomentRole: 'AssignRole',
};

/** Approval-kind commands — fail closed until WP-P2.8. */
export const APPROVAL_ENGINE_COMMANDS = [
  'SubmitApprovalRequest',
  'ApproveRequest',
  'RejectRequest',
  'WithdrawApprovalRequest',
  'ApproveStockRequest',
  'ApproveOrReleaseProductionPlan',
  'SubmitCreativeForApproval',
  'DecideCreativeApproval',
  'ConfigureApprovalPolicy',
] as const;

export const UI_ONLY_NONPERSISTENT_COMMANDS = ['RejectRetailOrderCreation'] as const;

/** Compact offline eligibility for implemented commands (server-side metadata only). */
export const IMPLEMENTED_OFFLINE_ELIGIBILITY: Readonly<
  Record<P27ImplementedCommand, OfflineEligibility>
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
  if (isP27ImplementedCommand(resolvedType)) {
    return {
      resolvedType,
      state: 'EXECUTABLE',
      offlineEligibility: IMPLEMENTED_OFFLINE_ELIGIBILITY[resolvedType],
    };
  }
  return { resolvedType, state: 'UNSUPPORTED', offlineEligibility: null };
}

export function assertExecutableCommand(commandType: string): P27ImplementedCommand {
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
      `Approval engine is not available for ${resolvedType} (WP-P2.8).`,
      403,
      { reasonCode: 'APPROVAL_ENGINE_UNAVAILABLE', commandType: resolvedType }
    );
  }
  if (state !== 'EXECUTABLE' || !isP27ImplementedCommand(resolvedType)) {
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
    implementedCommandCount: P27_IMPLEMENTED_COMMANDS.length,
    registeredHandlerCount: P27_IMPLEMENTED_COMMANDS.length,
    enabledCommandCount: P27_IMPLEMENTED_COMMANDS.length,
    executableCommands: [...P27_IMPLEMENTED_COMMANDS],
    approvalFailClosedCount: APPROVAL_ENGINE_COMMANDS.length,
    uiOnlyNonpersistent: [...UI_ONLY_NONPERSISTENT_COMMANDS],
    offlineAuthzWindows: { ...OFFLINE_AUTHZ_WINDOWS },
    schemaVersion: BIZ_COMMAND_SCHEMA_VERSION,
  };
}

/** @deprecated Prefer P27_IMPLEMENTED_COMMANDS */
export const BIZ_COMMAND_OPS = P27_IMPLEMENTED_COMMANDS;
