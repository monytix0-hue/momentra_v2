import { RETAIL_STORY_CHAPTERS, getStoryComposer } from './profiles';
import type { StorySnapshot } from './snapshot';
import type { OperatingEventRow } from '../business/operating-catalog';
import { composeRetailSnapshot, isRetailStoreStorySubtype } from './retail-story-v3';

export interface RetailStoryInput {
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

function emptyRetailStub(input: RetailStoryInput): StorySnapshot {
  const composer = getStoryComposer('RETAIL_FOOD_CONSUMER');
  return {
    identity: {
      momentId: input.momentId,
      title: input.title,
      momentTypeCode: null,
      groupFamily: null,
      familyProfile: 'RETAIL_FOOD_CONSUMER',
      startAt: null,
      endAt: null,
      completedAt: null,
      currencyCode: String(input.currency ?? 'INR'),
    },
    people: [],
    metrics: {},
    timeline: [],
    money: {
      contributed: 0,
      spent: 0,
      remaining: 0,
      unsettled: 0,
      target: null,
      categories: [],
      contributors: [],
      payers: [],
      expenses: [],
    },
    places: [],
    decisions: [],
    memories: [],
    photos: [],
    narrative: { opening: input.title, insights: [] },
    chapters: [...RETAIL_STORY_CHAPTERS],
    display: composer,
  };
}

/**
 * RETAIL_STORE only — Harbor Mart P1–P8 from posted facts (`composeRetailSnapshot`).
 * Restaurant is composed in `restaurant-story-v3.ts` (never here).
 * Consumer Services is composed in `consumer-story-v3.ts` (never here).
 */
export function composeRetailStory(input: RetailStoryInput): StorySnapshot {
  if (!isRetailStoreStorySubtype(input.subtype)) {
    return emptyRetailStub(input);
  }
  const today = new Date().toISOString().slice(0, 10);
  const start = String(input.startAt ?? '').slice(0, 10) || today;
  const end = String(input.endAt ?? '').slice(0, 10) || today;
  return composeRetailSnapshot({
    momentId: input.momentId,
    title: input.title,
    currency: String(input.currency ?? 'INR'),
    events: input.events ?? [],
    start,
    end,
    monthlyTarget: input.monthlyTarget ?? null,
    targetMetric: input.targetMetric ?? null,
  });
}
