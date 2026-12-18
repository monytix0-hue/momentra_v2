/**
 * WP-P2.5 — Canonical Business Moment type catalog (discovery only).
 * Exact five frozen types; no industry workflow activation.
 */
import { BIZ_CANONICAL_MOMENT_TYPES, type BizCanonicalMomentType } from './module';

export type { BizCanonicalMomentType };

export const MOMENT_TYPE_CATALOG: ReadonlyArray<{
  momentTypeId: BizCanonicalMomentType;
  label: string;
  unifies: readonly string[];
  setupCapabilities: readonly string[];
  excluded: readonly string[];
  operatingModels: readonly string[];
}> = [
  {
    momentTypeId: 'TRADING_DISTRIBUTION',
    label: 'Trading & Distribution',
    unifies: ['Trading', 'Wholesale', 'Distribution', 'Dealership'],
    setupCapabilities: ['BUY_RESELL', 'DISTRIBUTE', 'DEALERSHIP', 'WHOLESALE'],
    excluded: ['Restaurant', 'Consumer Service'],
    operatingModels: ['OWN_STOCK', 'CONSIGNMENT', 'BOTH', 'AGENCY'],
  },
  {
    momentTypeId: 'MANUFACTURING',
    label: 'Manufacturing',
    unifies: ['Standard Manufacturing', 'Manufacturing MTO', 'Give Job Work', 'Take Job Work'],
    setupCapabilities: ['STANDARD_PRODUCTION', 'MTO', 'GIVE_JOB_WORK', 'TAKE_JOB_WORK'],
    excluded: [],
    operatingModels: ['STANDARD', 'MTO', 'GIVE_JOB_WORK', 'TAKE_JOB_WORK', 'MIXED'],
  },
  {
    momentTypeId: 'RETAIL_STORE',
    label: 'Retail Store',
    unifies: ['Retail'],
    setupCapabilities: ['RETAIL_SELL'],
    excluded: ['New Customer Order', 'New Purchase Order'],
    operatingModels: ['STORE'],
  },
  {
    momentTypeId: 'CLIENT_CAMPAIGN',
    label: 'Client Campaign',
    unifies: ['Client Marketing'],
    setupCapabilities: ['SETUP_CAMPAIGN_MODE'],
    excluded: [],
    operatingModels: ['CLIENT'],
  },
  {
    momentTypeId: 'OWN_BUSINESS_CAMPAIGN',
    label: 'Own Business Campaign',
    unifies: ['Own Business Marketing'],
    setupCapabilities: ['SETUP_CAMPAIGN_MODE'],
    excluded: ['Client invoicing', 'Client collections'],
    operatingModels: ['OWN_BUSINESS'],
  },
] as const;

export function isCanonicalMomentType(value: string): value is BizCanonicalMomentType {
  return (BIZ_CANONICAL_MOMENT_TYPES as readonly string[]).includes(value);
}

export function listSupportedMomentTypes() {
  return MOMENT_TYPE_CATALOG.map((t) => ({
    momentTypeId: t.momentTypeId,
    label: t.label,
    unifies: [...t.unifies],
    setupCapabilities: [...t.setupCapabilities],
    excluded: [...t.excluded],
    operatingModels: [...t.operatingModels],
    supported: true as const,
    industryWorkflowsImplemented: false as const,
  }));
}
