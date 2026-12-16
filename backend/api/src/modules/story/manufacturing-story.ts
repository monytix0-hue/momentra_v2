import type { StorySnapshot } from './snapshot';
import type { OperatingEventRow } from '../business/operating-catalog';
import {
  composeManufacturingSnapshot,
  isMadeToOrderStorySubtype,
} from './manufacturing-story-v3';

export interface ManufacturingStoryInput {
  momentId: string;
  title: string;
  subtype?: string;
  currency?: string;
  startAt?: string | null;
  endAt?: string | null;
  events?: OperatingEventRow[];
  monthlyTarget?: number | null;
  targetMetric?: string | null;
  channels?: string[];
  participants?: string[];
  [key: string]: unknown;
}

/** Routes by subtype to the v3 Standard or MTO composer — never the empty stub, never Trading. */
export function composeManufacturingStory(input: ManufacturingStoryInput): StorySnapshot {
  const today = new Date().toISOString().slice(0, 10);
  const start = String(input.startAt ?? '').slice(0, 10) || today;
  const end = String(input.endAt ?? '').slice(0, 10) || today;
  const subtype = isMadeToOrderStorySubtype(input.subtype) ? 'MADE_TO_ORDER' : 'STANDARD_PRODUCTION';
  return composeManufacturingSnapshot({
    momentId: input.momentId,
    title: input.title,
    currency: String(input.currency ?? 'INR'),
    subtype,
    events: input.events ?? [],
    start,
    end,
    monthlyTarget: input.monthlyTarget ?? null,
    targetMetric: input.targetMetric ?? null,
  });
}
