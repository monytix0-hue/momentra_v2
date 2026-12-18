/**
 * AMD-INV-001 / WP-P4.5 — Quotation + commercial order commitments.
 * No automatic revenue/AR/AP/cash/GST/stock/COGS.
 */
import { createHash, randomUUID } from 'crypto';
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { assertActiveCompanyMember } from './membership-authz';
import { normalizeRoleTemplateId } from './authz/role-templates';
import { assertAuthorized } from './authz/authorize';
import { parseQuantityDecimal } from './decimal';
import { recordBizCommandSideEffects } from './events';

const DOMAIN = 'BUSINESS';
const ORDER_MOMENT_TYPES = new Set(['TRADING_DISTRIBUTION', 'MANUFACTURING']);

export const P45_ORDER_COMMANDS = [
  'CreateQuotation',
  'IssueQuotation',
  'AcceptQuotation',
  'ConvertQuotation',
  'CreateCustomerOrder',
  'CreateSupplierOrder',
] as const;

export interface CommitmentLineInput {
  productId: string;
  quantity: string | number;
  uomId: string;
  unitPriceTxn?: string | number | null;
}

async function loadMoment(
  client: PoolClient,
  companyId: string,
  momentId: string
): Promise<{ momentType: string; lifecycleStatus: string }> {
  const r = await client.query<{ moment_type: string; lifecycle_status: string; company_id: string }>(
    `SELECT moment_type, lifecycle_status, company_id FROM biz.business_moment WHERE moment_id = $1`,
    [momentId]
  );
  const row = r.rows[0];
  if (!row || row.company_id !== companyId) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Moment not found in company.', 404, {
      reasonCode: 'MOMENT_NOT_FOUND',
    });
  }
  return { momentType: row.moment_type, lifecycleStatus: row.lifecycle_status };
}

function assertOrderEligibleMoment(momentType: string): void {
  if (momentType === 'RETAIL_STORE') {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Retail forbids new customer/purchase order and quotation creation.',
      400,
      { reasonCode: 'RETAIL_ORDER_FORBIDDEN' }
    );
  }
  if (momentType === 'CLIENT_CAMPAIGN' || momentType === 'OWN_BUSINESS_CAMPAIGN') {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Campaign moments forbid inventory/stock-order commitments.',
      400,
      { reasonCode: 'CAMPAIGN_ORDER_FORBIDDEN', momentType }
    );
  }
  if (!ORDER_MOMENT_TYPES.has(momentType)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `Moment type ${momentType} cannot create orders.`, 400, {
      reasonCode: 'MOMENT_TYPE_NOT_APPLICABLE',
      momentType,
    });
  }
}

async function assertParty(
  client: PoolClient,
  companyId: string,
  partyId: string,
  expectedKind: 'CUSTOMER' | 'SUPPLIER'
): Promise<void> {
  const r = await client.query<{ company_id: string; party_kind: string; status: string }>(
    `SELECT company_id, party_kind, status FROM biz.party WHERE party_id = $1`,
    [partyId]
  );
  const p = r.rows[0];
  if (!p || p.company_id !== companyId) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Party not found in company.', 404, {
      reasonCode: 'PARTY_NOT_FOUND',
    });
  }
  if (p.party_kind !== expectedKind) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `Party must be ${expectedKind}.`, 400, {
      reasonCode: 'PARTY_KIND_MISMATCH',
    });
  }
}

async function assertProductUom(
  client: PoolClient,
  companyId: string,
  productId: string,
  uomId: string
): Promise<void> {
  const r = await client.query<{ company_id: string; status: string; base_uom_id: string }>(
    `SELECT company_id, status, base_uom_id::text FROM biz.product WHERE product_id = $1`,
    [productId]
  );
  const p = r.rows[0];
  if (!p || p.company_id !== companyId) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Product not found in company.', 404, {
      reasonCode: 'PRODUCT_NOT_FOUND',
    });
  }
  if (p.status !== 'ACTIVE') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Product is not active.', 400, {
      reasonCode: 'PRODUCT_INACTIVE',
    });
  }
  if (p.base_uom_id !== uomId) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Line UOM must match product base UOM.', 400, {
      reasonCode: 'UOM_MUST_MATCH_PRODUCT_BASE',
    });
  }
}

function authz(
  ctx: RequestContext,
  companyId: string,
  roleId: string,
  action: string,
  momentId?: string
) {
  assertAuthorized({
    actorUserId: ctx.userId,
    companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    action,
    requiredPermissions: ['PERM-ORD-WRITE'],
    resource: {
      companyId,
      momentId,
      financialSensitivity: 'operational',
      capabilityAvailable: true,
      state: 'ACTIVE',
    },
  });
}

async function insertOrder(
  client: PoolClient,
  input: {
    companyId: string;
    momentId: string;
    orderSide: 'CUSTOMER' | 'SUPPLIER';
    partyId: string;
    currencyCode: string;
    lines: CommitmentLineInput[];
    actorUserId: string;
    sourceQuotationId?: string | null;
    sourceQuotationVersionId?: string | null;
    sourceLineMap?: Map<number, string>;
  }
): Promise<{ orderId: string; lineIds: string[] }> {
  const orderId = randomUUID();
  await client.query(
    `INSERT INTO biz.commercial_order (
       order_id, company_id, moment_id, order_side, party_id, status, txn_currency_code,
       source_quotation_id, source_quotation_version_id, created_by_user_id, updated_by_user_id
     ) VALUES ($1,$2,$3,$4,$5,'OPEN',$6,$7,$8,$9,$9)`,
    [
      orderId,
      input.companyId,
      input.momentId,
      input.orderSide,
      input.partyId,
      input.currencyCode,
      input.sourceQuotationId ?? null,
      input.sourceQuotationVersionId ?? null,
      input.actorUserId,
    ]
  );
  const lineIds: string[] = [];
  let lineNo = 1;
  for (const line of input.lines) {
    await assertProductUom(client, input.companyId, line.productId, line.uomId);
    const qty = parseQuantityDecimal(line.quantity, { field: 'quantity' });
    const lineId = randomUUID();
    await client.query(
      `INSERT INTO biz.order_line (
         order_line_id, order_id, company_id, line_no, product_id, uom_id, ordered_qty,
         source_quotation_line_id
       ) VALUES ($1,$2,$3,$4,$5,$6,$7::numeric,$8)`,
      [
        lineId,
        orderId,
        input.companyId,
        lineNo,
        line.productId,
        line.uomId,
        qty,
        input.sourceLineMap?.get(lineNo) ?? null,
      ]
    );
    lineIds.push(lineId);
    lineNo += 1;
  }
  return { orderId, lineIds };
}

export async function createQuotationCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: {
    companyId: string;
    momentId: string;
    partyId: string;
    currencyCode?: string | null;
    expiresAt?: string | null;
    lines: CommitmentLineInput[];
  }
): Promise<Record<string, unknown>> {
  const access = await assertActiveCompanyMember(client, ctx, body.companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  if (!roleId) throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  authz(ctx, body.companyId, roleId, 'CreateQuotation', body.momentId);

  const moment = await loadMoment(client, body.companyId, body.momentId);
  assertOrderEligibleMoment(moment.momentType);
  await assertParty(client, body.companyId, body.partyId, 'CUSTOMER');
  if (!body.lines?.length) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Quotation requires at least one line.', 400, {
      reasonCode: 'QUOTATION_LINES_REQUIRED',
    });
  }

  const currency = (body.currencyCode ?? access.company.baseCurrencyCode).toUpperCase();
  const quotationId = randomUUID();
  const versionId = randomUUID();
  const payloadHash = createHash('sha256')
    .update(JSON.stringify({ partyId: body.partyId, lines: body.lines, currency }))
    .digest('hex');

  await client.query(
    `INSERT INTO biz.quotation (
       quotation_id, company_id, moment_id, party_id, status, current_version_no, txn_currency_code,
       expires_at, created_by_user_id, updated_by_user_id
     ) VALUES ($1,$2,$3,$4,'DRAFT',1,$5,$6,$7,$7)`,
    [quotationId, body.companyId, body.momentId, body.partyId, currency, body.expiresAt ?? null, ctx.userId]
  );
  await client.query(
    `INSERT INTO biz.quotation_version (
       quotation_version_id, quotation_id, company_id, version_no, payload_hash, totals_json,
       created_by_user_id, updated_by_user_id
     ) VALUES ($1,$2,$3,1,$4,'{}'::jsonb,$5,$5)`,
    [versionId, quotationId, body.companyId, payloadHash, ctx.userId]
  );

  let lineNo = 1;
  for (const line of body.lines) {
    await assertProductUom(client, body.companyId, line.productId, line.uomId);
    const qty = parseQuantityDecimal(line.quantity, { field: 'quantity' });
    await client.query(
      `INSERT INTO biz.quotation_line (
         quotation_line_id, quotation_version_id, company_id, line_no, product_id, quantity, uom_id, unit_price_txn
       ) VALUES ($1,$2,$3,$4,$5,$6::numeric,$7,$8::numeric)`,
      [
        randomUUID(),
        versionId,
        body.companyId,
        lineNo,
        line.productId,
        qty,
        line.uomId,
        line.unitPriceTxn ?? null,
      ]
    );
    lineNo += 1;
  }

  const snapshot = {
    quotationId,
    quotationVersionId: versionId,
    companyId: body.companyId,
    momentId: body.momentId,
    partyId: body.partyId,
    status: 'DRAFT',
    versionNo: 1,
    currencyCode: currency,
    lineCount: body.lines.length,
  };
  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'CreateQuotation',
    companyId: body.companyId,
    momentId: body.momentId,
    eventName: 'QuotationCreated',
    domainCode: DOMAIN,
    aggregateType: 'QUOTATION',
    aggregateId: quotationId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_CREATE_QUOTATION',
    auditResourceType: 'QUOTATION',
    auditResourceId: quotationId,
    afterSnapshot: snapshot,
  });
  return { commandId: 'CreateQuotation', ...snapshot, domainEventId, postsFinancial: false, postsInventory: false };
}

export async function issueQuotationCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: { companyId: string; quotationId: string }
): Promise<Record<string, unknown>> {
  const access = await assertActiveCompanyMember(client, ctx, body.companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  if (!roleId) throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  authz(ctx, body.companyId, roleId, 'IssueQuotation');

  const q = await client.query<{
    quotation_id: string;
    company_id: string;
    moment_id: string;
    status: string;
    current_version_no: number;
    expires_at: Date | null;
  }>(
    `SELECT quotation_id, company_id, moment_id, status, current_version_no, expires_at
     FROM biz.quotation WHERE quotation_id = $1 FOR UPDATE`,
    [body.quotationId]
  );
  const row = q.rows[0];
  if (!row || row.company_id !== body.companyId) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Quotation not found.', 404, {
      reasonCode: 'QUOTATION_NOT_FOUND',
    });
  }
  if (row.status !== 'DRAFT') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Only DRAFT quotations can be issued.', 400, {
      reasonCode: 'QUOTATION_NOT_DRAFT',
      status: row.status,
    });
  }
  await client.query(
    `UPDATE biz.quotation SET status='ISSUED', updated_at=now(), updated_by_user_id=$2 WHERE quotation_id=$1`,
    [body.quotationId, ctx.userId]
  );
  await client.query(
    `UPDATE biz.quotation_version SET issued_at=now(), updated_at=now(), updated_by_user_id=$3
     WHERE quotation_id=$1 AND version_no=$2`,
    [body.quotationId, row.current_version_no, ctx.userId]
  );
  const snapshot = {
    quotationId: body.quotationId,
    companyId: body.companyId,
    momentId: row.moment_id,
    status: 'ISSUED',
    versionNo: row.current_version_no,
  };
  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'IssueQuotation',
    companyId: body.companyId,
    momentId: row.moment_id,
    eventName: 'QuotationIssued',
    domainCode: DOMAIN,
    aggregateType: 'QUOTATION',
    aggregateId: body.quotationId,
    aggregateVersion: 2,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_ISSUE_QUOTATION',
    auditResourceType: 'QUOTATION',
    auditResourceId: body.quotationId,
    afterSnapshot: snapshot,
  });
  return { commandId: 'IssueQuotation', ...snapshot, domainEventId, postsFinancial: false, postsInventory: false };
}

export async function acceptQuotationCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: { companyId: string; quotationId: string }
): Promise<Record<string, unknown>> {
  const access = await assertActiveCompanyMember(client, ctx, body.companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  if (!roleId) throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  authz(ctx, body.companyId, roleId, 'AcceptQuotation');

  const q = await client.query<{
    quotation_id: string;
    company_id: string;
    moment_id: string;
    status: string;
    expires_at: Date | null;
  }>(
    `SELECT quotation_id, company_id, moment_id, status, expires_at
     FROM biz.quotation WHERE quotation_id = $1 FOR UPDATE`,
    [body.quotationId]
  );
  const row = q.rows[0];
  if (!row || row.company_id !== body.companyId) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Quotation not found.', 404, {
      reasonCode: 'QUOTATION_NOT_FOUND',
    });
  }
  if (row.status !== 'ISSUED') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Only ISSUED quotations can be accepted.', 400, {
      reasonCode: 'QUOTATION_NOT_ISSUED',
      status: row.status,
    });
  }
  if (row.expires_at && row.expires_at.getTime() < Date.now()) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Quotation expired; revise/reissue required.', 400, {
      reasonCode: 'QUOTATION_EXPIRED',
    });
  }
  await client.query(
    `UPDATE biz.quotation SET status='ACCEPTED', updated_at=now(), updated_by_user_id=$2 WHERE quotation_id=$1`,
    [body.quotationId, ctx.userId]
  );
  const snapshot = {
    quotationId: body.quotationId,
    companyId: body.companyId,
    momentId: row.moment_id,
    status: 'ACCEPTED',
  };
  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'AcceptQuotation',
    companyId: body.companyId,
    momentId: row.moment_id,
    eventName: 'QuotationAccepted',
    domainCode: DOMAIN,
    aggregateType: 'QUOTATION',
    aggregateId: body.quotationId,
    aggregateVersion: 3,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_ACCEPT_QUOTATION',
    auditResourceType: 'QUOTATION',
    auditResourceId: body.quotationId,
    afterSnapshot: snapshot,
  });
  return { commandId: 'AcceptQuotation', ...snapshot, domainEventId, postsFinancial: false, postsInventory: false };
}

export async function convertQuotationCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: {
    companyId: string;
    quotationId: string;
    lines?: Array<{ quotationLineId: string; quantity: string | number }>;
  }
): Promise<Record<string, unknown>> {
  const access = await assertActiveCompanyMember(client, ctx, body.companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  if (!roleId) throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  authz(ctx, body.companyId, roleId, 'ConvertQuotation');

  const q = await client.query<{
    quotation_id: string;
    company_id: string;
    moment_id: string;
    party_id: string;
    status: string;
    current_version_no: number;
    txn_currency_code: string;
    expires_at: Date | null;
  }>(
    `SELECT quotation_id, company_id, moment_id, party_id, status, current_version_no,
            txn_currency_code, expires_at
     FROM biz.quotation WHERE quotation_id = $1 FOR UPDATE`,
    [body.quotationId]
  );
  const row = q.rows[0];
  if (!row || row.company_id !== body.companyId) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Quotation not found.', 404, {
      reasonCode: 'QUOTATION_NOT_FOUND',
    });
  }
  if (row.status !== 'ACCEPTED' && row.status !== 'PARTIALLY_CONVERTED') {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Convert requires ACCEPTED or PARTIALLY_CONVERTED quotation.',
      400,
      { reasonCode: 'QUOTATION_NOT_CONVERTIBLE', status: row.status }
    );
  }
  if (row.expires_at && row.expires_at.getTime() < Date.now()) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Quotation expired.', 400, {
      reasonCode: 'QUOTATION_EXPIRED',
    });
  }

  const ver = await client.query<{ quotation_version_id: string }>(
    `SELECT quotation_version_id FROM biz.quotation_version
     WHERE quotation_id=$1 AND version_no=$2`,
    [body.quotationId, row.current_version_no]
  );
  const versionId = ver.rows[0]?.quotation_version_id;
  if (!versionId) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Quotation version missing.', 400, {
      reasonCode: 'QUOTATION_VERSION_MISSING',
    });
  }

  const lines = await client.query<{
    quotation_line_id: string;
    line_no: number;
    product_id: string;
    quantity: string;
    converted_qty: string;
    uom_id: string;
    unit_price_txn: string | null;
  }>(
    `SELECT quotation_line_id, line_no, product_id, quantity::text, converted_qty::text, uom_id::text,
            unit_price_txn::text
     FROM biz.quotation_line WHERE quotation_version_id=$1 ORDER BY line_no FOR UPDATE`,
    [versionId]
  );

  const convertPlan: Array<{
    quotationLineId: string;
    lineNo: number;
    productId: string;
    uomId: string;
    qty: string;
    unitPriceTxn: string | null;
  }> = [];

  if (body.lines?.length) {
    const byId = new Map(lines.rows.map((l) => [l.quotation_line_id, l]));
    for (const req of body.lines) {
      const src = byId.get(req.quotationLineId);
      if (!src) {
        throw new AppError(ErrorCode.VALIDATION_FAILED, 'Quotation line not on accepted version.', 400, {
          reasonCode: 'STALE_QUOTATION_LINE',
        });
      }
      const qty = parseQuantityDecimal(req.quantity, { field: 'quantity' });
      const remaining = Number(src.quantity) - Number(src.converted_qty);
      if (Number(qty) > remaining + 1e-9) {
        throw new AppError(ErrorCode.VALIDATION_FAILED, 'Over-conversion rejected.', 400, {
          reasonCode: 'OVER_CONVERSION_FORBIDDEN',
          remaining,
        });
      }
      convertPlan.push({
        quotationLineId: src.quotation_line_id,
        lineNo: src.line_no,
        productId: src.product_id,
        uomId: src.uom_id,
        qty,
        unitPriceTxn: src.unit_price_txn,
      });
    }
  } else {
    for (const src of lines.rows) {
      const remaining = Number(src.quantity) - Number(src.converted_qty);
      if (remaining <= 0) continue;
      convertPlan.push({
        quotationLineId: src.quotation_line_id,
        lineNo: src.line_no,
        productId: src.product_id,
        uomId: src.uom_id,
        qty: String(remaining),
        unitPriceTxn: src.unit_price_txn,
      });
    }
  }
  if (!convertPlan.length) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Nothing left to convert.', 400, {
      reasonCode: 'NOTHING_TO_CONVERT',
    });
  }

  const sourceLineMap = new Map<number, string>();
  const orderLines: CommitmentLineInput[] = [];
  let n = 1;
  for (const p of convertPlan) {
    orderLines.push({
      productId: p.productId,
      quantity: p.qty,
      uomId: p.uomId,
      unitPriceTxn: p.unitPriceTxn,
    });
    sourceLineMap.set(n, p.quotationLineId);
    await client.query(
      `UPDATE biz.quotation_line SET converted_qty = converted_qty + $2::numeric
       WHERE quotation_line_id = $1`,
      [p.quotationLineId, p.qty]
    );
    n += 1;
  }

  const { orderId } = await insertOrder(client, {
    companyId: body.companyId,
    momentId: row.moment_id,
    orderSide: 'CUSTOMER',
    partyId: row.party_id,
    currencyCode: row.txn_currency_code,
    lines: orderLines,
    actorUserId: ctx.userId,
    sourceQuotationId: body.quotationId,
    sourceQuotationVersionId: versionId,
    sourceLineMap,
  });

  const rem = await client.query<{ left: string }>(
    `SELECT COALESCE(SUM(quantity - converted_qty),0)::text AS left
     FROM biz.quotation_line WHERE quotation_version_id=$1`,
    [versionId]
  );
  const nextStatus = Number(rem.rows[0]!.left) > 0 ? 'PARTIALLY_CONVERTED' : 'FULLY_CONVERTED';
  await client.query(
    `UPDATE biz.quotation SET status=$2, updated_at=now(), updated_by_user_id=$3 WHERE quotation_id=$1`,
    [body.quotationId, nextStatus, ctx.userId]
  );

  const snapshot = {
    quotationId: body.quotationId,
    orderId,
    companyId: body.companyId,
    momentId: row.moment_id,
    quotationStatus: nextStatus,
    orderSide: 'CUSTOMER',
  };
  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId: 'ConvertQuotation',
    companyId: body.companyId,
    momentId: row.moment_id,
    eventName: 'QuotationConverted',
    domainCode: DOMAIN,
    aggregateType: 'QUOTATION',
    aggregateId: body.quotationId,
    aggregateVersion: 4,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: 'BIZ_CONVERT_QUOTATION',
    auditResourceType: 'QUOTATION',
    auditResourceId: body.quotationId,
    afterSnapshot: snapshot,
  });
  return { commandId: 'ConvertQuotation', ...snapshot, domainEventId, postsFinancial: false, postsInventory: false };
}

async function createOrderSide(
  client: PoolClient,
  ctx: RequestContext,
  commandId: 'CreateCustomerOrder' | 'CreateSupplierOrder',
  body: {
    companyId: string;
    momentId: string;
    partyId: string;
    currencyCode?: string | null;
    lines: CommitmentLineInput[];
    taxTreatment?: 'NOT_APPLICABLE' | 'NOT_RECORDED' | 'TAX_INCLUDED' | 'TAX_EXTRA' | null;
    taxAmount?: string | number | null;
    notes?: string | null;
    businessEffectiveOn?: string | null;
  }
): Promise<Record<string, unknown>> {
  const access = await assertActiveCompanyMember(client, ctx, body.companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  if (!roleId) throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  authz(ctx, body.companyId, roleId, commandId, body.momentId);

  const moment = await loadMoment(client, body.companyId, body.momentId);
  assertOrderEligibleMoment(moment.momentType);
  const side = commandId === 'CreateCustomerOrder' ? 'CUSTOMER' : 'SUPPLIER';
  await assertParty(client, body.companyId, body.partyId, side);
  if (!body.lines?.length) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Order requires at least one line.', 400, {
      reasonCode: 'ORDER_LINES_REQUIRED',
    });
  }
  const currency = (body.currencyCode ?? access.company.baseCurrencyCode).toUpperCase();
  const { orderId, lineIds } = await insertOrder(client, {
    companyId: body.companyId,
    momentId: body.momentId,
    orderSide: side,
    partyId: body.partyId,
    currencyCode: currency,
    lines: body.lines,
    actorUserId: ctx.userId,
  });
  const snapshot = {
    orderId,
    companyId: body.companyId,
    momentId: body.momentId,
    orderSide: side,
    partyId: body.partyId,
    status: 'OPEN',
    currencyCode: currency,
    lineIds,
    lineCount: lineIds.length,
    taxTreatment: body.taxTreatment ?? 'NOT_RECORDED',
    taxAmount: body.taxAmount != null ? String(body.taxAmount) : null,
    notes: body.notes ?? null,
    businessEffectiveOn: body.businessEffectiveOn ?? null,
  };
  const eventName = side === 'CUSTOMER' ? 'CustomerOrderCreated' : 'SupplierOrderCreated';
  const { domainEventId } = await recordBizCommandSideEffects(client, ctx, {
    commandId,
    companyId: body.companyId,
    momentId: body.momentId,
    eventName,
    domainCode: DOMAIN,
    aggregateType: 'COMMERCIAL_ORDER',
    aggregateId: orderId,
    aggregateVersion: 1,
    scopeType: 'COMPANY',
    scopeId: body.companyId,
    payload: snapshot,
    auditActionCode: side === 'CUSTOMER' ? 'BIZ_CREATE_CUSTOMER_ORDER' : 'BIZ_CREATE_SUPPLIER_ORDER',
    auditResourceType: 'COMMERCIAL_ORDER',
    auditResourceId: orderId,
    afterSnapshot: snapshot,
  });
  return { commandId, ...snapshot, domainEventId, postsFinancial: false, postsInventory: false };
}

export async function createCustomerOrderCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: {
    companyId: string;
    momentId: string;
    partyId: string;
    currencyCode?: string | null;
    lines: CommitmentLineInput[];
    taxTreatment?: 'NOT_APPLICABLE' | 'NOT_RECORDED' | 'TAX_INCLUDED' | 'TAX_EXTRA' | null;
    taxAmount?: string | number | null;
    notes?: string | null;
    businessEffectiveOn?: string | null;
  }
) {
  return createOrderSide(client, ctx, 'CreateCustomerOrder', body);
}

export async function createSupplierOrderCommand(
  client: PoolClient,
  ctx: RequestContext,
  body: {
    companyId: string;
    momentId: string;
    partyId: string;
    currencyCode?: string | null;
    lines: CommitmentLineInput[];
    taxTreatment?: 'NOT_APPLICABLE' | 'NOT_RECORDED' | 'TAX_INCLUDED' | 'TAX_EXTRA' | null;
    taxAmount?: string | number | null;
    notes?: string | null;
    businessEffectiveOn?: string | null;
  }
) {
  return createOrderSide(client, ctx, 'CreateSupplierOrder', body);
}
