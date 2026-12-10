/**
 * WP-P2.9 — Canonical biz event envelope (freeze event-schemas required fields).
 * Persisted as domain_event columns + metadata; payload remains minimized domain evidence.
 */
import type { RequestContext } from '../../../platform/request-context/context';
import {
  BIZ_ENVELOPE_DOMAIN,
  BIZ_EVENT_SCHEMA_VERSION,
  bizCanonicalEventType,
  resolveBizEventDefinition,
} from './registry';

export interface BizEnvelopeInput {
  eventName: string;
  companyId: string;
  momentId?: string | null;
  aggregateType: string;
  aggregateId: string;
  aggregateVersion: number;
  commandId: string;
  causationId?: string | null;
  payload: Record<string, unknown>;
  sourceReferences?: unknown[];
  businessEffectiveOn?: string | null;
}

export interface BizEventEnvelope {
  eventId: string | null;
  eventType: string;
  eventSchemaVersion: string;
  domain: typeof BIZ_ENVELOPE_DOMAIN;
  companyId: string;
  momentId: string | null;
  aggregateType: string;
  aggregateId: string;
  aggregateVersion: number;
  commandId: string;
  correlationId: string;
  causationId: string | null;
  actorUserId: string;
  businessEffectiveOn: string | null;
  occurredAt: string;
  payload: Record<string, unknown>;
  sourceReferences: unknown[];
  /** PascalCase persistence name (DB constraint). */
  persistedEventName: string;
  freezeStatus: string;
}

export function buildBizEventEnvelope(
  ctx: RequestContext,
  input: BizEnvelopeInput,
  opts?: { eventId?: string | null; occurredAt?: Date }
): BizEventEnvelope {
  const def = resolveBizEventDefinition(input.eventName);
  const canonical =
    bizCanonicalEventType(input.eventName) ??
    // Extension / security events keep an explicit non-freeze type marker (not renamed).
    `biz.v1.extension.${input.eventName}`;

  return {
    eventId: opts?.eventId ?? null,
    eventType: canonical,
    eventSchemaVersion: BIZ_EVENT_SCHEMA_VERSION,
    domain: BIZ_ENVELOPE_DOMAIN,
    companyId: input.companyId,
    momentId: input.momentId ?? null,
    aggregateType: input.aggregateType,
    aggregateId: input.aggregateId,
    aggregateVersion: input.aggregateVersion,
    commandId: input.commandId,
    correlationId: ctx.correlationId,
    causationId: input.causationId ?? null,
    actorUserId: ctx.userId,
    businessEffectiveOn: input.businessEffectiveOn ?? null,
    occurredAt: (opts?.occurredAt ?? new Date()).toISOString(),
    payload: input.payload,
    sourceReferences: input.sourceReferences ?? [],
    persistedEventName: input.eventName,
    freezeStatus: def?.freezeStatus ?? 'EXTENSION_EVIDENCE',
  };
}

/** Metadata stored on events.domain_event.metadata (durable, queryable). */
export function bizEnvelopeMetadata(envelope: BizEventEnvelope): Record<string, unknown> {
  return {
    eventType: envelope.eventType,
    eventSchemaVersion: envelope.eventSchemaVersion,
    domain: envelope.domain,
    companyId: envelope.companyId,
    momentId: envelope.momentId,
    commandId: envelope.commandId,
    freezeStatus: envelope.freezeStatus,
    namespace: 'biz.v1',
  };
}

/** Major schema version gate used by consumers. */
export function assertSupportedBizEventSchemaVersion(version: string | number | null | undefined): void {
  const raw = version == null ? '' : String(version);
  const major = Number.parseInt(raw.split('.')[0] ?? '', 10);
  if (!Number.isFinite(major) || major !== 1) {
    const err = new Error(`Unsupported event schema version: ${raw || '(missing)'}`);
    (err as Error & { code: string }).code = 'UNSUPPORTED_EVENT_VERSION';
    throw err;
  }
}
