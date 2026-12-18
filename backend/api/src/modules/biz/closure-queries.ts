/**
 * NXT-B08.2 — Authoritative reads for plans, updates, documents, marketing execution.
 */
import type { PoolClient } from 'pg';
import type { RequestContext } from '../../platform/request-context/context';
import { assertActiveCompanyMember } from './membership-authz';

async function accessibleMomentIds(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string
): Promise<string[]> {
  await assertActiveCompanyMember(client, ctx, companyId);
  const r = await client.query<{ moment_id: string }>(
    `SELECT moment_id FROM biz.business_moment WHERE company_id = $1 AND lifecycle_status = 'ACTIVE'`,
    [companyId]
  );
  return r.rows.map((x) => x.moment_id);
}

function filterMoment(ids: string[], momentId?: string | null): string[] {
  if (!momentId) return ids;
  return ids.includes(momentId) ? [momentId] : [];
}

export async function listBusinessPlansQuery(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  opts?: { momentId?: string | null }
) {
  const moments = filterMoment(await accessibleMomentIds(client, ctx, companyId), opts?.momentId);
  if (moments.length === 0) return { items: [] as unknown[] };
  const r = await client.query(
    `SELECT plan_id, company_id, moment_id, title, status, period_kind, period_start::text,
            period_end::text, owner_user_id, version, created_at, updated_at
     FROM biz.business_plan
     WHERE company_id = $1 AND moment_id = ANY($2::uuid[])
     ORDER BY created_at DESC`,
    [companyId, moments]
  );
  return { items: r.rows };
}

export async function listBusinessTargetsQuery(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  opts?: { momentId?: string | null; includeSuperseded?: boolean }
) {
  const moments = filterMoment(await accessibleMomentIds(client, ctx, companyId), opts?.momentId);
  if (moments.length === 0) return { items: [] as unknown[] };
  const r = await client.query(
    `SELECT target_id, company_id, moment_id, plan_id, metric_code, unit_code, target_value::text,
            currency_code, period_kind, period_start::text, period_end::text, owner_user_id,
            status, version, supersedes_target_id, created_at
     FROM biz.business_target
     WHERE company_id = $1 AND moment_id = ANY($2::uuid[])
       AND ($3::boolean OR status = 'ACTIVE')
     ORDER BY period_start DESC, created_at DESC`,
    [companyId, moments, Boolean(opts?.includeSuperseded)]
  );
  return { items: r.rows };
}

export async function listBusinessUpdatesQuery(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  opts?: { momentId?: string | null }
) {
  const moments = filterMoment(await accessibleMomentIds(client, ctx, companyId), opts?.momentId);
  if (moments.length === 0) return { items: [] as unknown[] };
  const r = await client.query(
    `SELECT update_id, company_id, moment_id, author_user_id, body, visibility, status, version,
            related_record_type, related_record_id, media_upload_id, created_at, updated_at
     FROM biz.business_update
     WHERE company_id = $1 AND moment_id = ANY($2::uuid[]) AND status <> 'ARCHIVED'
     ORDER BY created_at DESC
     LIMIT 100`,
    [companyId, moments]
  );
  return { items: r.rows };
}

export async function listBusinessDocumentsQuery(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  opts?: { momentId?: string | null; categoryCode?: string | null }
) {
  const moments = filterMoment(await accessibleMomentIds(client, ctx, companyId), opts?.momentId);
  if (moments.length === 0) return { items: [] as unknown[] };
  const r = await client.query(
    `SELECT d.document_id, d.company_id, d.moment_id, d.category_code, d.title, d.media_upload_id,
            d.source_record_type, d.source_record_id, d.content_type, d.size_bytes, d.status, d.version,
            d.created_at, m.bucket, m.object_key, m.status AS media_status
     FROM biz.document_registry d
     JOIN platform.media_upload m ON m.media_upload_id = d.media_upload_id
     WHERE d.company_id = $1 AND d.moment_id = ANY($2::uuid[]) AND d.status = 'ACTIVE'
       AND ($3::text IS NULL OR d.category_code = $3)
     ORDER BY d.created_at DESC
     LIMIT 100`,
    [companyId, moments, opts?.categoryCode ?? null]
  );
  // Never expose raw filesystem paths — bucket/object_key only for mediated retrieval.
  return {
    items: r.rows.map((row) => ({
      documentId: row.document_id,
      companyId: row.company_id,
      momentId: row.moment_id,
      categoryCode: row.category_code,
      title: row.title,
      mediaUploadId: row.media_upload_id,
      sourceRecordType: row.source_record_type,
      sourceRecordId: row.source_record_id,
      contentType: row.content_type,
      sizeBytes: row.size_bytes,
      status: row.status,
      version: row.version,
      createdAt: row.created_at,
      storage: { bucket: row.bucket, objectKey: row.object_key, mediaStatus: row.media_status },
    })),
  };
}

export async function listCampaignExecutionQuery(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  opts?: { momentId?: string | null }
) {
  const moments = filterMoment(await accessibleMomentIds(client, ctx, companyId), opts?.momentId);
  if (moments.length === 0) {
    return { creatives: [], calendar: [], activities: [], results: [] };
  }
  const [creatives, calendar, activities, results] = await Promise.all([
    client.query(
      `SELECT * FROM biz.campaign_creative WHERE company_id = $1 AND moment_id = ANY($2::uuid[]) ORDER BY created_at DESC`,
      [companyId, moments]
    ),
    client.query(
      `SELECT * FROM biz.campaign_calendar_entry WHERE company_id = $1 AND moment_id = ANY($2::uuid[]) ORDER BY entry_date DESC`,
      [companyId, moments]
    ),
    client.query(
      `SELECT * FROM biz.campaign_activity WHERE company_id = $1 AND moment_id = ANY($2::uuid[]) ORDER BY occurred_on DESC`,
      [companyId, moments]
    ),
    client.query(
      `SELECT * FROM biz.campaign_result WHERE company_id = $1 AND moment_id = ANY($2::uuid[]) ORDER BY period_start DESC`,
      [companyId, moments]
    ),
  ]);
  return {
    creatives: creatives.rows,
    calendar: calendar.rows,
    activities: activities.rows,
    results: results.rows,
  };
}
