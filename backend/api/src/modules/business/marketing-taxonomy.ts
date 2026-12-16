/**
 * Marketing Campaigns v6.0 taxonomy — seven lifecycle stages, twelve channel families,
 * suggestion matrix, and legacy action→stage mapping (Development Delta).
 */

export const MARKETING_LIFECYCLE_STAGES = [
  { key: 'ATY-01', code: 'PLAN', label: 'Plan', shortLabel: 'Plan' },
  { key: 'ATY-02', code: 'CREATE', label: 'Create', shortLabel: 'Create' },
  { key: 'ATY-03', code: 'PREPARE', label: 'Prepare', shortLabel: 'Prepare' },
  { key: 'ATY-04', code: 'EXECUTE', label: 'Execute', shortLabel: 'Execute' },
  { key: 'ATY-05', code: 'MEASURE', label: 'Measure', shortLabel: 'Measure' },
  { key: 'ATY-06', code: 'OPTIMIZE', label: 'Optimize', shortLabel: 'Optimize' },
  { key: 'ATY-07', code: 'REVIEW', label: 'Review', shortLabel: 'Review' },
] as const;

export type MarketingLifecycleCode = (typeof MARKETING_LIFECYCLE_STAGES)[number]['code'];

export const MARKETING_CHANNEL_FAMILIES = [
  { key: 'CH-01', code: 'SOCIAL', label: 'Social Media' },
  { key: 'CH-02', code: 'SEARCH', label: 'Search Marketing' },
  { key: 'CH-03', code: 'DIGITAL_ADS', label: 'Digital Advertising' },
  { key: 'CH-04', code: 'WEBSITE', label: 'Website & Landing Pages' },
  { key: 'CH-05', code: 'DIRECT', label: 'Direct Communication' },
  { key: 'CH-06', code: 'INFLUENCERS', label: 'Influencers & Partnerships' },
  { key: 'CH-07', code: 'PRINT', label: 'Print Media' },
  { key: 'CH-08', code: 'OUTDOOR', label: 'Outdoor Advertising' },
  { key: 'CH-09', code: 'BROADCAST', label: 'Broadcast Media' },
  { key: 'CH-10', code: 'EVENTS', label: 'Events & Activations' },
  { key: 'CH-11', code: 'PR', label: 'Public Relations' },
  { key: 'CH-12', code: 'OTHER', label: 'Other / Custom' },
] as const;

export type MarketingChannelFamilyCode = (typeof MARKETING_CHANNEL_FAMILIES)[number]['code'];

/** Operational action context — independent of lifecycle stage (gates evidence/booking). */
export const MARKETING_OPERATIONAL_ACTIONS = [
  'CREATIVE',
  'PUBLISH',
  'BOOKING',
  'EVENT',
  'OUTREACH',
  'RESEARCH',
  'REPORTING',
  'OTHER',
] as const;

export type MarketingOperationalAction = (typeof MARKETING_OPERATIONAL_ACTIONS)[number];

export type MarketingActivityScope = 'CAMPAIGN' | 'CHANNEL';

const STAGE_BY_CODE = new Map(MARKETING_LIFECYCLE_STAGES.map((s) => [s.code, s]));
const STAGE_BY_KEY = new Map(MARKETING_LIFECYCLE_STAGES.map((s) => [s.key, s]));
const FAMILY_BY_CODE = new Map(MARKETING_CHANNEL_FAMILIES.map((f) => [f.code, f]));
const FAMILY_BY_KEY = new Map(MARKETING_CHANNEL_FAMILIES.map((f) => [f.key, f]));

/** Suggestion cell: name + optional operational action. */
export type MarketingSuggestion = {
  name: string;
  operationalAction: MarketingOperationalAction;
};

type FamilySuggestions = Record<MarketingLifecycleCode, MarketingSuggestion>;

const MATRIX: Record<MarketingChannelFamilyCode, FamilySuggestions> = {
  SOCIAL: {
    PLAN: { name: 'Audience strategy', operationalAction: 'RESEARCH' },
    CREATE: { name: 'Posts/reels', operationalAction: 'CREATIVE' },
    PREPARE: { name: 'Schedule or configure ads', operationalAction: 'BOOKING' },
    EXECUTE: { name: 'Publish or run ads', operationalAction: 'PUBLISH' },
    MEASURE: { name: 'Track engagement/leads', operationalAction: 'REPORTING' },
    OPTIMIZE: { name: 'Refine content/targeting', operationalAction: 'OTHER' },
    REVIEW: { name: 'Review social results', operationalAction: 'REPORTING' },
  },
  SEARCH: {
    PLAN: { name: 'Keyword strategy', operationalAction: 'RESEARCH' },
    CREATE: { name: 'Search copy/content', operationalAction: 'CREATIVE' },
    PREPARE: { name: 'Configure tracking or SEO', operationalAction: 'BOOKING' },
    EXECUTE: { name: 'Launch ads/publish SEO pages', operationalAction: 'PUBLISH' },
    MEASURE: { name: 'Track conversions/traffic', operationalAction: 'REPORTING' },
    OPTIMIZE: { name: 'Refine bids/content', operationalAction: 'OTHER' },
    REVIEW: { name: 'Review search results', operationalAction: 'REPORTING' },
  },
  DIGITAL_ADS: {
    PLAN: { name: 'Media strategy', operationalAction: 'RESEARCH' },
    CREATE: { name: 'Ad assets/video', operationalAction: 'CREATIVE' },
    PREPARE: { name: 'Configure placements', operationalAction: 'BOOKING' },
    EXECUTE: { name: 'Launch digital ads', operationalAction: 'PUBLISH' },
    MEASURE: { name: 'Track impressions/clicks', operationalAction: 'REPORTING' },
    OPTIMIZE: { name: 'Refine placements', operationalAction: 'OTHER' },
    REVIEW: { name: 'Review ad performance', operationalAction: 'REPORTING' },
  },
  WEBSITE: {
    PLAN: { name: 'Conversion journey', operationalAction: 'RESEARCH' },
    CREATE: { name: 'Page content', operationalAction: 'CREATIVE' },
    PREPARE: { name: 'Configure forms/tracking', operationalAction: 'BOOKING' },
    EXECUTE: { name: 'Publish page', operationalAction: 'PUBLISH' },
    MEASURE: { name: 'Track visits/conversions', operationalAction: 'REPORTING' },
    OPTIMIZE: { name: 'Improve conversion', operationalAction: 'OTHER' },
    REVIEW: { name: 'Review website results', operationalAction: 'REPORTING' },
  },
  DIRECT: {
    PLAN: { name: 'Audience segments', operationalAction: 'RESEARCH' },
    CREATE: { name: 'Message/script', operationalAction: 'CREATIVE' },
    PREPARE: { name: 'Prepare eligible contact list', operationalAction: 'BOOKING' },
    EXECUTE: { name: 'Send messages/contact', operationalAction: 'OUTREACH' },
    MEASURE: { name: 'Track responses', operationalAction: 'REPORTING' },
    OPTIMIZE: { name: 'Refine message', operationalAction: 'OTHER' },
    REVIEW: { name: 'Review outreach', operationalAction: 'REPORTING' },
  },
  INFLUENCERS: {
    PLAN: { name: 'Partner selection', operationalAction: 'RESEARCH' },
    CREATE: { name: 'Collaboration brief', operationalAction: 'CREATIVE' },
    PREPARE: { name: 'Agree deliverables', operationalAction: 'BOOKING' },
    EXECUTE: { name: 'Launch collaboration', operationalAction: 'PUBLISH' },
    MEASURE: { name: 'Track attributed results', operationalAction: 'REPORTING' },
    OPTIMIZE: { name: 'Refine partnership', operationalAction: 'OTHER' },
    REVIEW: { name: 'Review partner outcomes', operationalAction: 'REPORTING' },
  },
  PRINT: {
    PLAN: { name: 'Publication strategy', operationalAction: 'RESEARCH' },
    CREATE: { name: 'Artwork', operationalAction: 'CREATIVE' },
    PREPARE: { name: 'Book placement', operationalAction: 'BOOKING' },
    EXECUTE: { name: 'Publish/distribute', operationalAction: 'PUBLISH' },
    MEASURE: { name: 'Track enquiries', operationalAction: 'REPORTING' },
    OPTIMIZE: { name: 'Revise placement/message', operationalAction: 'OTHER' },
    REVIEW: { name: 'Review print results', operationalAction: 'REPORTING' },
  },
  OUTDOOR: {
    PLAN: { name: 'Location strategy', operationalAction: 'RESEARCH' },
    CREATE: { name: 'Billboard creative', operationalAction: 'CREATIVE' },
    PREPARE: { name: 'Book/install readiness', operationalAction: 'BOOKING' },
    EXECUTE: { name: 'Display campaign', operationalAction: 'PUBLISH' },
    MEASURE: { name: 'Record measured response', operationalAction: 'REPORTING' },
    OPTIMIZE: { name: 'Refine location/message', operationalAction: 'OTHER' },
    REVIEW: { name: 'Review outdoor results', operationalAction: 'REPORTING' },
  },
  BROADCAST: {
    PLAN: { name: 'Audience strategy', operationalAction: 'RESEARCH' },
    CREATE: { name: 'Commercial/audio', operationalAction: 'CREATIVE' },
    PREPARE: { name: 'Book airtime', operationalAction: 'BOOKING' },
    EXECUTE: { name: 'Broadcast', operationalAction: 'PUBLISH' },
    MEASURE: { name: 'Track measured response', operationalAction: 'REPORTING' },
    OPTIMIZE: { name: 'Adjust frequency', operationalAction: 'OTHER' },
    REVIEW: { name: 'Review broadcast results', operationalAction: 'REPORTING' },
  },
  EVENTS: {
    PLAN: { name: 'Event objective', operationalAction: 'RESEARCH' },
    CREATE: { name: 'Event materials', operationalAction: 'CREATIVE' },
    PREPARE: { name: 'Arrange resources', operationalAction: 'BOOKING' },
    EXECUTE: { name: 'Conduct activation', operationalAction: 'EVENT' },
    MEASURE: { name: 'Track attendance/orders', operationalAction: 'REPORTING' },
    OPTIMIZE: { name: 'Improve format/follow-up', operationalAction: 'OTHER' },
    REVIEW: { name: 'Review event results', operationalAction: 'REPORTING' },
  },
  PR: {
    PLAN: { name: 'Communication strategy', operationalAction: 'RESEARCH' },
    CREATE: { name: 'Press release', operationalAction: 'CREATIVE' },
    PREPARE: { name: 'Coordinate media', operationalAction: 'BOOKING' },
    EXECUTE: { name: 'Release/interview', operationalAction: 'PUBLISH' },
    MEASURE: { name: 'Track coverage', operationalAction: 'REPORTING' },
    OPTIMIZE: { name: 'Refine messaging', operationalAction: 'OTHER' },
    REVIEW: { name: 'Review PR results', operationalAction: 'REPORTING' },
  },
  OTHER: {
    PLAN: { name: 'Custom plan', operationalAction: 'RESEARCH' },
    CREATE: { name: 'Custom assets', operationalAction: 'CREATIVE' },
    PREPARE: { name: 'Custom preparation', operationalAction: 'BOOKING' },
    EXECUTE: { name: 'Custom execution', operationalAction: 'OTHER' },
    MEASURE: { name: 'Custom measurement', operationalAction: 'REPORTING' },
    OPTIMIZE: { name: 'Custom improvement', operationalAction: 'OTHER' },
    REVIEW: { name: 'Custom review', operationalAction: 'REPORTING' },
  },
};

const CAMPAIGN_LEVEL: Partial<Record<MarketingLifecycleCode, MarketingSuggestion>> = {
  PLAN: { name: 'Define objective, audience, message and targets', operationalAction: 'RESEARCH' },
  CREATE: { name: 'Master creative concept', operationalAction: 'CREATIVE' },
  PREPARE: { name: 'Assign owners and confirm resources', operationalAction: 'BOOKING' },
  EXECUTE: { name: 'Coordinate cross-channel launch', operationalAction: 'PUBLISH' },
  MEASURE: { name: 'Consolidate compatible results', operationalAction: 'REPORTING' },
  OPTIMIZE: { name: 'Review strategy and propose revisions', operationalAction: 'OTHER' },
  REVIEW: { name: 'Final report and lessons', operationalAction: 'REPORTING' },
};

export function normalizeLifecycleStage(raw: string | null | undefined): MarketingLifecycleCode | null {
  const v = String(raw ?? '').trim().toUpperCase();
  if (!v) return null;
  if (STAGE_BY_CODE.has(v as MarketingLifecycleCode)) return v as MarketingLifecycleCode;
  const byKey = STAGE_BY_KEY.get(v as (typeof MARKETING_LIFECYCLE_STAGES)[number]['key']);
  if (byKey) return byKey.code;
  const byLabel = MARKETING_LIFECYCLE_STAGES.find(
    (s) => s.label.toUpperCase() === v || s.shortLabel.toUpperCase() === v
  );
  return byLabel?.code ?? null;
}

export function normalizeChannelFamily(raw: string | null | undefined): MarketingChannelFamilyCode | null {
  const v = String(raw ?? '').trim().toUpperCase().replace(/\s+/g, '_');
  if (!v) return null;
  if (FAMILY_BY_CODE.has(v as MarketingChannelFamilyCode)) return v as MarketingChannelFamilyCode;
  const byKey = FAMILY_BY_KEY.get(v as (typeof MARKETING_CHANNEL_FAMILIES)[number]['key']);
  if (byKey) return byKey.code;
  const compact = v.replace(/[^A-Z0-9]/g, '');
  const byLabel = MARKETING_CHANNEL_FAMILIES.find(
    (f) => f.label.toUpperCase().replace(/[^A-Z0-9]/g, '') === compact || f.code === v
  );
  return byLabel?.code ?? null;
}

export function normalizeOperationalAction(raw: string | null | undefined): MarketingOperationalAction | null {
  const v = String(raw ?? '').trim().toUpperCase();
  if ((MARKETING_OPERATIONAL_ACTIONS as readonly string[]).includes(v)) {
    return v as MarketingOperationalAction;
  }
  return null;
}

export function normalizeActivityScope(raw: string | null | undefined): MarketingActivityScope | null {
  const v = String(raw ?? '').trim().toUpperCase();
  if (v === 'CAMPAIGN' || v === 'CAMPAIGN_LEVEL' || v === 'M') return 'CAMPAIGN';
  if (v === 'CHANNEL' || v === 'CHANNEL_SPECIFIC') return 'CHANNEL';
  return null;
}

/**
 * Map legacy QA-01 chips (Creative/Publish/…) to lifecycle + operational action.
 * Ambiguous values stay unclassified (null stage).
 */
export function mapLegacyActivityType(raw: string | null | undefined): {
  lifecycleStage: MarketingLifecycleCode | null;
  operationalAction: MarketingOperationalAction | null;
  legacyUnclassified: boolean;
} {
  const v = String(raw ?? '').trim().toUpperCase();
  if (!v) return { lifecycleStage: null, operationalAction: null, legacyUnclassified: false };
  if (normalizeLifecycleStage(v)) {
    return {
      lifecycleStage: normalizeLifecycleStage(v),
      operationalAction: null,
      legacyUnclassified: false,
    };
  }
  const table: Record<string, { lifecycleStage: MarketingLifecycleCode; operationalAction: MarketingOperationalAction }> = {
    CREATIVE: { lifecycleStage: 'CREATE', operationalAction: 'CREATIVE' },
    PUBLISH: { lifecycleStage: 'EXECUTE', operationalAction: 'PUBLISH' },
    BOOKING: { lifecycleStage: 'PREPARE', operationalAction: 'BOOKING' },
    EVENT: { lifecycleStage: 'EXECUTE', operationalAction: 'EVENT' },
    OUTREACH: { lifecycleStage: 'EXECUTE', operationalAction: 'OUTREACH' },
    RESEARCH: { lifecycleStage: 'PLAN', operationalAction: 'RESEARCH' },
    REPORTING: { lifecycleStage: 'MEASURE', operationalAction: 'REPORTING' },
    REPORT: { lifecycleStage: 'REVIEW', operationalAction: 'REPORTING' },
    HOLD: { lifecycleStage: 'OPTIMIZE', operationalAction: 'OTHER' },
  };
  const hit = table[v];
  if (hit) return { ...hit, legacyUnclassified: false };
  return { lifecycleStage: null, operationalAction: 'OTHER', legacyUnclassified: true };
}

export function suggestionFor(args: {
  lifecycleStage: MarketingLifecycleCode;
  activityScope: MarketingActivityScope;
  channelFamily?: MarketingChannelFamilyCode | null;
}): MarketingSuggestion {
  if (args.activityScope === 'CAMPAIGN') {
    return CAMPAIGN_LEVEL[args.lifecycleStage] ?? { name: 'Custom work', operationalAction: 'OTHER' };
  }
  const family = args.channelFamily ?? 'OTHER';
  return MATRIX[family]?.[args.lifecycleStage] ?? { name: 'Custom work', operationalAction: 'OTHER' };
}

export function listSuggestions(args: {
  lifecycleStage: MarketingLifecycleCode;
  activityScope: MarketingActivityScope;
  channelFamily?: MarketingChannelFamilyCode | null;
}): MarketingSuggestion[] {
  const primary = suggestionFor(args);
  return [primary, { name: 'Custom', operationalAction: primary.operationalAction }];
}

/** Infer family from a free-text channel name when prefs lack family. */
export function inferFamilyFromChannelName(name: string | null | undefined): MarketingChannelFamilyCode | null {
  const n = String(name ?? '').toLowerCase();
  if (!n) return null;
  if (/instagram|facebook|linkedin|social|reel|tiktok/.test(n)) return 'SOCIAL';
  if (/google|bing|seo|sem|search/.test(n)) return 'SEARCH';
  if (/youtube|display|programmatic|ott|banner/.test(n)) return 'DIGITAL_ADS';
  if (/website|landing|blog|cms|site/.test(n)) return 'WEBSITE';
  if (/email|whatsapp|sms|phone|outreach|dm/.test(n)) return 'DIRECT';
  if (/influencer|affiliate|creator|partner/.test(n)) return 'INFLUENCERS';
  if (/print|newspaper|magazine|flyer|brochure/.test(n)) return 'PRINT';
  if (/billboard|outdoor|hoarding|transit/.test(n)) return 'OUTDOOR';
  if (/\btv\b|radio|broadcast/.test(n)) return 'BROADCAST';
  if (/event|webinar|activation|in-?store|exhibition/.test(n)) return 'EVENTS';
  if (/\bpr\b|press|media coverage|interview/.test(n)) return 'PR';
  return null;
}

export type MarketingStageBucketStatus = 'NOT_PLANNED' | 'PLANNED' | 'IN_PROGRESS' | 'COMPLETE';

export function stageBucketStatus(args: {
  eligible: number;
  done: number;
  started: number;
  blocked: number;
}): MarketingStageBucketStatus {
  if (args.eligible <= 0) return 'NOT_PLANNED';
  if (args.done >= args.eligible && args.blocked === 0) return 'COMPLETE';
  if (args.started > 0 || args.done > 0 || args.blocked > 0) return 'IN_PROGRESS';
  return 'PLANNED';
}

export function marketingTaxonomyCatalog() {
  return {
    lifecycleStages: MARKETING_LIFECYCLE_STAGES.map((s) => ({
      key: s.key,
      code: s.code,
      label: s.label,
      shortLabel: s.shortLabel,
    })),
    channelFamilies: MARKETING_CHANNEL_FAMILIES.map((f) => ({
      key: f.key,
      code: f.code,
      label: f.label,
    })),
    operationalActions: [...MARKETING_OPERATIONAL_ACTIONS],
    campaignLevelSuggestions: Object.fromEntries(
      MARKETING_LIFECYCLE_STAGES.map((s) => [s.code, CAMPAIGN_LEVEL[s.code] ?? null])
    ),
    matrix: MATRIX,
  };
}
