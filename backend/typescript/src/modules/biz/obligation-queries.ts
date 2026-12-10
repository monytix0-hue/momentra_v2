/**
 * WP-P3.3 — Tenant-aware obligation queries (operational finance visibility).
 * Does not invent verified zero balances for uninitialized accounts.
 * Does not expose profit statements.
 */
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { assertAuthorized } from './authz/authorize';
import { loadMomentGrantPermissions } from './authz/moment-access';
import { normalizeRoleTemplateId } from './authz/role-templates';
import { assertActiveCompanyMember } from './membership-authz';

export async function listCompanyObligations(
  client: PoolClient,
  ctx: RequestContext,
  input: {
    companyId: string;
    momentId?: string | null;
    obligationKind?: 'RECEIVABLE' | 'PAYABLE' | null;
    status?: string | null;
  }
): Promise<
  Array<{
    obligationId: string;
    companyId: string;
    momentId: string;
    obligationKind: string;
    partyId: string | null;
    currencyCode: string;
    originalAmount: string;
    outstandingAmount: string;
    status: string;
    dueOn: string | null;
    version: number;
  }>
> {
  const { company, membership } = await assertActiveCompanyMember(client, ctx, input.companyId);
  if (company.status !== 'ACTIVE') {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Company is not active.', 403);
  }
  const roleId = normalizeRoleTemplateId(membership.roleCode);
  if (!roleId) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Invalid role.', 403);
  }
  let momentGrantPermissions: string[] | undefined;
  if (input.momentId) {
    const grant = await loadMomentGrantPermissions(
      client,
      input.companyId,
      input.momentId,
      ctx.userId
    );
    momentGrantPermissions = grant?.permissions ?? [];
  }
  assertAuthorized({
    actorUserId: ctx.userId,
    companyId: input.companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    momentGrantPermissions,
    action: 'ListObligations',
    requiredPermissions: ['PERM-FIN-READ'],
    resource: {
      companyId: input.companyId,
      momentId: input.momentId ?? undefined,
      accessMode: 'COMPANY',
      financialSensitivity: 'operational',
    },
  });

  const rows = await client.query<{
    obligation_id: string;
    company_id: string;
    moment_id: string;
    obligation_kind: string;
    party_id: string | null;
    currency_code: string;
    original_amount: string;
    outstanding_amount: string;
    status: string;
    due_on: string | null;
    version: string;
    journal_backed: boolean;
  }>(
    `SELECT o.obligation_id, o.company_id, o.moment_id, o.obligation_kind, o.party_id,
            o.currency_code, o.original_amount::text, o.outstanding_amount::text,
            o.status, o.due_on::text, o.version::text,
            EXISTS (
              SELECT 1 FROM biz.journal_entry je
              WHERE je.company_id = o.company_id
                AND je.source_document_id = o.obligation_id
            ) AS journal_backed
     FROM biz.obligation o
     WHERE o.company_id = $1
       AND ($2::uuid IS NULL OR o.moment_id = $2)
       AND ($3::text IS NULL OR o.obligation_kind = $3)
       AND ($4::text IS NULL OR o.status = $4)
     ORDER BY o.created_at DESC
     LIMIT 200`,
    [
      input.companyId,
      input.momentId ?? null,
      input.obligationKind ?? null,
      input.status ?? null,
    ]
  );

  return rows.rows.map((r) => {
    const journalBacked = Boolean(r.journal_backed);
    return {
      obligationId: r.obligation_id,
      companyId: r.company_id,
      momentId: r.moment_id,
      obligationKind: r.obligation_kind,
      partyId: r.party_id,
      currencyCode: r.currency_code.trim(),
      originalAmount: r.original_amount,
      outstandingAmount: r.outstanding_amount,
      status: r.status,
      dueOn: r.due_on,
      version: Number(r.version),
      // Durable derived evidence (no schema amendment): journal presence is authoritative.
      // Incomplete opening obligations must not be treated as journal-backed balances.
      accountingCompleteness: journalBacked ? 'JOURNAL_BACKED' : 'ACCOUNTING_INCOMPLETE',
      journalPosting: journalBacked ? 'POSTED' : 'DEFERRED_NO_FROZEN_TEMPLATE',
      settlementEligible: false, // P3.4 fail-closed until journal-backed + settlement engine
    };
  });
}
