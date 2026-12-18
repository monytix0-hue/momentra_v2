/**
 * WP-P2.8 — Shared executeBizCommand dispatch (approval lifecycle + prior packages).
 * Resource routes continue to call domain handlers via runCommand; the gateway
 * uses this module so validation, allowlisting, and idempotency mirroring stay shared.
 */
import type { PoolClient } from 'pg';
import type { RequestContext } from '../../platform/request-context/context';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import { hashRequest } from '../../platform/idempotency/store';
import { runCommand } from '../../platform/transaction/run-command';
import {
  approveRequestCommand,
  configureApprovalPolicyCommand,
  rejectRequestCommand,
  submitApprovalRequestCommand,
  withdrawApprovalRequestCommand,
} from './approval-commands';
import {
  archiveBusinessDocumentCommand,
  archiveBusinessPlanCommand,
  correctBusinessUpdateCommand,
  correctCampaignResultCommand,
  createBusinessPlanCommand,
  decideCreativeApprovalCommand,
  defineBusinessTargetCommand,
  postBusinessUpdateCommand,
  recordCampaignActivityCommand,
  recordCampaignCreativeCommand,
  recordCampaignResultCommand,
  registerBusinessDocumentCommand,
  reviseBusinessPlanCommand,
  reviseBusinessTargetCommand,
  submitCreativeForApprovalCommand,
  upsertCampaignCalendarEntryCommand,
} from './closure-commands';
import { assertApprovalGateOrThrow } from './approval-policy';
import { classifyCommandRisk } from './risk-classification';
import {
  isFinanceRiskCommand,
  rejectClientRiskFactSupply,
  resolveAuthoritativeRiskFacts,
} from './risk-facts';
import {
  assignRoleCommand,
  createCompanyCommand,
  inviteCompanyMemberCommand,
  redeemCompanyInviteCommand,
  revokeAccessCommand,
  updateCompanySettingsCommand,
} from './company-commands';
import {
  assertBizIdempotencyTenantIsolation,
  mirrorBizIdempotencyExtension,
} from './command-idempotency-extension';
import {
  assertExecutableCommand,
  assertSupportedSchemaVersion,
  BIZ_COMMAND_SCHEMA_VERSION,
  type P28ImplementedCommand,
} from './command-registry';
import {
  assertAcknowledgementDoesNotOverrideIntegrity,
  parseStrict,
  rejectUntrustedActorClaims,
} from './command-validation';
import { assertActiveCompanyMember } from './membership-authz';
import {
  createCategoryCommand,
  createChannelCommand,
  createCustomerCommand,
  createLocationCommand,
  createMaterialCommand,
  createProductCommand,
  createSubcategoryCommand,
  createSupplierCommand,
  createUnitConversionCommand,
  updateProductCommand,
} from './master-commands';
import {
  activateMomentCommand,
  configureMomentCapabilitiesCommand,
  createMomentSetupDraftCommand,
  transitionMomentLifecycleCommand,
  updateAuthorizedMomentSettingsCommand,
  updateMomentSetupCommand,
} from './moment-commands';
import {
  allocateAdvanceCommand,
  recordCustomerAdvanceCommand,
  recordSupplierAdvanceCommand,
} from './advance-commands';
import {
  configureTaxProfileCommand,
  resolveIncompleteTaxClassificationCommand,
} from './tax-commands';
import { captureFxSnapshotCommand } from './fx-commands';
import { correctOrReversePostedRecordCommand } from './correction-commands';
import { recordOpeningStockCommand } from './opening-stock-commands';
import { releaseReservationCommand, reserveStockCommand } from './reservation-commands';
import {
  acceptQuotationCommand,
  convertQuotationCommand,
  createCustomerOrderCommand,
  createQuotationCommand,
  createSupplierOrderCommand,
  issueQuotationCommand,
} from './order-commands';
import {
  completeHandoverCommand,
  dispatchGoodsCommand,
  receiveGoodsCommand,
} from './fulfilment-commands';
import {
  approveStockRequestCommand,
  dispatchTransferCommand,
  receiveTransferCommand,
  requestStockTransferCommand,
} from './transfer-commands';
import { adjustStockCommand, returnGoodsCommand } from './return-adjust-commands';
import { linkInvoiceToSourceLinesCommand, recordPurchaseCommand } from './acquisition-commands';
import { recordExpenseCommand, recordSaleCommand } from './commercial-commands';
import { allocateProductionCostCommand } from './production-cost-commands';
import {
  dispatchCustodyCommand,
  receiveCustodyCommand,
  recordMaterialConsumptionCommand,
  recordProductionOutputCommand,
} from './production-commands';
import { correctPhysicalMovementCommand } from './physical-correction-commands';
import {
  recordOpeningBankCommand,
  recordOpeningCashCommand,
} from './opening-cash-bank-commands';
import {
  recordOpeningPayableCommand,
  recordOpeningReceivableCommand,
} from './obligation-commands';
import { collectMoneyCommand, paySomeoneCommand } from './settlement-commands';
import {
  acceptInviteSchema,
  activateMomentSchema,
  allocateAdvanceSchema,
  assignRoleSchema,
  type BizCommandRequestInput,
  configureApprovalPolicySchema,
  configureMomentCapabilitiesSchema,
  captureFxSnapshotSchema,
  configureTaxProfileSchema,
  correctOrReversePostedRecordSchema,
  recordOpeningStockSchema,
  releaseReservationSchema,
  reserveStockSchema,
  createQuotationSchema,
  issueQuotationSchema,
  acceptQuotationSchema,
  convertQuotationSchema,
  createCommercialOrderSchema,
  receiveGoodsSchema,
  dispatchGoodsSchema,
  completeHandoverSchema,
  requestStockTransferSchema,
  approveStockRequestSchema,
  dispatchTransferSchema,
  receiveTransferSchema,
  returnGoodsSchema,
  adjustStockSchema,
  resolveIncompleteTaxClassificationSchema,
  decideApprovalSchema,
  createCategorySchema,
  createChannelSchema,
  createCompanySchema,
  createCustomerSchema,
  createLocationSchema,
  createMaterialSchema,
  createMomentSetupDraftSchema,
  createProductSchema,
  createSubcategorySchema,
  createSupplierSchema,
  createUnitConversionSchema,
  inviteMemberSchema,
  recordAdvanceSchema,
  recordOpeningCashBankSchema,
  recordOpeningObligationSchema,
  settleObligationSchema,
  revokeAccessSchema,
  submitApprovalRequestSchema,
  transitionMomentLifecycleSchema,
  correctPhysicalMovementSchema,
  linkInvoiceToSourceLinesSchema,
  recordPurchaseSchema,
  recordSaleSchema,
  recordExpenseSchema,
  allocateProductionCostSchema,
  recordMaterialConsumptionSchema,
  recordProductionOutputSchema,
  dispatchCustodySchema,
  receiveCustodySchema,
  updateAuthorizedMomentSettingsSchema,
  updateCompanySettingsSchema,
  updateMomentSetupSchema,
  updateProductSchema,
  withdrawApprovalSchema,
} from './schemas';

export interface ExecuteBizCommandInput {
  envelope: BizCommandRequestInput;
  idempotencyKey: string;
  ctx: RequestContext;
}

function operationCodeFor(commandType: P28ImplementedCommand): string {
  return `BIZ_${commandType.toUpperCase()}`;
}

function resourceTypeFor(commandType: P28ImplementedCommand): string {
  if (commandType === 'CreateCompany' || commandType === 'UpdateCompanySettings') return 'COMPANY';
  if (commandType === 'InviteCompanyMember') return 'COMPANY_INVITE';
  if (commandType === 'RecordOpeningCash' || commandType === 'RecordOpeningBank') {
    return 'OPENING_ACCOUNT_EVIDENCE';
  }
  if (
    commandType === 'RecordOpeningReceivable' ||
    commandType === 'RecordOpeningPayable'
  ) {
    return 'OBLIGATION';
  }
  if (commandType === 'CollectMoney' || commandType === 'PaySomeone') {
    return 'SETTLEMENT';
  }
  if (
    commandType === 'RecordCustomerAdvance' ||
    commandType === 'RecordSupplierAdvance' ||
    commandType === 'AllocateAdvance'
  ) {
    return 'ADVANCE';
  }
  if (
    commandType === 'ConfigureTaxProfile' ||
    commandType === 'ResolveIncompleteTaxClassification'
  ) {
    return 'TAX_PROFILE';
  }
  if (commandType === 'CaptureFxSnapshot') {
    return 'FX_SNAPSHOT';
  }
  if (commandType === 'CorrectOrReversePostedRecord' || commandType === 'CorrectPhysicalMovement') {
    return 'CORRECTION';
  }
  if (commandType === 'RecordPurchase' || commandType === 'LinkInvoiceToSourceLines') {
    return 'ACQUISITION';
  }
  if (commandType === 'RecordSale') return 'SALE_INVOICE';
  if (commandType === 'RecordExpense') return 'OPERATING_EXPENSE';
  if (commandType === 'AllocateProductionCost') return 'PRODUCTION_COST';
  if (
    commandType === 'RecordMaterialConsumption' ||
    commandType === 'RecordProductionOutput' ||
    commandType === 'DispatchCustody' ||
    commandType === 'ReceiveCustody'
  ) {
    return 'PRODUCTION_INVENTORY';
  }
  if (
    commandType === 'RedeemCompanyInvite' ||
    commandType === 'RevokeAccess' ||
    commandType === 'AssignRole'
  ) {
    return 'COMPANY_MEMBERSHIP';
  }
  if (
    commandType.startsWith('Create') &&
    (commandType.includes('Product') ||
      commandType.includes('Material') ||
      commandType.includes('Category') ||
      commandType.includes('Customer') ||
      commandType.includes('Supplier') ||
      commandType.includes('Location') ||
      commandType.includes('Channel') ||
      commandType.includes('Unit'))
  ) {
    return 'BIZ_MASTER';
  }
  if (commandType === 'UpdateProduct') return 'BIZ_MASTER';
  if (commandType === 'ConfigureApprovalPolicy') return 'APPROVAL_POLICY';
  if (
    commandType === 'SubmitApprovalRequest' ||
    commandType === 'ApproveRequest' ||
    commandType === 'RejectRequest' ||
    commandType === 'WithdrawApprovalRequest'
  ) {
    return 'APPROVAL_REQUEST';
  }
  return 'BUSINESS_MOMENT';
}

function mergeEnvelopePayload(envelope: BizCommandRequestInput): Record<string, unknown> {
  return {
    ...envelope.payload,
    companyId: envelope.companyId,
    ...(envelope.momentId ? { momentId: envelope.momentId } : {}),
    ...(envelope.expectedSourceVersion !== undefined
      ? { expectedVersion: envelope.expectedSourceVersion }
      : {}),
    ...(envelope.ownerUserId ? { ownerUserId: envelope.ownerUserId } : {}),
    ...(envelope.actorUserId ? { actorUserId: envelope.actorUserId } : {}),
  };
}

/** Keep only listed keys so envelope merges do not break `.strict()` command schemas. */
function pick(
  data: Record<string, unknown>,
  keys: readonly string[]
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of keys) {
    if (data[key] !== undefined) out[key] = data[key];
  }
  return out;
}

/**
 * No-independent-GST: expenses / collections / payments / stock / plan / returns
 * must not accept client-supplied GST rate or tax amount fields. `pick()` alone
 * would silently drop them and post successfully — reject explicitly instead.
 */
const INDEPENDENT_GST_FIELD_KEYS = [
  'gstRate',
  'gstAmount',
  'cgstRate',
  'sgstRate',
  'igstRate',
  'cgstAmount',
  'sgstAmount',
  'igstAmount',
  'taxRate',
] as const;

function rejectIndependentGstFields(merged: Record<string, unknown>, commandType: string): void {
  const present = INDEPENDENT_GST_FIELD_KEYS.filter((k) => merged[k] !== undefined && merged[k] !== null);
  if (present.length === 0) return;
  throw new AppError(
    ErrorCode.VALIDATION_FAILED,
    `${commandType} does not accept independent GST fields.`,
    400,
    { reasonCode: 'INDEPENDENT_GST_NOT_ALLOWED', fields: present }
  );
}

/** Shared domain dispatch for gateway and approved-execution boundary. */
export async function dispatchBizDomainCommand(
  client: PoolClient,
  ctx: RequestContext,
  commandType: P28ImplementedCommand,
  merged: Record<string, unknown>
): Promise<{ result: Record<string, unknown>; resourceId: string; persistResult?: Record<string, unknown> }> {
  switch (commandType) {
    case 'CreateCompany': {
      const body = parseStrict(createCompanySchema, pick(merged, ['displayName','baseCurrencyCode','settings','ownerUserId','actorUserId','companyId']));
      const r = await createCompanyCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: r.companyId };
    }
    case 'UpdateCompanySettings': {
      const body = parseStrict(updateCompanySettingsSchema, pick(merged, ['displayName','settings','accountingCutoverOn','expectedVersion','baseCurrencyCode','status','ownerUserId','actorUserId']));
      const companyId = String(merged.companyId);
      const r = await updateCompanySettingsCommand(client, ctx, companyId, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: r.companyId };
    }
    case 'InviteCompanyMember': {
      const body = parseStrict(inviteMemberSchema, pick(merged, ['roleCode','expiresInHours','actorUserId']));
      const companyId = String(merged.companyId);
      const r = await inviteCompanyMemberCommand(client, ctx, companyId, body);
      return {
        result: r as unknown as Record<string, unknown>,
        resourceId: r.inviteId,
        persistResult: { ...(r as unknown as Record<string, unknown>), inviteCode: null, invitePath: null },
      };
    }
    case 'RedeemCompanyInvite': {
      const code =
        typeof merged.code === 'string'
          ? merged.code
          : typeof merged.inviteCode === 'string'
            ? merged.inviteCode
            : null;
      if (!code) {
        throw new AppError(ErrorCode.VALIDATION_FAILED, 'invite code is required.', 400, {
          reasonCode: 'INVALID_TYPED_PAYLOAD',
        });
      }
      const body = parseStrict(acceptInviteSchema, pick(merged, ['actorUserId']));
      const r = await redeemCompanyInviteCommand(client, ctx, code, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: r.membershipId };
    }
    case 'RevokeAccess': {
      const body = parseStrict(revokeAccessSchema, pick(merged, ['membershipId','expectedVersion','actorUserId']));
      const companyId = String(merged.companyId);
      const r = await revokeAccessCommand(client, ctx, companyId, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: r.membershipId };
    }
    case 'AssignRole': {
      const body = parseStrict(assignRoleSchema, pick(merged, ['membershipId','roleCode','expectedVersion','actorUserId','permissions','roleId']));
      const companyId = String(merged.companyId);
      const r = await assignRoleCommand(client, ctx, companyId, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: r.membershipId };
    }
    case 'CreateMomentSetupDraft': {
      const body = parseStrict(createMomentSetupDraftSchema, pick(merged, ['momentType','displayName','description','operatingModel','accessMode','setupConfig','startsAt','endsAt','companyId','momentId','ownerUserId','actorUserId']));
      const companyId = String(merged.companyId);
      const r = await createMomentSetupDraftCommand(client, ctx, companyId, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: r.momentId };
    }
    case 'UpdateMomentSetup': {
      const body = parseStrict(updateMomentSetupSchema, pick(merged, ['companyId','displayName','description','operatingModel','accessMode','setupConfig','startsAt','endsAt','expectedVersion','ownerUserId','actorUserId']));
      const companyId = String(merged.companyId);
      const momentId = typeof merged.momentId === 'string' ? merged.momentId : null;
      if (!momentId) {
        throw new AppError(ErrorCode.VALIDATION_FAILED, 'momentId is required.', 400);
      }
      const r = await updateMomentSetupCommand(client, ctx, companyId, momentId, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: r.momentId };
    }
    case 'ConfigureMomentCapabilities': {
      const body = parseStrict(configureMomentCapabilitiesSchema, pick(merged, ['companyId','capabilityCodes','expectedVersion','ownerUserId','actorUserId']));
      const companyId = String(merged.companyId);
      const momentId = String(merged.momentId);
      const r = await configureMomentCapabilitiesCommand(client, ctx, companyId, momentId, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: r.momentId };
    }
    case 'ActivateMoment': {
      const body = parseStrict(activateMomentSchema, pick(merged, ['companyId','expectedVersion','ownerUserId','actorUserId']));
      const companyId = String(merged.companyId);
      const momentId = String(merged.momentId);
      const r = await activateMomentCommand(client, ctx, companyId, momentId, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: r.momentId };
    }
    case 'UpdateAuthorizedMomentSettings': {
      const body = parseStrict(updateAuthorizedMomentSettingsSchema, pick(merged, ['companyId','displayName','description','expectedVersion','ownerUserId','actorUserId']));
      const companyId = String(merged.companyId);
      const momentId = String(merged.momentId);
      const r = await updateAuthorizedMomentSettingsCommand(client, ctx, companyId, momentId, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: r.momentId };
    }
    case 'CloseMoment':
    case 'ArchiveMoment':
    case 'ReopenMoment': {
      const body = parseStrict(
        transitionMomentLifecycleSchema,
        pick({ ...merged, command: commandType }, [
          'companyId',
          'command',
          'expectedVersion',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const companyId = String(merged.companyId);
      const momentId = String(merged.momentId);
      const r = await transitionMomentLifecycleCommand(client, ctx, companyId, momentId, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: r.momentId };
    }
    case 'CreateProduct': {
      const r = await createProductCommand(client, ctx, parseStrict(createProductSchema, pick(merged, ['companyId','momentId','displayName','skuCode','productKind','categoryId','baseUomId','defaultPrice','defaultCurrencyCode','hsnSacCode','taxClassificationCode','attributesJson','ownerUserId','actorUserId'])));
      return { result: r as unknown as Record<string, unknown>, resourceId: r.committedRecordIds[0]! };
    }
    case 'UpdateProduct': {
      const r = await updateProductCommand(client, ctx, parseStrict(updateProductSchema, pick(merged, ['companyId','momentId','productId','displayName','skuCode','productKind','categoryId','baseUomId','status','defaultPrice','defaultCurrencyCode','hsnSacCode','attributesJson','expectedVersion','ownerUserId','actorUserId'])));
      return { result: r as unknown as Record<string, unknown>, resourceId: r.committedRecordIds[0]! };
    }
    case 'CreateMaterial': {
      const r = await createMaterialCommand(client, ctx, parseStrict(createMaterialSchema, pick(merged, ['companyId','momentId','displayName','skuCode','productKind','categoryId','baseUomId','defaultPrice','defaultCurrencyCode','hsnSacCode','taxClassificationCode','attributesJson','ownerUserId','actorUserId'])));
      return { result: r as unknown as Record<string, unknown>, resourceId: r.committedRecordIds[0]! };
    }
    case 'CreateCategory': {
      const r = await createCategoryCommand(client, ctx, parseStrict(createCategorySchema, pick(merged, ['companyId','momentId','displayName','parentCategoryId','ownerUserId','actorUserId'])));
      return { result: r as unknown as Record<string, unknown>, resourceId: r.committedRecordIds[0]! };
    }
    case 'CreateSubcategory': {
      const r = await createSubcategoryCommand(client, ctx, parseStrict(createSubcategorySchema, pick(merged, ['companyId','momentId','displayName','parentCategoryId','ownerUserId','actorUserId'])));
      return { result: r as unknown as Record<string, unknown>, resourceId: r.committedRecordIds[0]! };
    }
    case 'CreateCustomer': {
      const r = await createCustomerCommand(client, ctx, parseStrict(createCustomerSchema, pick(merged, ['companyId','momentId','displayName','existingPartyId','contact','taxIds','ownerUserId','actorUserId'])));
      return { result: r as unknown as Record<string, unknown>, resourceId: r.committedRecordIds[0]! };
    }
    case 'CreateSupplier': {
      const r = await createSupplierCommand(client, ctx, parseStrict(createSupplierSchema, pick(merged, ['companyId','momentId','displayName','existingPartyId','contact','taxIds','ownerUserId','actorUserId'])));
      return { result: r as unknown as Record<string, unknown>, resourceId: r.committedRecordIds[0]! };
    }
    case 'CreateLocation': {
      const r = await createLocationCommand(client, ctx, parseStrict(createLocationSchema, pick(merged, ['companyId','momentId','displayName','locationKind','taxRegistrationId','address','ownerUserId','actorUserId'])));
      return { result: r as unknown as Record<string, unknown>, resourceId: r.committedRecordIds[0]! };
    }
    case 'CreateChannel': {
      const r = await createChannelCommand(client, ctx, parseStrict(createChannelSchema, pick(merged, ['companyId','momentId','displayName','ownerUserId','actorUserId'])));
      return { result: r as unknown as Record<string, unknown>, resourceId: r.committedRecordIds[0]! };
    }
    case 'CreateUnitConversion': {
      const r = await createUnitConversionCommand(
        client,
        ctx,
        parseStrict(createUnitConversionSchema, pick(merged, ['companyId','momentId','fromUomId','toUomId','factor','effectiveFrom','effectiveTo','ownerUserId','actorUserId']))
      );
      return { result: r as unknown as Record<string, unknown>, resourceId: r.committedRecordIds[0]! };
    }
    case 'ConfigureApprovalPolicy': {
      const body = parseStrict(
        configureApprovalPolicySchema,
        pick(merged, [
          'companyId','momentId','actionCode','currencyCode','thresholdAmount','thresholdQuantity',
          'quantityUomId','roleTemplateId','locationId','riskClass','requiresApproval',
          'effectiveFrom','effectiveTo','ruleId','expectedVersion','ownerUserId','actorUserId',
        ])
      );
      const r = await configureApprovalPolicyCommand(client, ctx, body);
      return { result: r, resourceId: String(r.ruleId) };
    }
    case 'SubmitApprovalRequest': {
      const nested =
        merged.payload && typeof merged.payload === 'object' && !Array.isArray(merged.payload)
          ? (merged.payload as Record<string, unknown>)
          : null;
      const originalPayload =
        nested && Object.keys(nested).length > 0
          ? nested
          : Object.fromEntries(
              Object.entries(merged).filter(
                ([k]) =>
                  ![
                    'companyId',
                    'momentId',
                    'actionCode',
                    'targetCommandId',
                    'currencyCode',
                    'amount',
                    'quantity',
                    'quantityUomId',
                    'locationId',
                    'riskClass',
                    'ownerUserId',
                    'actorUserId',
                    'businessEffectiveOn',
                    'commandType',
                    'payload',
                  ].includes(k)
              )
            );
      const body = parseStrict(submitApprovalRequestSchema, {
        companyId: merged.companyId,
        momentId: merged.momentId,
        actionCode: merged.actionCode,
        targetCommandId: merged.targetCommandId,
        payload: originalPayload,
        currencyCode: merged.currencyCode,
        amount: merged.amount,
        quantity: merged.quantity,
        quantityUomId: merged.quantityUomId,
        locationId: merged.locationId,
        riskClass: merged.riskClass,
        ownerUserId: merged.ownerUserId,
        actorUserId: merged.actorUserId,
      });
      const r = await submitApprovalRequestCommand(client, ctx, body);
      return { result: r, resourceId: String(r.approvalRequestId) };
    }
    case 'ApproveRequest': {
      const body = parseStrict(
        decideApprovalSchema,
        pick(merged, ['companyId','approvalRequestId','expectedVersion','decisionNote','ownerUserId','actorUserId'])
      );
      const r = await approveRequestCommand(client, ctx, body);
      return { result: r, resourceId: String(r.approvalRequestId) };
    }
    case 'RejectRequest': {
      const body = parseStrict(
        decideApprovalSchema,
        pick(merged, ['companyId','approvalRequestId','expectedVersion','decisionNote','ownerUserId','actorUserId'])
      );
      const r = await rejectRequestCommand(client, ctx, body);
      return { result: r, resourceId: String(r.approvalRequestId) };
    }
    case 'WithdrawApprovalRequest': {
      const body = parseStrict(
        withdrawApprovalSchema,
        pick(merged, ['companyId','approvalRequestId','expectedVersion','ownerUserId','actorUserId'])
      );
      const r = await withdrawApprovalRequestCommand(client, ctx, body);
      return { result: r, resourceId: String(r.approvalRequestId) };
    }
    case 'RecordOpeningCash': {
      const body = parseStrict(
        recordOpeningCashBankSchema,
        pick(merged, [
          'companyId',
          'momentId',
          'balanceStatus',
          'amount',
          'currencyCode',
          'companyAccountId',
          'verifiedZeroEvidence',
          'memo',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await recordOpeningCashCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: r.evidenceId };
    }
    case 'RecordOpeningBank': {
      const body = parseStrict(
        recordOpeningCashBankSchema,
        pick(merged, [
          'companyId',
          'momentId',
          'balanceStatus',
          'amount',
          'currencyCode',
          'companyAccountId',
          'verifiedZeroEvidence',
          'memo',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await recordOpeningBankCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: r.evidenceId };
    }
    case 'RecordOpeningReceivable': {
      const body = parseStrict(
        recordOpeningObligationSchema,
        pick(merged, [
          'companyId',
          'momentId',
          'amount',
          'currencyCode',
          'partyId',
          'originalObligationOn',
          'dueOn',
          'memo',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await recordOpeningReceivableCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: r.obligationId };
    }
    case 'RecordOpeningPayable': {
      const body = parseStrict(
        recordOpeningObligationSchema,
        pick(merged, [
          'companyId',
          'momentId',
          'amount',
          'currencyCode',
          'partyId',
          'originalObligationOn',
          'dueOn',
          'memo',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await recordOpeningPayableCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: r.obligationId };
    }
    case 'CollectMoney': {
      rejectIndependentGstFields(merged, 'CollectMoney');
      const body = parseStrict(
        settleObligationSchema,
        pick(merged, [
          'companyId',
          'momentId',
          'obligationId',
          'allocations',
          'amount',
          'currencyCode',
          'paymentAccountCode',
          'companyAccountId',
          'confirmExcessToAdvance',
          'taxTreatment',
          'businessEffectiveOn',
          'memo',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await collectMoneyCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: r.settlementId };
    }
    case 'PaySomeone': {
      rejectIndependentGstFields(merged, 'PaySomeone');
      const body = parseStrict(
        settleObligationSchema,
        pick(merged, [
          'companyId',
          'momentId',
          'obligationId',
          'allocations',
          'amount',
          'currencyCode',
          'paymentAccountCode',
          'companyAccountId',
          'confirmExcessToAdvance',
          'taxTreatment',
          'businessEffectiveOn',
          'memo',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await paySomeoneCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: r.settlementId };
    }
    case 'RecordCustomerAdvance': {
      const body = parseStrict(
        recordAdvanceSchema,
        pick(merged, [
          'companyId',
          'momentId',
          'partyId',
          'amount',
          'currencyCode',
          'paymentAccountCode',
          'companyAccountId',
          'taxTreatment',
          'businessEffectiveOn',
          'memo',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await recordCustomerAdvanceCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: r.advanceId };
    }
    case 'RecordSupplierAdvance': {
      const body = parseStrict(
        recordAdvanceSchema,
        pick(merged, [
          'companyId',
          'momentId',
          'partyId',
          'amount',
          'currencyCode',
          'paymentAccountCode',
          'companyAccountId',
          'taxTreatment',
          'businessEffectiveOn',
          'memo',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await recordSupplierAdvanceCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: r.advanceId };
    }
    case 'AllocateAdvance': {
      const body = parseStrict(
        allocateAdvanceSchema,
        pick(merged, [
          'companyId',
          'momentId',
          'advanceId',
          'currencyCode',
          'allocations',
          'confirmExcessToAdvance',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await allocateAdvanceCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: r.advanceId };
    }
    case 'ConfigureTaxProfile': {
      const body = parseStrict(
        configureTaxProfileSchema,
        pick(merged, [
          'companyId',
          'jurisdictionCode',
          'displayName',
          'adapterCode',
          'registrationNumber',
          'registrationEvidence',
          'effectiveFrom',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await configureTaxProfileCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: r.jurisdictionId };
    }
    case 'ResolveIncompleteTaxClassification': {
      const body = parseStrict(
        resolveIncompleteTaxClassificationSchema,
        pick(merged, [
          'companyId',
          'jurisdictionId',
          'sourceDocumentType',
          'sourceDocumentId',
          'treatment',
          'amount',
          'currencyCode',
          'useSuspenseTaxClassification',
          'unresolvedReason',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await resolveIncompleteTaxClassificationCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: r.taxSnapshotId };
    }
    case 'CaptureFxSnapshot': {
      const body = parseStrict(
        captureFxSnapshotSchema,
        pick(merged, [
          'companyId',
          'fromCurrency',
          'toCurrency',
          'rate',
          'effectiveAt',
          'source',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await captureFxSnapshotCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: r.fxSnapshotId };
    }
    case 'CorrectOrReversePostedRecord': {
      const body = parseStrict(
        correctOrReversePostedRecordSchema,
        pick(merged, [
          'companyId',
          'targetType',
          'targetId',
          'reason',
          'inventoryDependent',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await correctOrReversePostedRecordCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: r.correctionId };
    }
    case 'RecordOpeningStock': {
      const body = parseStrict(
        recordOpeningStockSchema,
        pick(merged, [
          'companyId',
          'momentId',
          'productId',
          'locationId',
          'quantity',
          'uomId',
          'costStatus',
          'amount',
          'currencyCode',
          'ownerKind',
          'ownerPartyId',
          'conditionCode',
          'businessEffectiveOn',
          'memo',
          'idempotencyKey',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await recordOpeningStockCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: String(r.movementId) };
    }
    case 'ReserveStock': {
      const body = parseStrict(
        reserveStockSchema,
        pick(merged, [
          'companyId',
          'momentId',
          'productId',
          'locationId',
          'quantity',
          'uomId',
          'sourceDocumentType',
          'sourceDocumentId',
          'idempotencyKey',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await reserveStockCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: String(r.reservationId) };
    }
    case 'ReleaseReservation': {
      const body = parseStrict(
        releaseReservationSchema,
        pick(merged, [
          'companyId',
          'reservationId',
          'quantity',
          'idempotencyKey',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await releaseReservationCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: String(r.reservationId) };
    }
    case 'CreateQuotation': {
      const body = parseStrict(
        createQuotationSchema,
        pick(merged, [
          'companyId',
          'momentId',
          'partyId',
          'currencyCode',
          'expiresAt',
          'lines',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await createQuotationCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: String(r.quotationId) };
    }
    case 'IssueQuotation': {
      const body = parseStrict(
        issueQuotationSchema,
        pick(merged, ['companyId', 'quotationId', 'ownerUserId', 'actorUserId'])
      );
      const r = await issueQuotationCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: String(r.quotationId) };
    }
    case 'AcceptQuotation': {
      const body = parseStrict(
        acceptQuotationSchema,
        pick(merged, ['companyId', 'quotationId', 'ownerUserId', 'actorUserId'])
      );
      const r = await acceptQuotationCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: String(r.quotationId) };
    }
    case 'ConvertQuotation': {
      const body = parseStrict(
        convertQuotationSchema,
        pick(merged, ['companyId', 'quotationId', 'lines', 'ownerUserId', 'actorUserId'])
      );
      const r = await convertQuotationCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: String(r.orderId) };
    }
    case 'CreateCustomerOrder': {
      const body = parseStrict(
        createCommercialOrderSchema,
        pick(merged, [
          'companyId',
          'momentId',
          'partyId',
          'currencyCode',
          'lines',
          'taxTreatment',
          'taxAmount',
          'notes',
          'businessEffectiveOn',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await createCustomerOrderCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: String(r.orderId) };
    }
    case 'CreateSupplierOrder': {
      const body = parseStrict(
        createCommercialOrderSchema,
        pick(merged, [
          'companyId',
          'momentId',
          'partyId',
          'currencyCode',
          'lines',
          'taxTreatment',
          'taxAmount',
          'notes',
          'businessEffectiveOn',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await createSupplierOrderCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: String(r.orderId) };
    }
    case 'ReceiveGoods': {
      rejectIndependentGstFields(merged, 'ReceiveGoods');
      const body = parseStrict(
        receiveGoodsSchema,
        pick(merged, [
          'companyId',
          'orderLineId',
          'locationId',
          'quantity',
          'costStatus',
          'amount',
          'currencyCode',
          'pendingRecognitionId',
          'businessEffectiveOn',
          'idempotencyKey',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await receiveGoodsCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: String(r.movementId) };
    }
    case 'DispatchGoods': {
      rejectIndependentGstFields(merged, 'DispatchGoods');
      const body = parseStrict(
        dispatchGoodsSchema,
        pick(merged, [
          'companyId',
          'orderLineId',
          'locationId',
          'quantity',
          'reservationId',
          'unknownCostAcknowledged',
          'businessEffectiveOn',
          'idempotencyKey',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await dispatchGoodsCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: String(r.movementId) };
    }
    case 'CompleteHandover': {
      const body = parseStrict(
        completeHandoverSchema,
        pick(merged, [
          'companyId',
          'orderLineId',
          'locationId',
          'quantity',
          'reservationId',
          'unknownCostAcknowledged',
          'businessEffectiveOn',
          'idempotencyKey',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await completeHandoverCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: String(r.movementId) };
    }
    case 'RequestStockTransfer': {
      const body = parseStrict(
        requestStockTransferSchema,
        pick(merged, [
          'companyId',
          'sourceMomentId',
          'destinationMomentId',
          'productId',
          'sourceLocationId',
          'destinationLocationId',
          'quantity',
          'uomId',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await requestStockTransferCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: String(r.transferId) };
    }
    case 'ApproveStockRequest': {
      const body = parseStrict(
        approveStockRequestSchema,
        pick(merged, ['companyId', 'transferId', 'ownerUserId', 'actorUserId'])
      );
      const r = await approveStockRequestCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: String(r.transferId) };
    }
    case 'DispatchTransfer': {
      const body = parseStrict(
        dispatchTransferSchema,
        pick(merged, [
          'companyId',
          'transferId',
          'quantity',
          'unknownCostAcknowledged',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await dispatchTransferCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: String(r.transferId) };
    }
    case 'ReceiveTransfer': {
      const body = parseStrict(
        receiveTransferSchema,
        pick(merged, ['companyId', 'transferId', 'quantity', 'ownerUserId', 'actorUserId'])
      );
      const r = await receiveTransferCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: String(r.transferId) };
    }
    case 'ReturnGoods': {
      rejectIndependentGstFields(merged, 'ReturnGoods');
      const body = parseStrict(
        returnGoodsSchema,
        pick(merged, [
          'companyId',
          'momentId',
          'sourceMovementId',
          'quantity',
          'conditionCode',
          'locationId',
          'unknownCostAcknowledged',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await returnGoodsCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: String(r.movementId) };
    }
    case 'AdjustStock': {
      rejectIndependentGstFields(merged, 'AdjustStock');
      const body = parseStrict(
        adjustStockSchema,
        pick(merged, [
          'companyId',
          'momentId',
          'productId',
          'locationId',
          'quantityDelta',
          'uomId',
          'reasonCode',
          'conditionCode',
          'unknownCostAcknowledged',
          'postFinancialWriteOff',
          'postFinancialGain',
          'gainAmount',
          'gainCurrencyCode',
          'gainEvidence',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await adjustStockCommand(client, ctx, body);
      return { result: r as unknown as Record<string, unknown>, resourceId: String(r.movementId) };
    }
    case 'RecordPurchase': {
      const body = parseStrict(
        recordPurchaseSchema,
        pick(merged, [
          'companyId',
          'momentId',
          'mode',
          'partyId',
          'productId',
          'uomId',
          'locationId',
          'quantity',
          'amount',
          'currencyCode',
          'recognitionId',
          'invoiceDocumentId',
          'invoiceLineId',
          'taxTreatment',
          'lines',
          'notes',
          'businessEffectiveOn',
          'allowPriceAdjustment',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await recordPurchaseCommand(client, ctx, body);
      return {
        result: r,
        resourceId: String(r.obligationId ?? r.matchLineId ?? r.movementId ?? r.recognitionId),
      };
    }
    case 'RecordSale': {
      const body = parseStrict(
        recordSaleSchema,
        pick(merged, [
          'companyId',
          'momentId',
          'partyId',
          'amount',
          'currencyCode',
          'taxTreatment',
          'taxAmount',
          'productId',
          'quantity',
          'uomId',
          'lines',
          'amountReceivedNow',
          'settlementCompanyAccountId',
          'physicalHandover',
          'locationId',
          'unknownCostAcknowledged',
          'notes',
          'businessEffectiveOn',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await recordSaleCommand(client, ctx, body);
      return { result: r, resourceId: String(r.saleDocumentId) };
    }
    case 'RecordExpense': {
      rejectIndependentGstFields(merged, 'RecordExpense');
      const body = parseStrict(
        recordExpenseSchema,
        pick(merged, [
          'companyId',
          'momentId',
          'amount',
          'currencyCode',
          'companyAccountId',
          'partyId',
          'categoryCode',
          'subcategoryCode',
          'description',
          'notes',
          'businessEffectiveOn',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await recordExpenseCommand(client, ctx, body);
      return { result: r, resourceId: String(r.expenseDocumentId) };
    }
    case 'AllocateProductionCost': {
      rejectIndependentGstFields(merged, 'AllocateProductionCost');
      const body = parseStrict(
        allocateProductionCostSchema,
        pick(merged, [
          'companyId',
          'momentId',
          'sourceJournalEntryId',
          'amount',
          'currencyCode',
          'businessEffectiveOn',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await allocateProductionCostCommand(client, ctx, body);
      return { result: r, resourceId: String(r.allocationId) };
    }
    case 'RecordMaterialConsumption': {
      rejectIndependentGstFields(merged, 'RecordMaterialConsumption');
      const body = parseStrict(
        recordMaterialConsumptionSchema,
        pick(merged, [
          'companyId',
          'momentId',
          'locationId',
          'lines',
          'productionBatchId',
          'customerOrderId',
          'unknownCostAcknowledged',
          'businessEffectiveOn',
          'notes',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await recordMaterialConsumptionCommand(client, ctx, body);
      return { result: r, resourceId: String(r.productionBatchId) };
    }
    case 'RecordProductionOutput': {
      rejectIndependentGstFields(merged, 'RecordProductionOutput');
      const body = parseStrict(
        recordProductionOutputSchema,
        pick(merged, [
          'companyId',
          'momentId',
          'locationId',
          'lines',
          'productionBatchId',
          'customerOrderId',
          'businessEffectiveOn',
          'notes',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await recordProductionOutputCommand(client, ctx, body);
      return { result: r, resourceId: String(r.productionBatchId) };
    }
    case 'DispatchCustody': {
      rejectIndependentGstFields(merged, 'DispatchCustody');
      const body = parseStrict(
        dispatchCustodySchema,
        pick(merged, [
          'companyId',
          'momentId',
          'locationId',
          'productId',
          'quantity',
          'uomId',
          'partyId',
          'ownershipMode',
          'productionBatchId',
          'unknownCostAcknowledged',
          'businessEffectiveOn',
          'notes',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await dispatchCustodyCommand(client, ctx, body);
      return { result: r, resourceId: String(r.movementId) };
    }
    case 'ReceiveCustody': {
      rejectIndependentGstFields(merged, 'ReceiveCustody');
      const body = parseStrict(
        receiveCustodySchema,
        pick(merged, [
          'companyId',
          'momentId',
          'locationId',
          'productId',
          'quantity',
          'uomId',
          'partyId',
          'ownershipMode',
          'productionBatchId',
          'unknownCostAcknowledged',
          'businessEffectiveOn',
          'notes',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await receiveCustodyCommand(client, ctx, body);
      return { result: r, resourceId: String(r.movementId) };
    }
    case 'LinkInvoiceToSourceLines': {
      const body = parseStrict(
        linkInvoiceToSourceLinesSchema,
        pick(merged, [
          'companyId',
          'momentId',
          'recognitionId',
          'invoiceDocumentId',
          'invoiceLineId',
          'matchedQty',
          'matchedAmount',
          'currencyCode',
          'partyId',
          'taxTreatment',
          'businessEffectiveOn',
          'allowPriceAdjustment',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await linkInvoiceToSourceLinesCommand(client, ctx, body);
      return { result: r, resourceId: String(r.matchLineId) };
    }
    case 'CorrectPhysicalMovement': {
      const body = parseStrict(
        correctPhysicalMovementSchema,
        pick(merged, [
          'companyId',
          'movementId',
          'reasonCode',
          'replacementQuantity',
          'replacementAmount',
          'currencyCode',
          'expectedSourceVersion',
          'ownerUserId',
          'actorUserId',
        ])
      );
      const r = await correctPhysicalMovementCommand(client, ctx, body);
      return { result: r, resourceId: String(r.correctionId) };
    }
    case 'CreateBusinessPlan': {
      const r = await createBusinessPlanCommand(client, ctx, merged);
      return { result: r, resourceId: r.planId };
    }
    case 'ReviseBusinessPlan': {
      const r = await reviseBusinessPlanCommand(client, ctx, merged);
      return { result: r, resourceId: r.planId };
    }
    case 'ArchiveBusinessPlan': {
      const r = await archiveBusinessPlanCommand(client, ctx, merged);
      return { result: r, resourceId: r.planId };
    }
    case 'DefineBusinessTarget': {
      const r = await defineBusinessTargetCommand(client, ctx, merged);
      return { result: r, resourceId: r.targetId };
    }
    case 'ReviseBusinessTarget': {
      const r = await reviseBusinessTargetCommand(client, ctx, merged);
      return { result: r, resourceId: r.targetId };
    }
    case 'PostBusinessUpdate': {
      const r = await postBusinessUpdateCommand(client, ctx, merged);
      return { result: r, resourceId: r.updateId };
    }
    case 'CorrectBusinessUpdate': {
      const r = await correctBusinessUpdateCommand(client, ctx, merged);
      return { result: r, resourceId: r.updateId };
    }
    case 'RegisterBusinessDocument': {
      const r = await registerBusinessDocumentCommand(client, ctx, merged);
      return { result: r, resourceId: r.documentId };
    }
    case 'ArchiveBusinessDocument': {
      const r = await archiveBusinessDocumentCommand(client, ctx, merged);
      return { result: r, resourceId: r.documentId };
    }
    case 'RecordCampaignCreative': {
      const r = await recordCampaignCreativeCommand(client, ctx, merged);
      return { result: r, resourceId: r.creativeId };
    }
    case 'UpsertCampaignCalendarEntry': {
      const r = await upsertCampaignCalendarEntryCommand(client, ctx, merged);
      return { result: r, resourceId: r.calendarEntryId };
    }
    case 'RecordCampaignActivity': {
      const r = await recordCampaignActivityCommand(client, ctx, merged);
      return { result: r, resourceId: r.activityId };
    }
    case 'RecordCampaignResult': {
      const r = await recordCampaignResultCommand(client, ctx, merged);
      return { result: r, resourceId: r.resultId };
    }
    case 'CorrectCampaignResult': {
      const r = await correctCampaignResultCommand(client, ctx, merged);
      return { result: r, resourceId: r.resultId };
    }
    case 'SubmitCreativeForApproval': {
      const r = await submitCreativeForApprovalCommand(client, ctx, merged);
      return { result: r, resourceId: r.creativeId };
    }
    case 'DecideCreativeApproval': {
      const r = await decideCreativeApprovalCommand(client, ctx, merged);
      return { result: r as Record<string, unknown>, resourceId: String((r as { approvalRequestId?: string }).approvalRequestId ?? 'creative') };
    }
    default: {
      const _exhaustive: never = commandType;
      throw new AppError(ErrorCode.VALIDATION_FAILED, `Unhandled command ${_exhaustive}.`, 400, {
        reasonCode: 'UNSUPPORTED_COMMAND',
      });
    }
  }
}

export async function executeBizCommand(input: ExecuteBizCommandInput): Promise<Record<string, unknown>> {
  const { envelope, idempotencyKey, ctx } = input;
  assertSupportedSchemaVersion(envelope.schemaVersion ?? BIZ_COMMAND_SCHEMA_VERSION);
  assertAcknowledgementDoesNotOverrideIntegrity(
    (envelope as { acknowledgements?: unknown }).acknowledgements
  );
  rejectUntrustedActorClaims(envelope, ctx.userId);

  const commandType = assertExecutableCommand(envelope.commandType);
  const merged = mergeEnvelopePayload({ ...envelope, commandType });
  const op = operationCodeFor(commandType);
  const requestHash = hashRequest({ commandType, ...merged });

  return runCommand({
    operationCode: op,
    idempotencyKey,
    body: { commandType, ...merged },
    ctx,
    resourceType: resourceTypeFor(commandType),
    onReplay: async (client, payload) => {
      // Revalidate current membership before disclosing a stored result.
      // Does not re-run the original mutation.
      const companyIdForAuth =
        envelope.companyId ??
        (typeof payload.companyId === 'string' ? payload.companyId : null);
      if (!companyIdForAuth) {
        throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Replay authorization context missing.', 403, {
          reasonCode: 'REPLAY_AUTHZ_CONTEXT_MISSING',
        });
      }
      await assertActiveCompanyMember(client, ctx, companyIdForAuth);
      await assertBizIdempotencyTenantIsolation(client, op, idempotencyKey, companyIdForAuth);
    },
    mapReplay: (payload) => {
      const redacted = { ...payload };
      if ('inviteCode' in redacted) redacted.inviteCode = null;
      if ('invitePath' in redacted) redacted.invitePath = null;
      return {
        ...redacted,
        commandId: commandType,
        correlationId: ctx.correlationId,
        schemaVersion: envelope.schemaVersion ?? BIZ_COMMAND_SCHEMA_VERSION,
      };
    },
    execute: async (client, _body) => {
      const isApprovalLifecycle =
        commandType === 'ConfigureApprovalPolicy' ||
        commandType === 'SubmitApprovalRequest' ||
        commandType === 'ApproveRequest' ||
        commandType === 'RejectRequest' ||
        commandType === 'WithdrawApprovalRequest';
      if (!isApprovalLifecycle && envelope.companyId) {
        const amount =
          typeof merged.defaultPrice === 'string' || typeof merged.defaultPrice === 'number'
            ? merged.defaultPrice
            : typeof merged.amount === 'string' || typeof merged.amount === 'number'
              ? merged.amount
              : null;
        const currency =
          typeof merged.defaultCurrencyCode === 'string'
            ? merged.defaultCurrencyCode
            : typeof merged.currencyCode === 'string'
              ? merged.currencyCode
              : 'INR';
        let riskClass: import('./risk-classification').RiskClass | null = null;
        let riskClassificationAvailable = false;
        let resolvedFacts: Record<string, unknown> = {};
        if (isFinanceRiskCommand(commandType)) {
          rejectClientRiskFactSupply(merged);
          const riskFacts = await resolveAuthoritativeRiskFacts(client, ctx, {
            commandId: commandType,
            companyId: envelope.companyId,
            payload: merged,
          });
          resolvedFacts = riskFacts.facts;
          const riskOutcome = classifyCommandRisk({
            commandId: commandType,
            companyId: envelope.companyId,
            facts: riskFacts.facts,
          });
          if (riskOutcome.status === 'CLASSIFIED') {
            riskClass = riskOutcome.evidence.result;
            riskClassificationAvailable = true;
          }
        }
        // Whole-command D-12 approval evaluation (highest component risk + full command total)
        await assertApprovalGateOrThrow(client, {
          companyId: envelope.companyId,
          momentId: envelope.momentId ?? null,
          actionCode: commandType,
          currencyCode: currency,
          amount,
          businessEffectiveOn: envelope.businessEffectiveOn ?? null,
          riskClass,
          riskClassificationAvailable,
          failClosedOnUnresolvedEvidence: isFinanceRiskCommand(commandType),
        });
        // DEC-FIN-OVERPAY-01: evaluate settlement component AND advance component D-12 policies;
        // any matching approval requirement wins.
        if (
          (commandType === 'CollectMoney' || commandType === 'PaySomeone') &&
          resolvedFacts.combinedOverpayConfirmed === true
        ) {
          const allocatedTotal =
            typeof resolvedFacts.allocatedTotal === 'string' ? resolvedFacts.allocatedTotal : null;
          const excessAmount =
            typeof resolvedFacts.excessAmount === 'string' ? resolvedFacts.excessAmount : null;
          const settlementComponentRisk: import('./risk-classification').RiskClass =
            commandType === 'CollectMoney' ? 'LOW' : 'MEDIUM';
          const advanceActionCode =
            commandType === 'CollectMoney' ? 'RecordCustomerAdvance' : 'RecordSupplierAdvance';

          await assertApprovalGateOrThrow(client, {
            companyId: envelope.companyId,
            momentId: envelope.momentId ?? null,
            actionCode: commandType,
            currencyCode: currency,
            amount: allocatedTotal,
            businessEffectiveOn: envelope.businessEffectiveOn ?? null,
            riskClass: settlementComponentRisk,
            riskClassificationAvailable: true,
            failClosedOnUnresolvedEvidence: true,
          });
          await assertApprovalGateOrThrow(client, {
            companyId: envelope.companyId,
            momentId: envelope.momentId ?? null,
            actionCode: advanceActionCode,
            currencyCode: currency,
            amount: excessAmount,
            businessEffectiveOn: envelope.businessEffectiveOn ?? null,
            riskClass: 'MEDIUM',
            riskClassificationAvailable: true,
            failClosedOnUnresolvedEvidence: true,
          });
        }
      }
      const dispatched = await dispatchBizDomainCommand(client, ctx, commandType, merged);
      const persist = dispatched.persistResult ?? dispatched.result;
      const companyIdForMirror =
        envelope.companyId ??
        (typeof persist.companyId === 'string' ? persist.companyId : dispatched.resourceId);

      await mirrorBizIdempotencyExtension(client, {
        operationCode: op,
        idempotencyKey,
        companyId: companyIdForMirror,
        momentId: envelope.momentId ?? null,
        requestHash,
        resourceType: resourceTypeFor(commandType),
        resourceId: dispatched.resourceId,
        resultJson: persist,
      });

      return {
        result: {
          ...dispatched.result,
          commandId: commandType,
          correlationId: ctx.correlationId,
          schemaVersion: envelope.schemaVersion ?? BIZ_COMMAND_SCHEMA_VERSION,
        },
        resourceId: dispatched.resourceId,
        persistResult: persist,
      };
    },
  });
}
