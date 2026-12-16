import type { PoolClient } from 'pg';
import Decimal from 'decimal.js';
import { z } from 'zod';
import type { RequestContext } from '../../platform/request-context/context';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import { assertGovernanceAllowed } from '../governance/resolver';
import { insertAudit, insertDomainEventAndOutbox } from '../../platform/events/outbox';

const moneyString = z.string().regex(/^\d+(\.\d{1,4})?$/);
const currencyCode = z.string().regex(/^[A-Za-z]{3}$/).transform((value) => value.toUpperCase());

export const patchPersonalGoalSchema = z
  .object({
    title: z.string().min(1).max(500).optional(),
    description: z.string().max(5000).nullable().optional(),
    targetAt: z.string().datetime().nullable().optional(),
    targetAmount: moneyString.nullable().optional(),
    currencyCode: currencyCode.nullable().optional(),
    status: z.enum(['DRAFT', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED', 'ARCHIVED']).optional(),
    expectedVersion: z.number().int().positive().optional(),
  })
  .strict()
  .refine((body) => Object.entries(body).some(([key, value]) => key !== 'expectedVersion' && value !== undefined), {
    message: 'At least one field is required.',
  });

export interface PersonalGoalView {
  goalId: string;
  momentId: string;
  title: string;
  description: string | null;
  targetDate: string | null;
  targetAmount: string | null;
  currencyCode: string | null;
  progressPercent: string;
  status: string;
  version: number;
  milestoneCount: number;
  completedMilestoneCount: number;
  contributionKind: 'INFORMATIONAL_CHECKIN';
}

type GoalRow = {
  goal_id: string;
  moment_id: string;
  title: string;
  description: string | null;
  target_date: string | null;
  target_amount: string | null;
  currency_code: string | null;
  progress_percent: string;
  status: string;
  version: string;
};

async function hasTargetColumns(client: PoolClient): Promise<boolean> {
  const row = await client.query<{ present: boolean }>(
    `SELECT EXISTS (
       SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'work' AND table_name = 'goal' AND column_name = 'target_amount'
     ) AS present`
  );
  return Boolean(row.rows[0]?.present);
}

function goalColumns(withTargets: boolean): string {
  return withTargets
    ? `g.goal_id, g.moment_id, g.title, g.description, g.target_date::text AS target_date,
       g.target_amount::text AS target_amount, g.currency_code, g.progress_percent::text AS progress_percent,
       g.status, g.version::text AS version`
    : `g.goal_id, g.moment_id, g.title, g.description, g.target_date::text AS target_date,
       NULL::text AS target_amount, NULL::text AS currency_code, g.progress_percent::text AS progress_percent,
       g.status, g.version::text AS version`;
}

async function milestoneProgress(
  client: PoolClient,
  goalId: string,
  stored: string,
  status: string
): Promise<{ progressPercent: string; milestoneCount: number; completedMilestoneCount: number }> {
  const row = await client.query<{ total: string; completed: string }>(
    `SELECT
       COUNT(*) FILTER (WHERE status NOT IN ('CANCELLED', 'ARCHIVED'))::text AS total,
       COUNT(*) FILTER (WHERE status = 'COMPLETED')::text AS completed
     FROM work.milestone
     WHERE goal_id = $1`,
    [goalId]
  );
  const total = parseInt(row.rows[0]?.total ?? '0', 10);
  const completed = parseInt(row.rows[0]?.completed ?? '0', 10);
  if (status === 'COMPLETED') {
    return { progressPercent: '100.0000', milestoneCount: total, completedMilestoneCount: completed };
  }
  if (total === 0) {
    return {
      progressPercent: new Decimal(stored).toFixed(4),
      milestoneCount: 0,
      completedMilestoneCount: 0,
    };
  }
  return {
    progressPercent: new Decimal(completed).div(total).times(100).toFixed(4),
    milestoneCount: total,
    completedMilestoneCount: completed,
  };
}

async function mapGoal(client: PoolClient, row: GoalRow): Promise<PersonalGoalView> {
  const progress = await milestoneProgress(client, row.goal_id, row.progress_percent, row.status);
  return {
    goalId: row.goal_id,
    momentId: row.moment_id,
    title: row.title,
    description: row.description,
    targetDate: row.target_date,
    targetAmount: row.target_amount != null ? new Decimal(row.target_amount).toFixed(4) : null,
    currencyCode: row.currency_code ? row.currency_code.trim() : null,
    progressPercent: progress.progressPercent,
    status: row.status,
    version: parseInt(row.version, 10),
    milestoneCount: progress.milestoneCount,
    completedMilestoneCount: progress.completedMilestoneCount,
    contributionKind: 'INFORMATIONAL_CHECKIN',
  };
}

async function loadOwnedGoal(client: PoolClient, userId: string, goalId: string, forUpdate = false): Promise<GoalRow> {
  const withTargets = await hasTargetColumns(client);
  const rows = await client.query<GoalRow>(
    `SELECT ${goalColumns(withTargets)}
     FROM work.goal g
     JOIN personal.personal_moment_context pmc ON pmc.moment_id = g.moment_id
     WHERE g.goal_id = $1
       AND g.domain_code = 'PERSONAL'
       AND (g.owner_user_id = $2 OR pmc.user_id = $2)
     ${forUpdate ? 'FOR UPDATE OF g' : ''}`,
    [goalId, userId]
  );
  const row = rows.rows[0];
  if (!row) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Goal not found.', 404);
  }
  return row;
}

export async function listPersonalGoals(client: PoolClient, ctx: RequestContext): Promise<PersonalGoalView[]> {
  const withTargets = await hasTargetColumns(client);
  const rows = await client.query<GoalRow>(
    `SELECT ${goalColumns(withTargets)}
     FROM work.goal g
     JOIN personal.personal_moment_context pmc ON pmc.moment_id = g.moment_id
     WHERE g.domain_code = 'PERSONAL'
       AND (g.owner_user_id = $1 OR pmc.user_id = $1)
     ORDER BY g.created_at ASC, g.goal_id`,
    [ctx.userId]
  );
  const out: PersonalGoalView[] = [];
  for (const row of rows.rows) {
    out.push(await mapGoal(client, row));
  }
  return out;
}

export async function getPersonalGoal(
  client: PoolClient,
  ctx: RequestContext,
  goalId: string
): Promise<PersonalGoalView> {
  return mapGoal(client, await loadOwnedGoal(client, ctx.userId, goalId));
}

export async function patchPersonalGoal(
  client: PoolClient,
  ctx: RequestContext,
  goalId: string,
  body: z.infer<typeof patchPersonalGoalSchema>
): Promise<PersonalGoalView> {
  const current = await loadOwnedGoal(client, ctx.userId, goalId, true);
  await assertGovernanceAllowed(client, ctx, {
    actionCode: 'GOAL_CREATE',
    resourceType: 'GOAL',
    momentId: current.moment_id,
  });
  if (body.expectedVersion != null && parseInt(current.version, 10) !== body.expectedVersion) {
    throw new AppError(ErrorCode.VERSION_CONFLICT, 'Goal version conflict.', 409);
  }
  const withTargets = await hasTargetColumns(client);
  const nextStatus = body.status ?? current.status;
  const progress =
    nextStatus === 'COMPLETED'
      ? '100.0000'
      : (await milestoneProgress(client, goalId, current.progress_percent, nextStatus)).progressPercent;
  if (withTargets) {
    await client.query(
      `UPDATE work.goal
       SET title = COALESCE($3, title),
           description = CASE WHEN $4::boolean THEN $5 ELSE description END,
           target_date = CASE WHEN $6::boolean THEN $7::date ELSE target_date END,
           target_amount = CASE WHEN $8::boolean THEN $9::numeric ELSE target_amount END,
           currency_code = CASE WHEN $10::boolean THEN $11 ELSE currency_code END,
           status = COALESCE($12, status),
           progress_percent = $13::numeric,
           version = version + 1,
           updated_at = now()
       WHERE goal_id = $1
         AND domain_code = 'PERSONAL'
         AND (owner_user_id = $2 OR owner_user_id IS NULL)`,
      [
        goalId,
        ctx.userId,
        body.title ?? null,
        body.description !== undefined,
        body.description ?? null,
        body.targetAt !== undefined,
        body.targetAt ? body.targetAt.slice(0, 10) : null,
        body.targetAmount !== undefined,
        body.targetAmount ?? null,
        body.currencyCode !== undefined,
        body.currencyCode ?? null,
        body.status ?? null,
        progress,
      ]
    );
  } else {
    await client.query(
      `UPDATE work.goal
       SET title = COALESCE($3, title),
           description = CASE WHEN $4::boolean THEN $5 ELSE description END,
           target_date = CASE WHEN $6::boolean THEN $7::date ELSE target_date END,
           status = COALESCE($8, status),
           progress_percent = $9::numeric,
           version = version + 1,
           updated_at = now()
       WHERE goal_id = $1
         AND domain_code = 'PERSONAL'
         AND (owner_user_id = $2 OR owner_user_id IS NULL)`,
      [
        goalId,
        ctx.userId,
        body.title ?? null,
        body.description !== undefined,
        body.description ?? null,
        body.targetAt !== undefined,
        body.targetAt ? body.targetAt.slice(0, 10) : null,
        body.status ?? null,
        progress,
      ]
    );
  }
  const view = await getPersonalGoal(client, ctx, goalId);
  const { domainEventId } = await insertDomainEventAndOutbox(client, ctx, {
    eventName: 'PersonalGoalUpdated',
    domainCode: 'PERSONAL',
    aggregateType: 'GOAL',
    aggregateId: goalId,
    scopeType: 'MOMENT',
    scopeId: view.momentId,
    payload: { goalId, status: view.status, version: view.version, progressPercent: view.progressPercent },
  });
  await insertAudit(client, ctx, 'GOAL_UPDATE', 'GOAL', goalId, domainEventId, view);
  return view;
}

export async function attachPersonalPlanningPayload(
  client: PoolClient,
  userId: string,
  payload: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const next = { ...payload };
  try {
    const budgets = await client.query<{
      budget_id: string;
      name: string;
      amount: string;
      currency_code: string;
      period_start: string | null;
      period_end: string | null;
      status: string;
    }>(
      `SELECT budget_id, name, amount::text AS amount, currency_code,
              period_start::text AS period_start, period_end::text AS period_end, status
       FROM finance.budget
       WHERE scope_type = 'USER' AND owner_user_id = $1 AND status IN ('DRAFT', 'ACTIVE')
       ORDER BY created_at ASC, budget_id`,
      [userId]
    );
    const budgetViews = [];
    for (const row of budgets.rows) {
      const spend = await client.query<{ spend: string; refunds: string }>(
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
        [userId, row.currency_code.trim(), row.period_start, row.period_end]
      );
      const actual = new Decimal(spend.rows[0]?.spend ?? '0').minus(spend.rows[0]?.refunds ?? '0');
      const net = actual.lt(0) ? new Decimal(0) : actual;
      const amount = new Decimal(row.amount);
      budgetViews.push({
        budgetId: row.budget_id,
        name: row.name,
        amount: amount.toFixed(4),
        currencyCode: row.currency_code.trim(),
        actualSpend: net.toFixed(4),
        remainingAmount: amount.minus(net).toFixed(4),
        overspent: net.gt(amount),
        status: row.status,
      });
    }
    next.planningBudgets = budgetViews;
  } catch {
    // Budget tables are on the approved chain; leave Pulse intact if a read fails.
  }
  try {
    const bills = await client.query<{
      bill_id: string;
      title: string;
      amount: string;
      currency_code: string;
      due_at: Date | null;
      status: string;
    }>(
      `SELECT bill_id, title, amount::text AS amount, currency_code, due_at, status
       FROM personal.bill
       WHERE user_id = $1 AND status IN ('DRAFT', 'ACTIVE')
       ORDER BY due_at NULLS LAST, created_at DESC
       LIMIT 20`,
      [userId]
    );
    const now = Date.now();
    next.planningBills = bills.rows.map((row) => ({
      billId: row.bill_id,
      title: row.title,
      amount: new Decimal(row.amount).toFixed(4),
      currencyCode: row.currency_code.trim(),
      dueAt: row.due_at ? row.due_at.toISOString() : null,
      status: row.status,
      overdue: Boolean(row.due_at && row.due_at.getTime() < now),
      upcoming: !row.due_at || row.due_at.getTime() >= now,
    }));
  } catch {
    // V130 may be absent on an older rehearsal DB.
  }
  try {
    const goals = await listPersonalGoals(client, { userId } as RequestContext);
    next.planningGoals = goals
      .filter((goal) => !['ARCHIVED', 'CANCELLED'].includes(goal.status))
      .map((goal) => ({
        goalId: goal.goalId,
        title: goal.title,
        targetAmount: goal.targetAmount,
        currencyCode: goal.currencyCode,
        targetDate: goal.targetDate,
        progressPercent: goal.progressPercent,
        status: goal.status,
        contributionKind: goal.contributionKind,
      }));
  } catch {
    // Goal tables stay on the approved chain; leave Pulse intact if a read fails.
  }
  return next;
}
