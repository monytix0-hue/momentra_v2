/**
 * Legacy Consumer Services Story entry. Callers should prefer
 * `composeConsumerServiceStoryPages` / `composeConsumerSnapshot` in
 * `consumer-story-v3.ts`. This module delegates to that real-data composer
 * so the typo-ridden Phase-1 stub is no longer the live path.
 *
 * Retail, Restaurant, Trading, Distribution, Marketing, and Manufacturing
 * stories are not composed here.
 */

import type { OperatingEventRow } from '../business/operating-catalog';
import type { StorySnapshot } from './snapshot';
import {
  composeConsumerSnapshot,
  composeConsumerServiceStoryPages,
  type ConsumerStoryArgs,
} from './consumer-story-v3';

export interface ServiceEvent {
  operatingEventId: string;
  eventType: string;
  title: string;
  amount: string | null;
  quantity: string | null;
  counterpartyName: string | null;
  paymentStatus: string;
  approvalStatus: string;
  occurredAt: string;
  parentEventId: string | null;
  rejectedQuantity?: string | null;
  contract?: OperatingEventRow['contract'];
  lines?: OperatingEventRow['lines'];
  channelName?: string | null;
  currencyCode?: string | null;
  dueAt?: string | null;
  ledgerStatus?: 'SUPERSEDED' | null;
  note?: string | null;
  submittedByUserId?: string;
  decidedByUserId?: string | null;
  paymentRelevance?: string;
}

export interface ServiceStoryInput {
  momentId: string;
  title: string;
  subtype: string;
  currency: string;
  startAt: string | null;
  endAt: string | null;
  channels?: string[];
  participants?: string[];
  events: ServiceEvent[];
  monthlyTarget?: number | null;
  targetMetric?: string | null;
}

function asRows(events: ServiceEvent[]): OperatingEventRow[] {
  return events.map((row) => ({
    operatingEventId: row.operatingEventId,
    eventType: row.eventType,
    title: row.title,
    note: row.note ?? null,
    amount: row.amount,
    quantity: row.quantity,
    paymentStatus: row.paymentStatus,
    approvalStatus: row.approvalStatus,
    paymentRelevance: row.paymentRelevance ?? 'NONE',
    submittedByUserId: row.submittedByUserId ?? '',
    decidedByUserId: row.decidedByUserId ?? null,
    occurredAt: row.occurredAt,
    parentEventId: row.parentEventId,
    counterpartyName: row.counterpartyName,
    channelName: row.channelName ?? null,
    currencyCode: row.currencyCode ?? 'INR',
    dueAt: row.dueAt ?? null,
    contract: row.contract ?? null,
    lines: row.lines,
    ledgerStatus: row.ledgerStatus ?? null,
    master: null,
  }));
}

/** @deprecated Use `composeConsumerSnapshot` / `composeConsumerServiceStoryPages`. */
export function composeServiceStory(input: ServiceStoryInput): StorySnapshot {
  const start = (input.startAt ?? input.events[0]?.occurredAt ?? new Date().toISOString()).slice(0, 10);
  const end = (input.endAt ?? start).slice(0, 10);
  return composeConsumerSnapshot({
    momentId: input.momentId,
    title: input.title,
    currency: input.currency || 'INR',
    events: asRows(input.events),
    start,
    end,
    monthlyTarget: input.monthlyTarget ?? null,
    targetMetric: input.targetMetric ?? null,
  });
}

export function composeServiceStoryPages(args: ConsumerStoryArgs) {
  return composeConsumerServiceStoryPages(args);
}
