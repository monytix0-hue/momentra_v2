import type { PoolClient } from 'pg';
import Decimal from 'decimal.js';
import { z } from 'zod';
import type { RequestContext } from '../../platform/request-context/context';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import { assertGovernanceAllowed } from '../governance/resolver';
import { insertAudit, insertDomainEventAndOutbox } from '../../platform/events/outbox';
import { travelCurrencyCodeSchema } from './travel-currencies';
import { parseMoney } from './service';

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const createPersonalBudgetSchema = z
  .object({
    name: z.string().min(1).max(200),
    amount: z.string().regex(/^\d+(\.\d{1,4})?$/),
    currencyCode: travelCurrencyCodeSchema,
    periodStart: dateString.optional(),
    periodEnd: dateString.optional(),
  })
  .strict()
  .superRefine((body, ctx) => {
    if (body.periodStart && body.periodEnd && body.periodEnd < body.periodStart) {
      ctx.addIssue({
        code: 'custom',
        message: 'periodEnd must be on or after periodStart.',
        path: ['periodEnd'],
      });
    }
  });

export const patchPersonalBudgetSchema = z
  .object({
    name: z.string().min(1).max(200).optional(),
    amount: z.string().regex(/^\d+(\.\d{1,4})?$/).optional(),
    currencyCode: travelCurrencyCodeSchema.optional(),
    periodStart: dateString.nullable().optional(),
    periodEnd: dateString.nullable().optional(),
    status: z.enum(['DRAFT', 'ACTIVE', 'CLOSED', 'ARCHIVED']).optional(),
    reason: z.string().max(500).optional(),
    expectedVersion: z.number().int().positive().optional(),
  })
  .strict()
  .refine((body) => Object.entries(body).some(([key, value]) => !['expectedVersion', 'reason'].includes(key) && value !== undefined), {
    message: 'At least one field is required.',
  })
  .superRefine((body, ctx) => {
    if (body.periodStart && body.periodEnd && body.periodEnd < body.periodStart) {
      ctx.addIssue({
        code: 'custom',
        message: 'periodEnd must be on or after periodStart.',
        path: ['periodEnd'],
      });
    }
  });

export interface PersonalBudgetView {
  budgetId: string;
  name: string;
  amount: string;
  currencyCode: string;
  periodStart: string | null;
  periodEnd: string | null;
  status: string;
  version: number;
  actualSpend: string;
  remainingAmount: string;
  utilizationPercent: string;
  overspent: boolean;
}

export interface PersonalBudgetRevisionView {
  budgetRevisionId: string;
  revisionNumber: number;
  amount: string;
  reason: string | null;
  effectiveAt: string;
  createdByUserId: string;
}

type BudgetRow = {
  budget_id: string;
  name: string;
  amount: string;
  currency_code: string;
  period_start: string | null;
  period_end: string | null;
  status: string;
  version: string;
};

async function actualSpend(
  client: PoolClient,
  userId: string,
  currencyCode: string,
  periodStart: string | null,
  periodEnd: string | null
): Promise<string> {
  const row = await client.query<{ spend: string; refunds: string }>(
    `SELECT
       COALESCE(SUM(CASE WHEN COALESCE(e.economic_kind, 'EXPENSE') = 'EXPENSE' THEN e.amount ELSE 0 END), 0)::text AS spend,
       COALESCE(SUM(CASE WHEN e.economic_kind = 'REFUND' THEN e.amount ELSE 0 END), 0)::text AS refunds
     FROM finance.expense e
     JOIN finance.personal_expense_context pec ON pec.expense_id = e.expense_id
     WHERE pec.user_id = $1
       AND e.domain_code = 'PERSONAL'
       AND e.status = 'POSTED'
       AND e.currency_code = $2
       AND COALESCE(e.economic_kind, 'EXPENSE') IN ('EXPENSE', 'REFUND')
       AND ($3::date IS NULL OR e.effective_at >= $3::timestamptz)
       AND ($4::date IS NULL OR e.effective_at < ($4::date + 1)::timestamptz)`,
    [userId, currencyCode, periodStart, periodEnd]
  );
  const net = new Decimal(row.rows[0]?.spend ?? '0').minus(row.rows[0]?.refunds ?? '0');
  return (net.lt(0) ? new Decimal(0) : net).toFixed(4);
}

function mapBudget(row: BudgetRow, spend: string): PersonalBudgetView {
  const amount = new Decimal(row.amount);
  const actual = new Decimal(spend);
  const remaining = amount.minus(actual);
  const utilization = amount.eq(0) ? new Decimal(0) : actual.div(amount).times(100);
  return {
    budgetId: row.budget_id,
    name: row.name,
    amount: amount.toFixed(4),
    currencyCode: row.currency_code.trim(),
    periodStart: row.period_start,
    periodEnd: row.period_end,
    status: row.status,
    version: parseInt(row.version, 10),
    actualSpend: actual.toFixed(4),
    remainingAmount: remaining.toFixed(4),
    utilizationPercent: utilization.toFixed(4),
    overspent: actual.gt(amount),
  };
}

const budgetColumns = `budget_id, name, amount::text AS amount, currency_code,
  period_start::text AS period_start, period_end::text AS period_end, status, version::text AS version`;

async function writeRevision(
  client: PoolClient,
  ctx: RequestContext,
  budgetId: string,
  amount: string,
  reason: string
): Promise<void> {
  const next = await client.query<{ n: string }>(
    `SELECT COALESCE(MAX(revision_number), 0)::text AS n FROM finance.budget_revision WHERE budget_id = $1`,
    [budgetId]
  );
  const revisionNumber = parseInt(next.rows[0]?.n ?? '0', 10) + 1;
  await client.query(
    `INSERT INTO finance.budget_revision (budget_id, revision_number, amount, reason, created_by_user_id)
     VALUES ($1, $2, $3::numeric, $4, $5)`,
    [budgetId, revisionNumber, amount, reason, ctx.userId]
  );
}

async function loadOwnedBudget(client: PoolClient, userId: string, budgetId: string, forUpdate = false): Promise<BudgetRow> {
  const rows = await client.query<BudgetRow>(
    `SELECT ${budgetColumns}
     FROM finance.budget
     WHERE budget_id = $1 AND scope_type = 'USER' AND owner_user_id = $2
     ${forUpdate ? 'FOR UPDATE' : ''}`,
    [budgetId, userId]
  );
  const row = rows.rows[0];
  if (!row) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Budget not found.', 404);
  }
  return row;
}

export async function listPersonalBudgets(client: PoolClient, ctx: RequestContext): Promise<PersonalBudgetView[]> {
  const rows = await client.query<BudgetRow>(
    `SELECT ${budgetColumns}
     FROM finance.budget
     WHERE scope_type = 'USER' AND owner_user_id = $1
     ORDER BY created_at ASC, budget_id`,
    [ctx.userId]
  );
  const out: PersonalBudgetView[] = [];
  for (const row of rows.rows) {
    const spend = await actualSpend(client, ctx.userId, row.currency_code.trim(), row.period_start, row.period_end);
    out.push(mapBudget(row, spend));
  }
  return out;
}

export async function getPersonalBudget(
  client: PoolClient,
  ctx: RequestContext,
  budgetId: string
): Promise<PersonalBudgetView> {
  const row = await loadOwnedBudget(client, ctx.userId, budgetId);
  const spend = await actualSpend(client, ctx.userId, row.currency_code.trim(), row.period_start, row.period_end);
  return mapBudget(row, spend);
}

export async function listPersonalBudgetHistory(
  client: PoolClient,
  ctx: RequestContext,
  budgetId: string
): Promise<PersonalBudgetRevisionView[]> {
  await loadOwnedBudget(client, ctx.userId, budgetId);
  const rows = await client.query<{
    budget_revision_id: string;
    revision_number: number;
    amount: string;
    reason: string | null;
    effective_at: Date;
    created_by_user_id: string;
  }>(
    `SELECT budget_revision_id, revision_number, amount::text AS amount, reason, effective_at, created_by_user_id
     FROM finance.budget_revision
     WHERE budget_id = $1
     ORDER BY revision_number ASC`,
    [budgetId]
  );
  return rows.rows.map((row) => ({
    budgetRevisionId: row.budget_revision_id,
    revisionNumber: row.revision_number,
    amount: new Decimal(row.amount).toFixed(4),
    reason: row.reason,
    effectiveAt: row.effective_at.toISOString(),
    createdByUserId: row.created_by_user_id,
  }));
}

export async function createPersonalBudget(
  client: PoolClient,
  ctx: RequestContext,
  body: z.infer<typeof createPersonalBudgetSchema>
): Promise<PersonalBudgetView> {
  parseMoney(body.amount);
  await assertGovernanceAllowed(client, ctx, {
    actionCode: 'BUDGET_MANAGE',
    resourceType: 'BUDGET',
    ownerUserId: ctx.userId,
  });
  const amount = new Decimal(body.amount).toFixed(4);
  const inserted = await client.query<{ budget_id: string }>(
    `INSERT INTO finance.budget (
       scope_type, scope_id, owner_user_id, moment_id, company_id,
       name, currency_code, amount, period_start, period_end, status, version
     ) VALUES (
       'USER', $1, $1, NULL, NULL,
       $2, $3, $4::numeric, $5::date, $6::date, 'ACTIVE', 1
     )
     RETURNING budget_id`,
    [ctx.userId, body.name, body.currencyCode, amount, body.periodStart ?? null, body.periodEnd ?? null]
  );
  const budgetId = inserted.rows[0]!.budget_id;
  await writeRevision(client, ctx, budgetId, amount, 'CREATED');
  const view = await getPersonalBudget(client, ctx, budgetId);
  const { domainEventId } = await insertDomainEventAndOutbox(client, ctx, {
    eventName: 'PersonalBudgetCreated',
    domainCode: 'PERSONAL',
    aggregateType: 'BUDGET',
    aggregateId: budgetId,
    scopeType: 'USER',
    scopeId: ctx.userId,
    payload: {
      budgetId,
      amount: view.amount,
      currencyCode: view.currencyCode,
      periodStart: view.periodStart,
      periodEnd: view.periodEnd,
    },
  });
  await insertAudit(client, ctx, 'BUDGET_CREATE', 'BUDGET', budgetId, domainEventId, view);
  return view;
}

export async function patchPersonalBudget(
  client: PoolClient,
  ctx: RequestContext,
  budgetId: string,
  body: z.infer<typeof patchPersonalBudgetSchema>
): Promise<PersonalBudgetView> {
  await assertGovernanceAllowed(client, ctx, {
    actionCode: 'BUDGET_MANAGE',
    resourceType: 'BUDGET',
    ownerUserId: ctx.userId,
  });
  const current = await loadOwnedBudget(client, ctx.userId, budgetId, true);
  if (body.expectedVersion != null && parseInt(current.version, 10) !== body.expectedVersion) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Budget version conflict.', 409);
  }
  if (body.amount != null) parseMoney(body.amount);
  const nextAmount = body.amount != null ? new Decimal(body.amount).toFixed(4) : new Decimal(current.amount).toFixed(4);
  const nextCurrency = (body.currencyCode ?? current.currency_code).trim();
  if (body.currencyCode && body.currencyCode !== current.currency_code.trim()) {
    const spend = await actualSpend(client, ctx.userId, current.currency_code.trim(), current.period_start, current.period_end);
    if (new Decimal(spend).gt(0)) {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        'Budget currency cannot change while posted spend exists in the current currency.',
        400
      );
    }
  }
  const periodStart = body.periodStart === undefined ? current.period_start : body.periodStart;
  const periodEnd = body.periodEnd === undefined ? current.period_end : body.periodEnd;
  if (periodStart && periodEnd && periodEnd < periodStart) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'periodEnd must be on or after periodStart.', 400);
  }
  await client.query(
    `UPDATE finance.budget
     SET name = COALESCE($3, name),
         amount = COALESCE($4::numeric, amount),
         currency_code = COALESCE($5, currency_code),
         period_start = CASE WHEN $6::boolean THEN $7::date ELSE period_start END,
         period_end = CASE WHEN $8::boolean THEN $9::date ELSE period_end END,
         status = COALESCE($10, status),
         version = version + 1,
         updated_at = now()
     WHERE budget_id = $1 AND owner_user_id = $2`,
    [
      budgetId,
      ctx.userId,
      body.name ?? null,
      body.amount != null ? nextAmount : null,
      body.currencyCode ?? null,
      body.periodStart !== undefined,
      body.periodStart ?? null,
      body.periodEnd !== undefined,
      body.periodEnd ?? null,
      body.status ?? null,
    ]
  );
  if (body.amount != null && nextAmount !== new Decimal(current.amount).toFixed(4)) {
    await writeRevision(client, ctx, budgetId, nextAmount, body.reason ?? 'AMOUNT_REVISED');
  } else if (body.status === 'ARCHIVED' || body.status === 'CLOSED') {
    await writeRevision(client, ctx, budgetId, nextAmount, body.reason ?? body.status);
  }
  const view = await getPersonalBudget(client, ctx, budgetId);
  const { domainEventId } = await insertDomainEventAndOutbox(client, ctx, {
    eventName: 'PersonalBudgetUpdated',
    domainCode: 'PERSONAL',
    aggregateType: 'BUDGET',
    aggregateId: budgetId,
    scopeType: 'USER',
    scopeId: ctx.userId,
    payload: { budgetId, status: view.status, version: view.version, currencyCode: nextCurrency },
  });
  await insertAudit(client, ctx, 'BUDGET_UPDATE', 'BUDGET', budgetId, domainEventId, view);
  return view;
}
