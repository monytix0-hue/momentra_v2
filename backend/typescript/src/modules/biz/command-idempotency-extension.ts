/**
 * WP-P2.7 — Optional company-scoped fingerprint mirror.
 * Authoritative idempotency remains platform.idempotency_record via runCommand.
 */
import type { PoolClient } from 'pg';
import { AppError, ErrorCode } from '../../platform/errors/errors';

export interface BizIdempotencyMirrorInput {
  operationCode: string;
  idempotencyKey: string;
  companyId: string;
  momentId?: string | null;
  requestHash: string;
  resourceType?: string | null;
  resourceId?: string | null;
  /** Must already be redacted (e.g. invite secrets stripped). */
  resultJson?: unknown;
}

export async function mirrorBizIdempotencyExtension(
  client: PoolClient,
  input: BizIdempotencyMirrorInput
): Promise<void> {
  await client.query(
    `INSERT INTO biz.command_idempotency_extension (
       operation_code, idempotency_key, company_id, moment_id,
       request_hash, resource_type, resource_id, result_json
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
     ON CONFLICT (operation_code, idempotency_key) DO NOTHING`,
    [
      input.operationCode,
      input.idempotencyKey,
      input.companyId,
      input.momentId ?? null,
      input.requestHash,
      input.resourceType ?? null,
      input.resourceId ?? null,
      input.resultJson === undefined ? null : JSON.stringify(input.resultJson),
    ]
  );
}

export async function assertBizIdempotencyTenantIsolation(
  client: PoolClient,
  operationCode: string,
  idempotencyKey: string,
  companyId: string
): Promise<void> {
  const row = await client.query<{ company_id: string }>(
    `SELECT company_id
     FROM biz.command_idempotency_extension
     WHERE operation_code = $1 AND idempotency_key = $2`,
    [operationCode, idempotencyKey]
  );
  if (row.rows[0] && row.rows[0].company_id !== companyId) {
    throw new AppError(ErrorCode.GOVERNANCE_DENIED, 'Idempotency key is not valid for this company.', 403, {
      reasonCode: 'IDEMPOTENCY_TENANT_ISOLATION',
    });
  }
}
