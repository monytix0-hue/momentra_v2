/**
 * Live wedding records for Group Wedding HTML kinds without a dedicated table.
 * No seed rows. Membership is required on every read and write.
 */
import type { PoolClient } from 'pg';
import { z } from 'zod';
import type { RequestContext } from '../../platform/request-context/context';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import { recordCommandSideEffects } from '../../platform/events/outbox';
import { assertGroupMember } from './group-membership';

export const WEDDING_RECORD_KINDS = [
  'ceremonies',
  'families',
  'guests',
  'quotations',
  'contracts',
  'deliverables',
  'invoices',
  'payments',
  'shopping',
  'rooms',
  'transport',
  'seating',
  'run',
  'reminders',
  'documents',
  'approvals',
  'business',
] as const;

export type WeddingRecordKind = (typeof WEDDING_RECORD_KINDS)[number];

const kindSchema = z.enum(WEDDING_RECORD_KINDS);

export const weddingRecordCreateSchema = z
  .object({
    kind: kindSchema,
    title: z.string().min(1).max(500),
    status: z.string().min(1).max(80).optional(),
    payload: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

export const weddingRecordUpdateSchema = z
  .object({
    title: z.string().min(1).max(500).optional(),
    status: z.string().min(1).max(80).optional(),
    payload: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

type WeddingRecordRow = {
  wedding_record_id: string;
  moment_id: string;
  kind: string;
  title: string;
  status: string;
  payload: Record<string, unknown>;
  version: string;
  created_at: Date;
  updated_at: Date;
};

function mapRow(row: WeddingRecordRow) {
  return {
    weddingRecordId: row.wedding_record_id,
    momentId: row.moment_id,
    kind: row.kind,
    title: row.title,
    status: row.status,
    payload: row.payload ?? {},
    version: Number(row.version),
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

async function assertWeddingMoment(client: PoolClient, momentId: string): Promise<void> {
  const row = await client.query<{ moment_type_code: string }>(
    `SELECT mt.code AS moment_type_code
     FROM core.moment m
     JOIN core.moment_type mt ON mt.moment_type_id = m.moment_type_id
     WHERE m.moment_id = $1`,
    [momentId]
  );
  if (row.rows[0]?.moment_type_code !== 'WEDDING') {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Wedding records belong to a WEDDING moment.', 400);
  }
}

export async function listWeddingRecords(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  kind?: string
) {
  await assertGroupMember(client, ctx, momentId);
  await assertWeddingMoment(client, momentId);
  if (kind && !WEDDING_RECORD_KINDS.includes(kind as WeddingRecordKind)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `Unknown wedding record kind: ${kind}`, 400);
  }
  const rows = kind
    ? await client.query<WeddingRecordRow>(
        `SELECT wedding_record_id, moment_id, kind, title, status, payload, version::text, created_at, updated_at
         FROM collaboration.wedding_record
         WHERE moment_id = $1 AND kind = $2
         ORDER BY created_at DESC
         LIMIT 500`,
        [momentId, kind]
      )
    : await client.query<WeddingRecordRow>(
        `SELECT wedding_record_id, moment_id, kind, title, status, payload, version::text, created_at, updated_at
         FROM collaboration.wedding_record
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

export async function createWeddingRecordCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  body: z.infer<typeof weddingRecordCreateSchema>
) {
  await assertGroupMember(client, ctx, momentId);
  await assertWeddingMoment(client, momentId);
  const inserted = await client.query<WeddingRecordRow>(
    `INSERT INTO collaboration.wedding_record (moment_id, kind, title, status, payload)
     VALUES ($1, $2, $3, $4, $5::jsonb)
     RETURNING wedding_record_id, moment_id, kind, title, status, payload, version::text, created_at, updated_at`,
    [momentId, body.kind, body.title, body.status ?? 'OPEN', JSON.stringify(body.payload ?? {})]
  );
  const result = mapRow(inserted.rows[0]!);
  await recordCommandSideEffects(client, ctx, {
    eventName: 'WeddingRecordCreated',
    domainCode: 'GROUP',
    aggregateType: 'WEDDING_RECORD',
    aggregateId: result.weddingRecordId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: { weddingRecordId: result.weddingRecordId, momentId, kind: result.kind },
    auditActionCode: 'WEDDING_RECORD_CREATE',
    auditResourceType: 'WEDDING_RECORD',
    auditResourceId: result.weddingRecordId,
    afterSnapshot: result,
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: 'GROUP_WEDDING_RECORD_CREATED',
      title: result.title,
      payload: { weddingRecordId: result.weddingRecordId, kind: result.kind },
    },
  });
  return result;
}

export async function updateWeddingRecordCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  weddingRecordId: string,
  body: z.infer<typeof weddingRecordUpdateSchema>
) {
  await assertGroupMember(client, ctx, momentId);
  await assertWeddingMoment(client, momentId);
  const existing = await client.query<WeddingRecordRow>(
    `SELECT wedding_record_id, moment_id, kind, title, status, payload, version::text, created_at, updated_at
     FROM collaboration.wedding_record
     WHERE wedding_record_id = $1 AND moment_id = $2`,
    [weddingRecordId, momentId]
  );
  if (!existing.rows[0]) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Wedding record not found.', 404);
  }
  const current = existing.rows[0];
  const nextPayload = body.payload ? { ...(current.payload ?? {}), ...body.payload } : current.payload ?? {};
  const updated = await client.query<WeddingRecordRow>(
    `UPDATE collaboration.wedding_record
     SET title = $3,
         status = $4,
         payload = $5::jsonb,
         version = version + 1,
         updated_at = now()
     WHERE wedding_record_id = $1 AND moment_id = $2
     RETURNING wedding_record_id, moment_id, kind, title, status, payload, version::text, created_at, updated_at`,
    [
      weddingRecordId,
      momentId,
      body.title ?? current.title,
      body.status ?? current.status,
      JSON.stringify(nextPayload),
    ]
  );
  const result = mapRow(updated.rows[0]!);
  await recordCommandSideEffects(client, ctx, {
    eventName: 'WeddingRecordUpdated',
    domainCode: 'GROUP',
    aggregateType: 'WEDDING_RECORD',
    aggregateId: result.weddingRecordId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: { weddingRecordId: result.weddingRecordId, momentId, kind: result.kind },
    auditActionCode: 'WEDDING_RECORD_UPDATE',
    auditResourceType: 'WEDDING_RECORD',
    auditResourceId: result.weddingRecordId,
    afterSnapshot: result,
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: 'GROUP_WEDDING_RECORD_UPDATED',
      title: result.title,
      payload: { weddingRecordId: result.weddingRecordId, kind: result.kind },
    },
  });
  return result;
}

export async function deleteWeddingRecordCommand(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  weddingRecordId: string
) {
  await assertGroupMember(client, ctx, momentId);
  await assertWeddingMoment(client, momentId);
  const existing = await client.query<WeddingRecordRow>(
    `SELECT wedding_record_id, moment_id, kind, title, status, payload, version::text, created_at, updated_at
     FROM collaboration.wedding_record
     WHERE wedding_record_id = $1 AND moment_id = $2`,
    [weddingRecordId, momentId]
  );
  if (!existing.rows[0]) {
    throw new AppError(ErrorCode.RESOURCE_NOT_FOUND, 'Wedding record not found.', 404);
  }
  await client.query(
    `DELETE FROM collaboration.wedding_record WHERE wedding_record_id = $1 AND moment_id = $2`,
    [weddingRecordId, momentId]
  );
  const result = { weddingRecordId, momentId, deleted: true };
  await recordCommandSideEffects(client, ctx, {
    eventName: 'WeddingRecordDeleted',
    domainCode: 'GROUP',
    aggregateType: 'WEDDING_RECORD',
    aggregateId: weddingRecordId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: { weddingRecordId, momentId, kind: existing.rows[0].kind },
    auditActionCode: 'WEDDING_RECORD_DELETE',
    auditResourceType: 'WEDDING_RECORD',
    auditResourceId: weddingRecordId,
    afterSnapshot: result,
    activity: {
      domainCode: 'GROUP',
      momentId,
      activityCode: 'GROUP_WEDDING_RECORD_DELETED',
      title: existing.rows[0].title,
      payload: { weddingRecordId, kind: existing.rows[0].kind },
    },
  });
  return result;
}
