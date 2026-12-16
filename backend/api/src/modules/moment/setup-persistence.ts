import type { PoolClient } from 'pg';
import type { RequestContext } from '../../platform/request-context/context';
import { insertAudit, insertDomainEventAndOutbox } from '../../platform/events/outbox';
import type { PersonalSetupSystemCode } from '../personal/setup-service';
import { PERSONAL_SETUP_CATALOG } from '../personal/setup-service';
import { throwBusinessUnavailable } from '../../platform/business-isolation/unavailable';

export async function insertPersonalSetupRow(
  client: PoolClient,
  ctx: RequestContext,
  momentId: string,
  systemCode: PersonalSetupSystemCode,
  title: string,
  preferences: Record<string, unknown>,
  status: 'DRAFT' | 'ACTIVE' = 'ACTIVE'
): Promise<string> {
  const inserted = await client.query<{ life_system_setup_id: string }>(
    `INSERT INTO personal.life_system_setup (
       user_id, moment_id, system_code, title, preferences, status, version
     ) VALUES ($1, $2, $3, $4, $5::jsonb, $6, 1)
     RETURNING life_system_setup_id`,
    [ctx.userId, momentId, systemCode, title, JSON.stringify(preferences), status]
  );
  const setupId = inserted.rows[0]!.life_system_setup_id;
  if (status === 'DRAFT') {
    return setupId;
  }
  const catalog = PERSONAL_SETUP_CATALOG.find((s) => s.systemCode === systemCode)!;
  const { domainEventId } = await insertDomainEventAndOutbox(client, ctx, {
    eventName: 'PersonalSetupActivated',
    domainCode: 'PERSONAL',
    aggregateType: 'LIFE_SYSTEM_SETUP',
    aggregateId: setupId,
    scopeType: 'MOMENT',
    scopeId: momentId,
    payload: { setupId, systemCode, momentId, title },
  });
  await insertAudit(client, ctx, 'PERSONAL_SETUP_ACTIVATE', 'LIFE_SYSTEM_SETUP', setupId, domainEventId, {
    systemCode,
    momentId,
    title,
    momentTypeCode: catalog.defaultMomentTypeCode,
  });
  return setupId;
}

export async function insertBusinessFamilyContext(
  client: PoolClient,
  momentId: string,
  familyCode: string,
  title: string
): Promise<void> {
  if (familyCode === 'TEAM_OPERATIONS') {
    await client.query(
      `INSERT INTO business.team_operations_context (moment_id, business_family, objective_text, status)
       VALUES ($1, 'TEAM_OPERATIONS', $2, 'ACTIVE')
       ON CONFLICT (moment_id) DO NOTHING`,
      [momentId, title]
    );
  } else if (familyCode === 'BUSINESS_RUNWAY') {
    await client.query(
      `INSERT INTO business.business_runway_context (moment_id, business_family, scenario_name, status)
       VALUES ($1, 'BUSINESS_RUNWAY', $2, 'ACTIVE')
       ON CONFLICT (moment_id) DO NOTHING`,
      [momentId, title]
    );
  } else if (familyCode === 'BUSINESS_OPERATIONS') {
    await client.query(
      `INSERT INTO business.business_operations_context (moment_id, business_family, objective_text, status)
       VALUES ($1, 'BUSINESS_OPERATIONS', $2, 'ACTIVE')
       ON CONFLICT (moment_id) DO NOTHING`,
      [momentId, title]
    );
  }
}

export async function insertBusinessSetupRow(
  _client: PoolClient,
  _ctx: RequestContext,
  _momentId: string,
  _companyId: string | null,
  _familyCode: string,
  _title: string,
  _preferences: Record<string, unknown>,
  _status: 'DRAFT' | 'ACTIVE' = 'ACTIVE'
): Promise<string> {
  // P0-B: fail closed — no new Business setups during rebuild isolation.
  throwBusinessUnavailable();
}

/**
 * Rewrite business setup preferences in place (DRAFT or ACTIVE).
 * Setup document edits after go-live must round-trip the same Figma fields.
 */
export async function updateBusinessSetupDraftRow(
  _client: PoolClient,
  _momentId: string,
  _title: string,
  _preferences: Record<string, unknown>
): Promise<string | null> {
  // P0-B: fail closed — do not rewrite Business setups during rebuild isolation.
  throwBusinessUnavailable();
}

/**
 * Keep `core.moment.moment_type_id` aligned with `preferences.subtype`.
 * Phase 1A: marketing subtype lock removed with Business V4 tear-down.
 */
export async function syncBusinessMomentTypeFromSubtype(
  client: PoolClient,
  momentId: string,
  subtypeCode: string
): Promise<string | null> {
  const code = String(subtypeCode ?? '')
    .trim()
    .toUpperCase();
  if (!code) return null;
  const typeRow = await client.query<{ moment_type_id: string; code: string }>(
    `SELECT moment_type_id, code
     FROM core.moment_type
     WHERE domain_code = 'BUSINESS' AND code = $1 AND status = 'ACTIVE'
     LIMIT 1`,
    [code]
  );
  const next = typeRow.rows[0];
  if (!next) return null;
  await client.query(
    `UPDATE core.moment
     SET moment_type_id = $2, updated_at = now()
     WHERE moment_id = $1
       AND moment_type_id IS DISTINCT FROM $2`,
    [momentId, next.moment_type_id]
  );
  return next.code;
}

export function catalogSubtitleForPersonal(systemCode: PersonalSetupSystemCode): string {
  return PERSONAL_SETUP_CATALOG.find((s) => s.systemCode === systemCode)?.subtitle ?? '';
}

export function catalogSubtitleForBusiness(familyCode: string): string {
  // Business vertical wiped (blank canvas).
  void familyCode;
  return '';
}
