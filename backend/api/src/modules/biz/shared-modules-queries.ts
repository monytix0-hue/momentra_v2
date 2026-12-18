/**
 * NXT-B08 — Company-scoped shared module projections.
 * Source-backed only: approvals, obligations, stock transfers, master search.
 * Does not invent Connected Moment links, plans, campaign results, or AI insights.
 */
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { roleHasPermission } from './authz/role-permissions';
import { normalizeRoleTemplateId } from './authz/role-templates';
import { assertActiveCompanyMember } from './membership-authz';
import { listCompanyMomentsQuery } from './moment-queries';
import { listApprovalQueueQuery } from './approval-queries';
import { listCompanyObligations } from './obligation-queries';
import {
  searchLocationsQuery,
  searchPartiesQuery,
  searchProductsQuery,
} from './master-queries';

function throwUnauthorizedCompanyAccess(): never {
  throw new AppError(ErrorCode.UNAUTHORIZED, 'Not authorized for this company.', 401);
}

async function assertCompanyMember(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string
) {
  const access = await assertActiveCompanyMember(client, ctx, companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  if (!roleId) throwUnauthorizedCompanyAccess();
  return { ...access, roleId };
}

/** Moments the actor may read — restricted moments without grant are omitted (no existence leak). */
async function accessibleMoments(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string
): Promise<Array<{ momentId: string; displayName: string; momentType: string; lifecycleStatus: string }>> {
  const listed = await listCompanyMomentsQuery(client, ctx, companyId);
  const items = (listed.items ?? listed) as Array<{
    momentId: string;
    displayName?: string;
    momentType?: string;
    lifecycleStatus?: string;
  }>;
  return items.map((m) => ({
    momentId: m.momentId,
    displayName: m.displayName ?? 'Moment',
    momentType: m.momentType ?? '',
    lifecycleStatus: m.lifecycleStatus ?? '',
  }));
}

export type ActionCenterItem = {
  itemId: string;
  kind: 'APPROVAL' | 'OBLIGATION';
  title: string;
  subtitle: string;
  companyId: string;
  momentId: string | null;
  lifecycleStatus: string;
  priority: 'HIGH' | 'NORMAL';
  sourceRecordType: string;
  sourceRecordId: string;
  eligibleActions: string[];
  requiredPermission: string;
};

/**
 * Action Center: pending approvals + open obligations only.
 * Does not invent inventory/production/campaign attention without source rows.
 */
export async function actionCenterQuery(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  opts?: { momentId?: string | null }
): Promise<{
  queryId: 'actionCenter';
  companyId: string;
  momentId: string | null;
  items: ActionCenterItem[];
  coverage: { approvals: 'live' | 'forbidden' | 'unavailable'; obligations: 'live' | 'forbidden' | 'unavailable' };
}> {
  const { roleId } = await assertCompanyMember(client, ctx, companyId);
  const momentId = opts?.momentId ?? null;
  const items: ActionCenterItem[] = [];
  let approvalsCoverage: 'live' | 'forbidden' | 'unavailable' = 'unavailable';
  let obligationsCoverage: 'live' | 'forbidden' | 'unavailable' = 'unavailable';

  if (roleHasPermission(roleId, 'PERM-APPR-ACT')) {
    try {
      const queue = await listApprovalQueueQuery(client, ctx, companyId, {
        status: 'PENDING',
        momentId,
      });
      approvalsCoverage = 'live';
      for (const row of queue) {
        items.push({
          itemId: `approval:${row.approvalRequestId}`,
          kind: 'APPROVAL',
          title: `Approval · ${row.actionCode}`,
          subtitle: row.targetCommandId ? `Target ${row.targetCommandId}` : 'Pending review',
          companyId: row.companyId,
          momentId: row.momentId,
          lifecycleStatus: row.status,
          priority: 'HIGH',
          sourceRecordType: 'biz.approval_request',
          sourceRecordId: row.approvalRequestId,
          eligibleActions: ['ApproveRequest', 'RejectRequest'],
          requiredPermission: 'PERM-APPR-ACT',
        });
      }
    } catch (e) {
      if (e instanceof AppError && e.httpStatus === 403) approvalsCoverage = 'forbidden';
      else throw e;
    }
  } else {
    approvalsCoverage = 'forbidden';
  }

  if (roleHasPermission(roleId, 'PERM-FIN-READ') || roleHasPermission(roleId, 'PERM-FIN-POST')) {
    try {
      const obls = await listCompanyObligations(client, ctx, {
        companyId,
        momentId,
        obligationKind: null,
        status: 'OPEN',
      });
      obligationsCoverage = 'live';
      const today = new Date().toISOString().slice(0, 10);
      for (const o of obls) {
        const overdue = o.dueOn != null && o.dueOn < today;
        items.push({
          itemId: `obligation:${o.obligationId}`,
          kind: 'OBLIGATION',
          title: `${o.obligationKind} outstanding`,
          subtitle: overdue ? `Overdue · due ${o.dueOn}` : o.dueOn ? `Due ${o.dueOn}` : 'Open obligation',
          companyId: o.companyId,
          momentId: o.momentId,
          lifecycleStatus: o.status,
          priority: overdue ? 'HIGH' : 'NORMAL',
          sourceRecordType: 'biz.obligation',
          sourceRecordId: o.obligationId,
          eligibleActions:
            o.obligationKind === 'RECEIVABLE' ? ['CollectMoney'] : ['PaySomeone'],
          requiredPermission: 'PERM-FIN-POST',
        });
      }
    } catch (e) {
      if (e instanceof AppError && (e.httpStatus === 403 || e.httpStatus === 401)) {
        obligationsCoverage = 'forbidden';
      } else {
        throw e;
      }
    }
  } else {
    obligationsCoverage = 'forbidden';
  }

  items.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority === 'HIGH' ? -1 : 1;
    return a.title.localeCompare(b.title);
  });

  return {
    queryId: 'actionCenter',
    companyId,
    momentId,
    items,
    coverage: { approvals: approvalsCoverage, obligations: obligationsCoverage },
  };
}

export type ConnectedMomentEdge = {
  relationshipId: string;
  relationshipType: 'STOCK_TRANSFER';
  companyId: string;
  sourceMomentId: string;
  destinationMomentId: string;
  sourceRecordType: string;
  sourceRecordId: string;
  status: string;
  createdAt: string | null;
};

/**
 * Connected Moments from verified stock_transfer rows only.
 * Edges require read access to BOTH moments — otherwise omitted (no leak).
 * Linking Moments without a stock transfer remains schema-blocked (approval package).
 */
export async function connectedMomentsQuery(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  opts?: { momentId?: string | null }
): Promise<{
  queryId: 'connectedMoments';
  companyId: string;
  momentId: string | null;
  items: ConnectedMomentEdge[];
  unavailableReason: string | null;
}> {
  await assertCompanyMember(client, ctx, companyId);
  const accessible = await accessibleMoments(client, ctx, companyId);
  const accessSet = new Set(accessible.map((m) => m.momentId));
  const focus = opts?.momentId ?? null;
  if (focus && !accessSet.has(focus)) {
    // Restricted / foreign moment — empty, no existence signal for transfers.
    return {
      queryId: 'connectedMoments',
      companyId,
      momentId: focus,
      items: [],
      unavailableReason: null,
    };
  }

  const r = await client.query<{
    transfer_id: string;
    company_id: string;
    source_moment_id: string;
    destination_moment_id: string;
    status: string;
    created_at: Date | null;
  }>(
    `SELECT transfer_id, company_id, source_moment_id, destination_moment_id, status, created_at
     FROM biz.stock_transfer
     WHERE company_id = $1
       AND ($2::uuid IS NULL OR source_moment_id = $2 OR destination_moment_id = $2)
     ORDER BY created_at DESC
     LIMIT 100`,
    [companyId, focus]
  );

  const items: ConnectedMomentEdge[] = [];
  for (const row of r.rows) {
    if (!accessSet.has(row.source_moment_id) || !accessSet.has(row.destination_moment_id)) {
      continue;
    }
    items.push({
      relationshipId: row.transfer_id,
      relationshipType: 'STOCK_TRANSFER',
      companyId: row.company_id,
      sourceMomentId: row.source_moment_id,
      destinationMomentId: row.destination_moment_id,
      sourceRecordType: 'biz.stock_transfer',
      sourceRecordId: row.transfer_id,
      status: row.status,
      createdAt: row.created_at ? row.created_at.toISOString() : null,
    });
  }

  return {
    queryId: 'connectedMoments',
    companyId,
    momentId: focus,
    items,
    unavailableReason:
      items.length === 0
        ? 'No authorized stock-transfer relationships. Explicit Moment-link schema remains approval-gated.'
        : null,
  };
}

export type BusinessSearchHit = {
  entityType: string;
  entityId: string;
  displayName: string;
  momentId: string | null;
  subtitle: string | null;
};

/**
 * Company-scoped Business Search over authorized masters + Moments.
 * Restricted Moment records are omitted entirely (counts do not leak).
 */
export async function companyBusinessSearchQuery(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  opts: { q: string; momentId?: string | null; limit?: number }
): Promise<{
  queryId: 'companyBusinessSearch';
  companyId: string;
  q: string;
  items: BusinessSearchHit[];
  truncated: boolean;
}> {
  await assertCompanyMember(client, ctx, companyId);
  const q = opts.q.trim();
  const limit = Math.min(Math.max(opts.limit ?? 40, 1), 80);
  const items: BusinessSearchHit[] = [];
  if (!q) {
    return { queryId: 'companyBusinessSearch', companyId, q, items, truncated: false };
  }

  const moments = await accessibleMoments(client, ctx, companyId);
  const qLower = q.toLowerCase();
  for (const m of moments) {
    if (
      m.displayName.toLowerCase().includes(qLower) ||
      m.momentType.toLowerCase().includes(qLower)
    ) {
      items.push({
        entityType: 'MOMENT',
        entityId: m.momentId,
        displayName: m.displayName,
        momentId: m.momentId,
        subtitle: `${m.momentType} · ${m.lifecycleStatus}`,
      });
    }
  }

  const searchMoments = opts.momentId
    ? moments.filter((m) => m.momentId === opts.momentId)
    : moments.slice(0, 5);

  for (const m of searchMoments) {
    try {
      const products = await searchProductsQuery(client, ctx, companyId, m.momentId, {
        q,
        limit: 10,
      });
      for (const p of products.items as Array<{
        productId: string;
        displayName?: string;
        skuCode?: string | null;
      }>) {
        items.push({
          entityType: 'PRODUCT',
          entityId: p.productId,
          displayName: p.displayName ?? p.productId,
          momentId: m.momentId,
          subtitle: p.skuCode ? `SKU ${p.skuCode}` : 'Product',
        });
      }
    } catch {
      /* skip inaccessible moment masters */
    }
    try {
      const parties = await searchPartiesQuery(client, ctx, companyId, m.momentId, {
        q,
        limit: 10,
      });
      for (const p of parties.items as Array<{
        partyId: string;
        displayName?: string;
        partyKind?: string;
      }>) {
        items.push({
          entityType: p.partyKind === 'SUPPLIER' ? 'SUPPLIER' : 'CUSTOMER',
          entityId: p.partyId,
          displayName: p.displayName ?? p.partyId,
          momentId: m.momentId,
          subtitle: p.partyKind ?? 'Party',
        });
      }
    } catch {
      /* skip */
    }
    try {
      const locs = await searchLocationsQuery(client, ctx, companyId, m.momentId, {
        q,
        limit: 10,
      });
      for (const l of locs.items as Array<{ locationId: string; displayName?: string }>) {
        items.push({
          entityType: 'LOCATION',
          entityId: l.locationId,
          displayName: l.displayName ?? l.locationId,
          momentId: m.momentId,
          subtitle: 'Location',
        });
      }
    } catch {
      /* skip */
    }
  }

  // Approvals + obligations from existing Action Center sources (no new schema).
  try {
    const center = await actionCenterQuery(client, ctx, companyId, {
      momentId: opts.momentId ?? null,
    });
    for (const row of center.items) {
      const hay = `${row.title} ${row.subtitle} ${row.sourceRecordId}`.toLowerCase();
      if (!hay.includes(qLower)) continue;
      items.push({
        entityType: row.kind === 'APPROVAL' ? 'APPROVAL' : 'OBLIGATION',
        entityId: row.sourceRecordId,
        displayName: row.title,
        momentId: row.momentId,
        subtitle: row.subtitle,
      });
    }
  } catch {
    /* membership already asserted; skip attention hits on unexpected errors */
  }

  // Dedupe by entityType+entityId
  const seen = new Set<string>();
  const deduped: BusinessSearchHit[] = [];
  for (const hit of items) {
    const key = `${hit.entityType}:${hit.entityId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(hit);
  }

  const truncated = deduped.length > limit;
  return {
    queryId: 'companyBusinessSearch',
    companyId,
    q,
    items: truncated ? deduped.slice(0, limit) : deduped,
    truncated,
  };
}

/**
 * Deterministic Intelligence facts — outstanding obligations + pending approvals.
 * No predictions, profitability, or causal claims.
 */
export async function businessIntelligenceFactsQuery(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  opts?: { momentId?: string | null }
): Promise<{
  queryId: 'businessIntelligenceFacts';
  companyId: string;
  momentId: string | null;
  insights: Array<{
    insightId: string;
    title: string;
    definition: string;
    value: string;
    unit: string;
    period: string;
    sourceRecords: string[];
    coverage: 'complete' | 'partial' | 'unavailable' | 'forbidden';
  }>;
}> {
  const center = await actionCenterQuery(client, ctx, companyId, opts);
  const insights: Array<{
    insightId: string;
    title: string;
    definition: string;
    value: string;
    unit: string;
    period: string;
    sourceRecords: string[];
    coverage: 'complete' | 'partial' | 'unavailable' | 'forbidden';
  }> = [];

  const approvals = center.items.filter((i) => i.kind === 'APPROVAL');
  insights.push({
    insightId: 'pending_approvals',
    title: 'Pending approvals',
    definition: 'Count of biz.approval_request rows with status PENDING in authorized scope.',
    value: String(approvals.length),
    unit: 'count',
    period: 'current',
    sourceRecords: approvals.map((a) => a.sourceRecordId),
    coverage:
      center.coverage.approvals === 'live'
        ? 'complete'
        : center.coverage.approvals === 'forbidden'
          ? 'forbidden'
          : 'unavailable',
  });

  const obligations = center.items.filter((i) => i.kind === 'OBLIGATION');
  const overdue = obligations.filter((i) => i.priority === 'HIGH');
  insights.push({
    insightId: 'open_obligations',
    title: 'Open obligations',
    definition: 'Count of biz.obligation rows with status OPEN in authorized scope.',
    value: String(obligations.length),
    unit: 'count',
    period: 'current',
    sourceRecords: obligations.map((o) => o.sourceRecordId),
    coverage:
      center.coverage.obligations === 'live'
        ? 'complete'
        : center.coverage.obligations === 'forbidden'
          ? 'forbidden'
          : 'unavailable',
  });
  insights.push({
    insightId: 'overdue_obligations',
    title: 'Overdue obligations',
    definition: 'Open obligations with due_on before today (UTC date).',
    value: String(overdue.length),
    unit: 'count',
    period: 'current',
    sourceRecords: overdue.map((o) => o.sourceRecordId),
    coverage:
      center.coverage.obligations === 'live'
        ? 'complete'
        : center.coverage.obligations === 'forbidden'
          ? 'forbidden'
          : 'unavailable',
  });

  return {
    queryId: 'businessIntelligenceFacts',
    companyId,
    momentId: opts?.momentId ?? null,
    insights,
  };
}
