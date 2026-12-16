/**
 * WP-P3.3 + AMD-FIN-001 — Tenant-aware obligation queries with accounting completeness.
 */
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';
import type { RequestContext } from '../../platform/request-context/context';
import { assertAuthorized } from './authz/authorize';
import { loadMomentGrantPermissions } from './authz/moment-access';
import { normalizeRoleTemplateId } from './authz/role-templates';
import { assertActiveCompanyMember } from './membership-authz';

export type AccountingCompleteness = 'ACCOUNTING_INCOMPLETE' | 'JOURNAL_BACKED';

async function verifyJournalBackedEvidence(
  client: PoolClient,
  row: {
    company_id: string;
    obligation_id: string;
    journal_entry_id: string | null;
    original_amount: string;
    currency_code: string;
    obligation_kind: string;
  }
): Promise<boolean> {
  if (!row.journal_entry_id) return false;
  const je = await client.query<{
    journal_entry_id: string;
    company_id: string;
    source_document_id: string | null;
    source_document_type: string | null;
    base_currency_code: string;
    status: string;
  }>(
    `SELECT journal_entry_id, company_id, source_document_id, source_document_type,
            base_currency_code, status
     FROM biz.journal_entry
     WHERE journal_entry_id = $1`,
    [row.journal_entry_id]
  );
  const entry = je.rows[0];
  if (!entry) return false;
  if (entry.company_id !== row.company_id) return false;
  if (entry.source_document_id !== row.obligation_id) return false;
  if (entry.status !== 'POSTED') return false;
  const expectedType =
    row.obligation_kind === 'RECEIVABLE' ? 'OPENING_RECEIVABLE' : 'OPENING_PAYABLE';
  if (entry.source_document_type !== expectedType) return false;
  if (entry.base_currency_code.trim() !== row.currency_code.trim()) return false;

  const lines = await client.query<{ account_code: string; debit_base: string; credit_base: string }>(
    `SELECT account_code, debit_base::text, credit_base::text
     FROM biz.journal_line WHERE journal_entry_id = $1`,
    [row.journal_entry_id]
  );
  if (lines.rows.length < 2) return false;
  let debit = 0n;
  let credit = 0n;
  let scale = 4;
  for (const l of lines.rows) {
    const [dw, df = ''] = l.debit_base.split('.');
    const [cw, cf = ''] = l.credit_base.split('.');
    scale = Math.max(scale, df.length, cf.length);
  }
  const toInt = (v: string) => {
    const [w, f = ''] = v.split('.');
    return BigInt(w + f.padEnd(scale, '0'));
  };
  for (const l of lines.rows) {
    debit += toInt(l.debit_base);
    credit += toInt(l.credit_base);
  }
  if (debit !== credit) return false;
  if (lines.rows.some((l) => l.account_code === 'SUSPENSE' || l.account_code === 'SALES' || l.account_code === 'EXPENSE')) {
    return false;
  }
  const hasEquity = lines.rows.some((l) => l.account_code === 'EQUITY');
  const hasPrimary = lines.rows.some((l) =>
    row.obligation_kind === 'RECEIVABLE' ? l.account_code === 'AR' : l.account_code === 'AP'
  );
  return hasEquity && hasPrimary;
}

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
    originalObligationOn: string | null;
    openingClassification: string | null;
    journalEntryId: string | null;
    version: number;
    accountingCompleteness: AccountingCompleteness;
    journalPosting: 'POSTED' | 'DEFERRED_NO_FROZEN_TEMPLATE';
    settlementEligible: boolean;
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
    original_obligation_on: string | null;
    opening_classification: string | null;
    journal_entry_id: string | null;
    version: string;
  }>(
    `SELECT obligation_id, company_id, moment_id, obligation_kind, party_id,
            currency_code, original_amount::text, outstanding_amount::text,
            status, due_on::text, original_obligation_on::text,
            opening_classification, journal_entry_id, version::text
     FROM biz.obligation
     WHERE company_id = $1
       AND ($2::uuid IS NULL OR moment_id = $2)
       AND ($3::text IS NULL OR obligation_kind = $3)
       AND ($4::text IS NULL OR status = $4)
     ORDER BY created_at DESC
     LIMIT 200`,
    [
      input.companyId,
      input.momentId ?? null,
      input.obligationKind ?? null,
      input.status ?? null,
    ]
  );

  const out = [];
  for (const r of rows.rows) {
    const journalBacked = await verifyJournalBackedEvidence(client, r);
    out.push({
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
      originalObligationOn: r.original_obligation_on,
      openingClassification: r.opening_classification,
      journalEntryId: r.journal_entry_id,
      version: Number(r.version),
      accountingCompleteness: journalBacked
        ? ('JOURNAL_BACKED' as const)
        : ('ACCOUNTING_INCOMPLETE' as const),
      journalPosting: journalBacked
        ? ('POSTED' as const)
        : ('DEFERRED_NO_FROZEN_TEMPLATE' as const),
      // JOURNAL_BACKED necessary but not sufficient — settlement engine is WP-P3.4.
      settlementEligible: false,
    });
  }
  return out;
}
