import type { PoolClient } from 'pg';
import Decimal from 'decimal.js';
import { z } from 'zod';
import type { RequestContext } from '../../platform/request-context/context';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import { assertGovernanceAllowed } from '../governance/resolver';
import { insertAudit, insertDomainEventAndOutbox } from '../../platform/events/outbox';
import { travelCurrencyCodeSchema } from './travel-currencies';
import { parseMoney } from './service';
import { resolveUserAccount } from './financial-account';
import { createPersonalLifeExpense } from '../personal/life-expense';

const moneyString = z.string().regex(/^\d+(\.\d{1,4})?$/);

export const createPersonalBillSchema = z
  .object({
    momentId: z.string().uuid(),
    title: z.string().min(1).max(500),
    amount: moneyString,
    currencyCode: travelCurrencyCodeSchema,
    dueAt: z.string().datetime().optional(),
    financialAccountId: z.string().uuid().optional(),
    status: z.enum(['DRAFT', 'ACTIVE']).optional(),
  })
  .strict();

export const patchPersonalBillSchema = z
  .object({
    title: z.string().min(1).max(500).optional(),
    amount: moneyString.optional(),
    currencyCode: travelCurrencyCodeSchema.optional(),
    dueAt: z.string().datetime().nullable().optional(),
    financialAccountId: z.string().uuid().nullable().optional(),
    status: z.enum(['DRAFT', 'ACTIVE', 'VOIDED', 'CANCELLED']).optional(),
    expectedVersion: z.number().int().positive().optional(),
  })
  .strict()
  .refine((body) => Object.entries(body).some(([key, value]) => key !== 'expectedVersion' && value !== undefined), {
    message: 'At least one field is required.',
  });

export const markPersonalBillPaidSchema = z
  .object({
    lifeAreaCode: z.string().regex(/^P[1-8]$/).optional(),
    lifeSubcategoryCode: z.string().regex(/^P[1-8]\.[1-6]$/).optional(),
    financialAccountId: z.string().uuid().optional(),
  })
  .strict();

export interface PersonalBillView {
  billId: string;
  momentId: string;
  title: string;
  amount: string;
  currencyCode: string;
  dueAt: string | null;
  status: string;
  financialAccountId: string | null;
  lastPaidAt: string | null;
  paymentExpenseId: string | null;
  version: number;
  overdue: boolean;
  upcoming: boolean;
  paymentHistory: Array<{
    paymentExpenseId: string;
    paidAt: string | null;
    financialAccountId: string | null;
    amount: string;
    currencyCode: string;
  }>;
}

type BillRow = {
  bill_id: string;
  moment_id: string;
  title: string;
  amount: string;
  currency_code: string;
  due_at: Date | null;
  status: string;
  financial_account_id: string | null;
  last_paid_at: Date | null;
  payment_expense_id: string | null;
  version: string;
};

function mapBill(row: BillRow, now = new Date()): PersonalBillView {
  const unpaid = row.status === 'DRAFT' || row.status === 'ACTIVE';
  const dueAt = row.due_at ? row.due_at.toISOString() : null;
  const overdue = Boolean(unpaid && row.due_at && row.due_at.getTime() < now.getTime());
  const upcoming = Boolean(unpaid && (!row.due_at || row.due_at.getTime() >= now.getTime()));
  const paymentHistory =
    row.payment_expense_id != null
      ? [
          {
            paymentExpenseId: row.payment_expense_id,
            paidAt: row.last_paid_at ? row.last_paid_at.toISOString() : null,
            financialAccountId: row.financial_account_id,
            amount: new Decimal(row.amount).toFixed(4),
            currencyCode: row.currency_code.trim(),
          },
        ]
      : [];
  return {
    billId: row.bill_id,
    momentId: row.moment_id,
    title: row.title,
    amount: new Decimal(row.amount).toFixed(4),
    currencyCode: row.currency_code.trim(),
    dueAt,
    status: row.status,
    financialAccountId: row.financial_account_id,
    lastPaidAt: row.last_paid_at ? row.last_paid_at.toISOString() : null,
    paymentExpenseId: row.payment_expense_id,
    version: parseInt(row.version, 10),
    overdue,
    upcoming,
    paymentHistory,
  };
}

const billColumns = `bill_id, moment_id, title, amount::text AS amount, currency_code, due_at, status,
  financial_account_id, last_paid_at, payment_expense_id, version::text AS version`;

async function assertPersonalMoment(client: PoolClient, ctx: RequestContext, momentId: string): Promise<void> {
  await assertGovernanceAllowed(client, ctx, {
    actionCode: 'BILL_RECORD',
    resourceType: 'BILL',
    momentId,
    ownerUserId: ctx.userId,
  });
  const moment = await client.query(
    `SELECT 1 FROM core.moment m
     JOIN personal.personal_moment_context pmc ON pmc.moment_id = m.moment_id
     WHERE m.moment_id = $1 AND pmc.user_id = $2 AND m.domain_code = 'PERSONAL'`,
    [momentId, ctx.userId]
  );
  if (!moment.rowCount) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Personal moment not found.', 404);
  }
}

async function loadOwnedBill(
  client: PoolClient,
  userId: string,
  billId: string,
  forUpdate = false
): Promise<BillRow> {
  const rows = await client.query<BillRow>(
    `SELECT ${billColumns}
     FROM personal.bill
     WHERE bill_id = $1 AND user_id = $2
     ${forUpdate ? 'FOR UPDATE' : ''}`,
    [billId, userId]
  );
  const row = rows.rows[0];
  if (!row) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Bill not found.', 404);
  }
  return row;
}

export async function listPersonalBills(
  client: PoolClient,
  ctx: RequestContext,
  momentId?: string
): Promise<PersonalBillView[]> {
  const rows = await client.query<BillRow>(
    `SELECT ${billColumns}
     FROM personal.bill
     WHERE user_id = $1
       AND ($2::uuid IS NULL OR moment_id = $2::uuid)
     ORDER BY due_at NULLS LAST, created_at DESC, bill_id`,
    [ctx.userId, momentId ?? null]
  );
  return rows.rows.map((row) => mapBill(row));
}

export async function getPersonalBill(
  client: PoolClient,
  ctx: RequestContext,
  billId: string
): Promise<PersonalBillView> {
  return mapBill(await loadOwnedBill(client, ctx.userId, billId));
}

export async function createPersonalBill(
  client: PoolClient,
  ctx: RequestContext,
  body: z.infer<typeof createPersonalBillSchema>
): Promise<PersonalBillView> {
  parseMoney(body.amount);
  await assertPersonalMoment(client, ctx, body.momentId);
  if (body.financialAccountId) {
    await resolveUserAccount(client, ctx, body.currencyCode, body.financialAccountId);
  }
  const amount = new Decimal(body.amount).toFixed(4);
  const inserted = await client.query<{ bill_id: string }>(
    `INSERT INTO personal.bill (
       moment_id, user_id, title, amount, currency_code, due_at, status, financial_account_id, version
     ) VALUES ($1, $2, $3, $4::numeric, $5, $6::timestamptz, $7, $8, 1)
     RETURNING bill_id`,
    [
      body.momentId,
      ctx.userId,
      body.title,
      amount,
      body.currencyCode,
      body.dueAt ?? null,
      body.status ?? 'ACTIVE',
      body.financialAccountId ?? null,
    ]
  );
  const bill = await getPersonalBill(client, ctx, inserted.rows[0]!.bill_id);
  const { domainEventId } = await insertDomainEventAndOutbox(client, ctx, {
    eventName: 'PersonalBillCreated',
    domainCode: 'PERSONAL',
    aggregateType: 'BILL',
    aggregateId: bill.billId,
    scopeType: 'MOMENT',
    scopeId: body.momentId,
    payload: { billId: bill.billId, momentId: body.momentId, amount: bill.amount, currencyCode: bill.currencyCode },
  });
  await insertAudit(client, ctx, 'BILL_CREATE', 'BILL', bill.billId, domainEventId, bill);
  return bill;
}

export async function patchPersonalBill(
  client: PoolClient,
  ctx: RequestContext,
  billId: string,
  body: z.infer<typeof patchPersonalBillSchema>
): Promise<PersonalBillView> {
  const current = await loadOwnedBill(client, ctx.userId, billId, true);
  if (current.status === 'PAID') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'A paid bill cannot be patched.', 400);
  }
  if (body.expectedVersion != null && parseInt(current.version, 10) !== body.expectedVersion) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Bill version conflict.', 409);
  }
  const currency = (body.currencyCode ?? current.currency_code).trim();
  const accountId = body.financialAccountId === undefined ? current.financial_account_id : body.financialAccountId;
  if (accountId) {
    await resolveUserAccount(client, ctx, currency, accountId);
  }
  if (body.amount != null) parseMoney(body.amount);
  const updated = await client.query<BillRow>(
    `UPDATE personal.bill
     SET title = COALESCE($3, title),
         amount = COALESCE($4::numeric, amount),
         currency_code = COALESCE($5, currency_code),
         due_at = CASE WHEN $6::boolean THEN $7::timestamptz ELSE due_at END,
         financial_account_id = CASE WHEN $8::boolean THEN $9::uuid ELSE financial_account_id END,
         status = COALESCE($10, status),
         version = version + 1,
         updated_at = now()
     WHERE bill_id = $1 AND user_id = $2
     RETURNING ${billColumns}`,
    [
      billId,
      ctx.userId,
      body.title ?? null,
      body.amount != null ? new Decimal(body.amount).toFixed(4) : null,
      body.currencyCode ?? null,
      body.dueAt !== undefined,
      body.dueAt ?? null,
      body.financialAccountId !== undefined,
      body.financialAccountId ?? null,
      body.status ?? null,
    ]
  );
  const bill = mapBill(updated.rows[0]!);
  const { domainEventId } = await insertDomainEventAndOutbox(client, ctx, {
    eventName: 'PersonalBillUpdated',
    domainCode: 'PERSONAL',
    aggregateType: 'BILL',
    aggregateId: bill.billId,
    scopeType: 'MOMENT',
    scopeId: bill.momentId,
    payload: { billId: bill.billId, status: bill.status, version: bill.version },
  });
  await insertAudit(client, ctx, 'BILL_UPDATE', 'BILL', bill.billId, domainEventId, bill);
  return bill;
}

export async function markPersonalBillPaid(
  client: PoolClient,
  ctx: RequestContext,
  billId: string,
  body: z.infer<typeof markPersonalBillPaidSchema>
): Promise<PersonalBillView> {
  // Exclusive row lock: concurrent losers wait, then re-read PAID and exit before any expense write.
  // Never create-then-void: a lost claim throws so runCommand rolls back the whole transaction.
  const current = await loadOwnedBill(client, ctx.userId, billId, true);
  if (current.status === 'PAID') {
    return mapBill(current);
  }
  if (current.status === 'VOIDED' || current.status === 'CANCELLED') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'A voided or cancelled bill cannot be paid.', 400);
  }
  await assertPersonalMoment(client, ctx, current.moment_id);
  const accountId = body.financialAccountId ?? current.financial_account_id ?? undefined;
  if (!accountId) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Select a financial account before marking this bill paid.',
      400
    );
  }

  // Claim the unpaid row under the same lock before posting any financial effect.
  const claimed = await client.query<BillRow>(
    `UPDATE personal.bill
     SET version = version + 1,
         updated_at = now()
     WHERE bill_id = $1 AND user_id = $2 AND status <> 'PAID'
       AND status NOT IN ('VOIDED', 'CANCELLED')
       AND payment_expense_id IS NULL
     RETURNING ${billColumns}`,
    [billId, ctx.userId]
  );
  if (!claimed.rows[0]) {
    const latest = await loadOwnedBill(client, ctx.userId, billId);
    if (latest.status === 'PAID') {
      return mapBill(latest);
    }
    throw new AppError(
      ErrorCode.VERSION_CONFLICT,
      'Bill payment could not be claimed. Retry with the same request once the prior attempt settles.',
      409
    );
  }

  const expense = await createPersonalLifeExpense(client, ctx, {
    amount: new Decimal(current.amount).toFixed(4),
    currencyCode: current.currency_code.trim(),
    merchantName: current.title,
    note: `Bill payment ${current.bill_id}`,
    lifeAreaCode: body.lifeAreaCode ?? 'P1',
    lifeSubcategoryCode: body.lifeSubcategoryCode ?? 'P1.1',
    financialAccountId: accountId,
    origin: 'BILL_PAYMENT',
    paymentSource: 'BILL',
    economicKind: 'EXPENSE',
  });
  const updated = await client.query<BillRow>(
    `UPDATE personal.bill
     SET status = 'PAID',
         last_paid_at = now(),
         payment_expense_id = $3,
         financial_account_id = COALESCE(financial_account_id, $4),
         version = version + 1,
         updated_at = now()
     WHERE bill_id = $1 AND user_id = $2 AND status <> 'PAID' AND payment_expense_id IS NULL
     RETURNING ${billColumns}`,
    [billId, ctx.userId, expense.expenseId, accountId ?? null]
  );
  const row = updated.rows[0];
  if (!row) {
    // Abort: expense/activity/outbox/pulse must not commit without a linked PAID bill.
    throw new AppError(
      ErrorCode.VERSION_CONFLICT,
      'Bill payment could not be confirmed. Retry with the same request once the prior attempt settles.',
      409
    );
  }
  const bill = mapBill(row);
  const { domainEventId } = await insertDomainEventAndOutbox(client, ctx, {
    eventName: 'PersonalBillPaid',
    domainCode: 'PERSONAL',
    aggregateType: 'BILL',
    aggregateId: bill.billId,
    scopeType: 'MOMENT',
    scopeId: bill.momentId,
    payload: { billId: bill.billId, paymentExpenseId: bill.paymentExpenseId, amount: bill.amount },
  });
  await insertAudit(client, ctx, 'BILL_MARK_PAID', 'BILL', bill.billId, domainEventId, bill);
  return bill;
}
