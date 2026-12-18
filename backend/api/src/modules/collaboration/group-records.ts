/**
 * Live Group records for remaining verticals without a dedicated table.
 * No seed rows. Membership is required on every read and write.
 * Wedding stays on wedding_record. TRIP stays on trip hosts.
 */
import type { PoolClient } from 'pg';
import { z } from 'zod';
import Decimal from 'decimal.js';
import type { RequestContext } from '../../platform/request-context/context';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import { recordCommandSideEffects } from '../../platform/events/outbox';
import { assertGroupMember } from './group-membership';
import { assertGroupEditAllowed, assertGroupRecordCreateAllowed } from './group-roles';

export const GROUP_RECORD_KINDS = [
  'agenda',
  'guests',
  'rsvp',
  'menu',
  'games',
  'documents',
  'sessions',
  'registration',
  'rooms',
  'claims',
  'chores',
  'bills',
  'residents',
  'maintenance',
  'options',
  'quotations',
  'delivery',
  'milestones',
  'checkins',
  'evidence',
  'activities',
  'issues',
  'initiatives',
  'resources',
  'reservations',
  'shifts',
  'committees',
  'funds',
  'fees',
  'help',
  'feedback',
  'linkedMoments',
] as const;

export type GroupRecordKind = (typeof GROUP_RECORD_KINDS)[number];

const MONEY_KINDS = new Set<string>(['funds', 'fees', 'claims']);

const KINDS_BY_TYPE: Record<string, readonly GroupRecordKind[]> = {
  HOUSE_PARTY: ['agenda', 'guests', 'rsvp', 'menu', 'games', 'documents'],
  OFFICE_OUTING: ['sessions', 'registration', 'rooms', 'claims', 'rsvp', 'documents'],
  FLATMATES: ['chores', 'bills', 'residents', 'rooms', 'maintenance', 'documents'],
  FAMILY_HOUSEHOLD: ['chores', 'bills', 'residents', 'rooms', 'maintenance', 'documents'],
  CO_LIVING: ['chores', 'bills', 'residents', 'rooms', 'maintenance', 'documents'],
  SHARED_LIVING: ['chores', 'bills', 'residents', 'rooms', 'maintenance', 'documents'],
  SHARED_RENTAL: ['chores', 'bills', 'residents', 'rooms', 'maintenance', 'documents'],
  COMMUNITY_LIVING: ['chores', 'bills', 'residents', 'rooms', 'maintenance', 'documents'],
  GROUP_PURCHASE: ['options', 'quotations', 'delivery', 'documents'],
  GIFT_POOL: ['options', 'quotations', 'delivery', 'documents'],
  SHARED_ASSET: ['options', 'quotations', 'delivery', 'documents'],
  COMMUNITY_PURCHASE: ['options', 'quotations', 'delivery', 'documents'],
  FAMILY_PURCHASE: ['options', 'quotations', 'delivery', 'documents'],
  SHARED_GOAL: ['milestones', 'checkins', 'evidence', 'documents'],
  COMMUNITY_COORDINATION: [
    'activities',
    'rsvp',
    'issues',
    'initiatives',
    'resources',
    'reservations',
    'shifts',
    'committees',
    'funds',
    'fees',
    'claims',
    'help',
    'feedback',
    'linkedMoments',
    'documents',
  ],
};

const kindSchema = z.enum(GROUP_RECORD_KINDS);

export const groupRecordCreateSchema = z
  .object({
    kind: kindSchema,
    title: z.string().min(1).max(500),
    status: z.string().min(1).max(80).optional(),
    payload: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

export const groupRecordUpdateSchema = z
  .object({
    title: z.string().min(1).max(500).optional(),
    status: z.string().min(1).max(80).optional(),
    payload: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

/** Money ledger (Slice 2). Authoritative ledger value is minor_unit_amount. */
export const groupRecordMoneySchema = z
  .object({
    minorUnitAmount: z.string().regex(/^\d+$/).optional(),
    currencyCode: z.string().regex(/^[A-Z]{3}$/).optional(),
    sourceContributionId: z.string().uuid().optional(),
  })
  .strip();

type GroupRecordRow = {
  group_record_id: string;
  moment_id: string;
  kind: string;
  title: string;
  status: string;
  payload: Record<string, unknown>;
  version: string;
  created_at: Date;
  updated_at: Date;
  source_contribution_id: string | null;
  reversed_record_id: string | null;
  minor_unit_amount: string | null;
  currency_code: string | null;
  posted_at: Date | null;
  reversed_at: Date | null;
};

function mapRow(row: GroupRecordRow) {
  return {
    groupRecordId: row.group_record_id,
    momentId: row.moment_id,
    kind: row.kind,
    title: row.title,
    status: row.status,
    payload: row.payload ?? {},
    version: Number(row.version),
    sourceContributionId: row.source_contribution_id ?? undefined,
    reversedRecordId: row.reversed_record_id ?? undefined,
    minorUnitAmount: row.minor_unit_amount ?? undefined,
    currencyCode: row.currency_code ?? undefined,
    postedAt: row.posted_at?.toISOString() ?? undefined,
    reversedAt: row.reversed_at?.toISOString() ?? undefined,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

async function loadMomentType(client: PoolClient, momentId: string): Promise<string> {
  const row = await client.query<{ moment_type_code: string }>(
    `SELECT mt.code AS moment_type_code
     FROM core.moment m
     JOIN core.moment_type mt ON mt.moment_type_id = m.moment_type_id
     WHERE m.moment_id = $1`,
    [momentId]
  );
  const code = row.rows[0]?.moment_type_code;
  if (!code) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Moment not found.', 404);
  }
  return code;
}

async function assertGroupRecordMoment(client: PoolClient, momentId: string, kind?: string) {
  const typeCode = await loadMomentType(client, momentId);
  const allowed = KINDS_BY_TYPE[typeCode];
  if (!allowed) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Group records belong to Celebration, Offsite, Living, Pursuit, or Community moments.',
      400
    );
  }
  if (kind && !allowed.includes(kind as GroupRecordKind)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `Unknown group record kind: ${kind}`, 400);
  }
  return allowed;
}

export async function listGroupRecords(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  kind?: string
) {
  await assertGroupMember(client, ctx, momentId);
  await assertGroupRecordMoment(client, momentId, kind);
  const rows = kind
    ? await client.query<GroupRecordRow>(
        `SELECT group_record_id, moment_id, kind, title, status, payload, version::text, created_at, updated_at
         FROM collaboration.group_record
         WHERE moment_id = $1 AND kind = $2
         ORDER BY created_at DESC
         LIMIT 500`,
        [momentId, kind]
      )
    : await client.query<GroupRecordRow>(
        `SELECT group_record_id, moment_id, kind, title, status, payload, version::text, created_at, updated_at
         FROM collaboration.group_record
         WHERE moment_id = $1
         ORDER BY kind ASC, created_at DESC
         LIMIT 1000`,
        [momentId]
      );
  const items = rows.rows.map(mapRow);
  const counts: Record<string, number> = {};
  for (const item of items) counts[item.kind] = (counts[item.kind] ?? 0) + 1;
  return { momentId, items, counts };
}

export async function createGroupRecordCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: z.infer<typeof groupRecordCreateSchema>,
  money?: z.infer<typeof groupRecordMoneySchema>
) {
  const me = await assertGroupMember(client, ctx, momentId);
  await assertGroupRecordMoment(client, momentId, body.kind);
  assertGroupRecordCreateAllowed(me.role, body.kind);

  const kind = body.kind as GroupRecordKind;
  const isMoney = MONEY_KINDS.has(kind);

  // Money-ledger fields (V138). Only meaningful for funds/fees/claims when amounts are given.
  let minorUnit: Decimal | null = null;
  let currency: string | null = null;
  if (isMoney) {
    const moneyBody = money ?? groupRecordMoneySchema.parse({});
    currency = moneyBody.currencyCode ?? null;
    if (moneyBody.minorUnitAmount != null) {
      minorUnit = new Decimal(moneyBody.minorUnitAmount);
      if (minorUnit.lte(0)) {
        throw new AppError(ErrorCode.VALIDATION_FAILED, 'minorUnitAmount must be greater than zero.', 400);
      }
    } else {
      // Derive from payload.amount (decimal string) × 100 minor units when not explicit.
      const payloadAmount = body.payload?.amount != null ? new Decimal(String(body.payload.amount)) : null;
      if (payloadAmount && payloadAmount.gt(0)) {
        minorUnit = new Decimal(payloadAmount.times(100).toFixed(0));
      }
    }
    if (!minorUnit) {
      // Money kind without an amount: plain record, no ledger enforcement yet.
      currency = null;
    }
    if (!currency) {
      currency = (body.payload?.currencyCode as string | undefined) ?? null;
    }
  }

  // Available-funds check on outlays (fees/claims): never let posted cash go negative.
  // Only enforced when the record is posted (Pending→Posted); OPEN/PENDING records are
  // recorded without the check.
  if (
    isMoney &&
    (kind === 'fees' || kind === 'claims') &&
    minorUnit &&
    currency &&
    (body.status ?? 'OPEN') === 'POSTED'
  ) {
    const available = await availableFundsMinorUnits(client, momentId, currency);
    if (available.minus(minorUnit).lt(0)) {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        'Insufficient available funds for this outlay.',
        400
      );
    }
  }

  const inserted = await client.query<GroupRecordRow>(
    `INSERT INTO collaboration.group_record (moment_id, kind, title, status, payload,
             minor_unit_amount, currency_code)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7)
     RETURNING group_record_id, moment_id, kind, title, status, payload, version::text,
               source_contribution_id, reversed_record_id, minor_unit_amount, currency_code,
               posted_at, reversed_at, created_at, updated_at`,
    [
      momentId,
      kind,
      body.title,
      body.status ?? 'OPEN',
      JSON.stringify(body.payload ?? {}),
      minorUnit ? minorUnit.toFixed(0) : null,
      currency,
    ]
  );
  const result = mapRow(inserted.rows[0]!);
  await recordCommandSideEffects(client, ctx, {
    eventName: 'GroupRecordCreated',
    domainCode: 'GROUP',
    aggregateType: 'GROUP_RECORD',
    aggregateId: result.groupRecordId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: { groupRecordId: result.groupRecordId, momentId, kind: result.kind },
    auditActionCode: 'GROUP_RECORD_CREATE',
    auditResourceType: 'GROUP_RECORD',
    auditResourceId: result.groupRecordId,
    afterSnapshot: result,
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: 'GROUP_RECORD_CREATED',
      title: result.title,
      payload: { groupRecordId: result.groupRecordId, kind: result.kind },
    },
  });
  return result;
}

/** Posted funds in minus posted fees/claims outlays, in minor units of `currency`. */
async function availableFundsMinorUnits(
  client: PoolClient,
  momentId: string,
  currency: string
): Promise<Decimal> {
  const rows = await client.query<{ kind: string; minor_unit_amount: string | null }>(
    `SELECT kind, minor_unit_amount::text AS minor_unit_amount
     FROM collaboration.group_record
     WHERE moment_id = $1
       AND currency_code = $2
       AND status = 'POSTED'`,
    [momentId, currency]
  );
  let total = new Decimal(0);
  for (const r of rows.rows) {
    const amount = r.minor_unit_amount != null ? new Decimal(r.minor_unit_amount) : new Decimal(0);
    if (r.kind === 'funds') total = total.plus(amount);
    else if (r.kind === 'fees' || r.kind === 'claims') total = total.minus(amount);
  }
  return total;
}

export async function reverseGroupRecordCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  groupRecordId: string,
  idempotencyKey: string
) {
  const me = await assertGroupMember(client, ctx, momentId);
  await assertGroupRecordMoment(client, momentId);

  const existing = await client.query<GroupRecordRow>(
    `SELECT group_record_id, moment_id, kind, title, status, payload, version::text,
            source_contribution_id, reversed_record_id, minor_unit_amount, currency_code,
            posted_at, reversed_at, created_at, updated_at
     FROM collaboration.group_record
     WHERE group_record_id = $1 AND moment_id = $2`,
    [groupRecordId, momentId]
  );
  if (!existing.rows[0]) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Group record not found.', 404);
  }
  const current = existing.rows[0];

  // Reverse-never-delete: only posted money records can be reversed.
  if (current.status.toUpperCase() !== 'POSTED') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Only posted money records can be reversed.', 400);
  }
  if (!MONEY_KINDS.has(current.kind as GroupRecordKind)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Only money records (funds/fees/claims) can be reversed.', 400);
  }

  // Reverse-never-delete: a record already reversed (has a reversal row) cannot be reversed again.
  if (current.reversed_record_id) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'This money record has already been reversed.', 400);
  }

  const reversalTitle = `Reversal of ${current.title}`;
  const minorUnit = current.minor_unit_amount != null ? new Decimal(current.minor_unit_amount) : null;
  const currency = current.currency_code ?? null;

  const reversal = await client.query<GroupRecordRow>(
    `INSERT INTO collaboration.group_record (moment_id, kind, title, status, payload,
             source_contribution_id, minor_unit_amount, currency_code)
     VALUES ($1, $2, $3, 'REVERSED', $4::jsonb, $5, $6, $7)
     RETURNING group_record_id, moment_id, kind, title, status, payload, version::text,
               source_contribution_id, reversed_record_id, minor_unit_amount, currency_code,
               posted_at, reversed_at, created_at, updated_at`,
    [
      momentId,
      current.kind,
      reversalTitle,
      JSON.stringify({ ...(current.payload ?? {}), reversedFrom: current.group_record_id }),
      current.group_record_id,
      minorUnit ? minorUnit.neg().toFixed(0) : null,
      currency,
    ]
  );
  const reversalRow = mapRow(reversal.rows[0]!);

  // Mark the original record as reversed (link back to the reversal row), never delete it.
  await client.query(
    `UPDATE collaboration.group_record
     SET status = 'REVERSED', reversed_at = now(), reversed_record_id = $3, version = version + 1, updated_at = now()
     WHERE group_record_id = $1 AND moment_id = $2`,
    [groupRecordId, momentId, reversalRow.groupRecordId]
  );

  await recordCommandSideEffects(client, ctx, {
    eventName: 'GroupRecordReversed',
    domainCode: 'GROUP',
    aggregateType: 'GROUP_RECORD',
    aggregateId: reversalRow.groupRecordId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: {
      groupRecordId: reversalRow.groupRecordId,
      momentId,
      kind: reversalRow.kind,
      reversedFrom: groupRecordId,
    },
    auditActionCode: 'GROUP_RECORD_REVERSE',
    auditResourceType: 'GROUP_RECORD',
    auditResourceId: reversalRow.groupRecordId,
    afterSnapshot: reversalRow,
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: 'GROUP_RECORD_REVERSED',
      title: reversalRow.title,
      payload: { groupRecordId: reversalRow.groupRecordId, kind: reversalRow.kind, reversedFrom: groupRecordId },
    },
  });
  return reversalRow;
}

export async function updateGroupRecordCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  groupRecordId: string,
  body: z.infer<typeof groupRecordUpdateSchema>
) {
  const me = await assertGroupMember(client, ctx, momentId);
  await assertGroupRecordMoment(client, momentId);
  assertGroupEditAllowed(me.role);
  const existing = await client.query<GroupRecordRow>(
    `SELECT group_record_id, moment_id, kind, title, status, payload, version::text, created_at, updated_at
     FROM collaboration.group_record
     WHERE group_record_id = $1 AND moment_id = $2`,
    [groupRecordId, momentId]
  );
  if (!existing.rows[0]) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Group record not found.', 404);
  }
  const current = existing.rows[0];
  const nextPayload = body.payload ? { ...(current.payload ?? {}), ...body.payload } : current.payload ?? {};
  const updated = await client.query<GroupRecordRow>(
    `UPDATE collaboration.group_record
     SET title = $3,
         status = $4,
         payload = $5::jsonb,
         version = version + 1,
         updated_at = now()
     WHERE group_record_id = $1 AND moment_id = $2
     RETURNING group_record_id, moment_id, kind, title, status, payload, version::text, created_at, updated_at`,
    [
      groupRecordId,
      momentId,
      body.title ?? current.title,
      body.status ?? current.status,
      JSON.stringify(nextPayload),
    ]
  );
  const result = mapRow(updated.rows[0]!);
  await recordCommandSideEffects(client, ctx, {
    eventName: 'GroupRecordUpdated',
    domainCode: 'GROUP',
    aggregateType: 'GROUP_RECORD',
    aggregateId: result.groupRecordId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: { groupRecordId: result.groupRecordId, momentId, kind: result.kind },
    auditActionCode: 'GROUP_RECORD_UPDATE',
    auditResourceType: 'GROUP_RECORD',
    auditResourceId: result.groupRecordId,
    afterSnapshot: result,
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: 'GROUP_RECORD_UPDATED',
      title: result.title,
      payload: { groupRecordId: result.groupRecordId, kind: result.kind },
    },
  });
  return result;
}

export async function deleteGroupRecordCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  groupRecordId: string
) {
  const me = await assertGroupMember(client, ctx, momentId);
  await assertGroupRecordMoment(client, momentId);
  assertGroupEditAllowed(me.role);
  const existing = await client.query<GroupRecordRow>(
    `SELECT group_record_id, moment_id, kind, title, status, payload, version::text, created_at, updated_at
     FROM collaboration.group_record
     WHERE group_record_id = $1 AND moment_id = $2`,
    [groupRecordId, momentId]
  );
  if (!existing.rows[0]) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Group record not found.', 404);
  }
  const current = existing.rows[0];
  if (MONEY_KINDS.has(current.kind) && current.status.toUpperCase() === 'POSTED') {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      'Posted money records reverse; they are not deleted.',
      400
    );
  }
  await client.query(
    `DELETE FROM collaboration.group_record WHERE group_record_id = $1 AND moment_id = $2`,
    [groupRecordId, momentId]
  );
  const result = { groupRecordId, momentId, deleted: true };
  await recordCommandSideEffects(client, ctx, {
    eventName: 'GroupRecordDeleted',
    domainCode: 'GROUP',
    aggregateType: 'GROUP_RECORD',
    aggregateId: groupRecordId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: { groupRecordId, momentId, kind: current.kind },
    auditActionCode: 'GROUP_RECORD_DELETE',
    auditResourceType: 'GROUP_RECORD',
    auditResourceId: groupRecordId,
    afterSnapshot: result,
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: 'GROUP_RECORD_DELETED',
      title: current.title,
      payload: { groupRecordId, kind: current.kind },
    },
  });
  return result;
}
