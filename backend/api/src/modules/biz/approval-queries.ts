/**
 * WP-P2.8 — Approval policy + queue projection queries (read path).
 */
import type { PoolClient } from 'pg';
import type { RequestContext } from '../../platform/request-context/context';
import { assertAuthorized } from './authz/authorize';
import { normalizeRoleTemplateId } from './authz/role-templates';
import { assertActiveCompanyMember } from './membership-authz';

export async function listApprovalPoliciesQuery(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  opts?: { actionCode?: string; momentId?: string | null }
) {
  const access = await assertActiveCompanyMember(client, ctx, companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  assertAuthorized({
    actorUserId: ctx.userId,
    companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    action: 'approval.policy.list',
    requiredPermissions: ['PERM-GOV-SETTINGS-WRITE'],
    resource: { companyId, financialSensitivity: 'governance', state: 'ACTIVE' },
  });

  const r = await client.query(
    `SELECT rule_id, company_id, moment_id, action_code, currency_code,
            threshold_amount::text AS threshold_amount, requires_approval,
            effective_from, effective_to, version, created_at, updated_at
     FROM biz.approval_threshold_rule
     WHERE company_id = $1
       AND ($2::text IS NULL OR action_code = $2)
       AND ($3::uuid IS NULL OR moment_id = $3 OR moment_id IS NULL)
     ORDER BY action_code, currency_code, (moment_id IS NULL), version DESC`,
    [companyId, opts?.actionCode ?? null, opts?.momentId ?? null]
  );
  return r.rows.map((row) => ({
    ruleId: row.rule_id,
    companyId: row.company_id,
    momentId: row.moment_id,
    actionCode: row.action_code,
    currencyCode: row.currency_code,
    thresholdAmount: row.threshold_amount,
    requiresApproval: row.requires_approval,
    effectiveFrom: row.effective_from,
    effectiveTo: row.effective_to,
    version: Number(row.version),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export async function listApprovalQueueQuery(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  opts?: { status?: string; momentId?: string | null }
) {
  const access = await assertActiveCompanyMember(client, ctx, companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);
  assertAuthorized({
    actorUserId: ctx.userId,
    companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    action: 'approval.queue.list',
    requiredPermissions: ['PERM-APPR-ACT'],
    resource: { companyId, financialSensitivity: 'none', state: 'ACTIVE' },
  });

  const status = opts?.status ?? 'PENDING';
  const r = await client.query(
    `SELECT approval_request_id, company_id, moment_id, action_code, payload_hash,
            status, submitted_by_user_id, decided_by_user_id, target_command_id,
            version, created_at, updated_at
     FROM biz.approval_request
     WHERE company_id = $1
       AND status = $2
       AND ($3::uuid IS NULL OR moment_id = $3)
     ORDER BY created_at ASC`,
    [companyId, status, opts?.momentId ?? null]
  );
  return r.rows.map((row) => ({
    approvalRequestId: row.approval_request_id,
    companyId: row.company_id,
    momentId: row.moment_id,
    actionCode: row.action_code,
    payloadHash: row.payload_hash,
    status: row.status,
    submittedByUserId: row.submitted_by_user_id,
    decidedByUserId: row.decided_by_user_id,
    targetCommandId: row.target_command_id,
    version: Number(row.version),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export async function getApprovalRequestQuery(
  client: PoolClient,
  ctx: RequestContext,
  companyId: string,
  approvalRequestId: string
) {
  const access = await assertActiveCompanyMember(client, ctx, companyId);
  const roleId = normalizeRoleTemplateId(access.membership.roleCode);

  const r = await client.query(
    `SELECT approval_request_id, company_id, moment_id, action_code, payload_hash, payload_json,
            status, submitted_by_user_id, decided_by_user_id, target_command_id,
            version, created_at, updated_at
     FROM biz.approval_request
     WHERE approval_request_id = $1 AND company_id = $2`,
    [approvalRequestId, companyId]
  );
  const row = r.rows[0];
  if (!row) return null;

  const isSubmitter = row.submitted_by_user_id === ctx.userId;
  assertAuthorized({
    actorUserId: ctx.userId,
    companyId,
    membershipStatus: 'ACTIVE',
    roleId,
    action: 'approval.request.read',
    requiredPermissions: isSubmitter ? ['PERM-APPR-SUBMIT'] : ['PERM-APPR-ACT'],
    resource: { companyId, financialSensitivity: 'none', state: 'ACTIVE' },
  });

  return {
    approvalRequestId: row.approval_request_id,
    companyId: row.company_id,
    momentId: row.moment_id,
    actionCode: row.action_code,
    payloadHash: row.payload_hash,
    payload: row.payload_json,
    status: row.status,
    submittedByUserId: row.submitted_by_user_id,
    decidedByUserId: row.decided_by_user_id,
    targetCommandId: row.target_command_id,
    version: Number(row.version),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
