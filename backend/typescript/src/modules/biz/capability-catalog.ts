/**
 * WP-P2.5 — Capability resolution foundation.
 * Registry describes approved architecture (76). Runtime distinguishes
 * type-supported / configured / implemented / enabled / authorized / executable.
 */
import type { BizCanonicalMomentType } from './module';

/** Capabilities that WP-P2.5 / WP-P3.3 make executable as setup foundations. */
export const P25_IMPLEMENTED_CAPABILITIES = [
  'SETUP_GUIDED',
  'SETUP_CAPABILITY_MULTISELECT',
  'SETUP_CAMPAIGN_MODE',
  /** WP-P3.3 — amount-only opening AR/AP (no inventory opening stock). */
  'SETUP_OPENING_BALANCES',
] as const;

export type P25ImplementedCapability = (typeof P25_IMPLEMENTED_CAPABILITIES)[number];

/** Never activatable on Retail in V1 (orders deferred / forbidden). */
export const RETAIL_FORBIDDEN_CAPABILITIES = [
  'QA_CUSTOMER_ORDER',
  'QA_SUPPLIER_ORDER',
] as const;

/** Never activatable on Own Business Campaign (no client billing). */
export const OWN_CAMPAIGN_FORBIDDEN_CAPABILITIES = ['MKT_CLIENT_INVOICE'] as const;

/** FastSell / operational workflows remain unavailable in WP-P2.5. */
export const DEFERRED_OPERATIONAL_CAPABILITIES = [
  'QA_FAST_SELL',
  'QA_QUICK_SALE',
  'QA_ITEMIZED_SALE',
  'QA_QUICK_PURCHASE',
  'QA_ITEMIZED_PURCHASE',
  'SETUP_GST',
] as const;

const ALL_KNOWN = new Set<string>([
  ...P25_IMPLEMENTED_CAPABILITIES,
  ...RETAIL_FORBIDDEN_CAPABILITIES,
  ...OWN_CAMPAIGN_FORBIDDEN_CAPABILITIES,
  ...DEFERRED_OPERATIONAL_CAPABILITIES,
  'BUY_RESELL',
  'DISTRIBUTE',
  'DEALERSHIP',
  'WHOLESALE',
  'STANDARD_PRODUCTION',
  'MTO',
  'GIVE_JOB_WORK',
  'TAKE_JOB_WORK',
  'RETAIL_SELL',
]);

export type CapabilityRuntimeStatus =
  | 'IMPLEMENTED_ENABLED'
  | 'TYPE_SUPPORTED_DEFERRED'
  | 'CONFIGURED_NOT_EXECUTABLE'
  | 'FORBIDDEN_FOR_TYPE'
  | 'UNKNOWN_REJECTED'
  | 'NOT_AUTHORIZED';

export interface CapabilityResolution {
  capabilityCode: string;
  status: CapabilityRuntimeStatus;
  typeSupported: boolean;
  implemented: boolean;
  enabled: boolean;
  executable: boolean;
  reason: string;
}

function isImplemented(code: string): boolean {
  return (P25_IMPLEMENTED_CAPABILITIES as readonly string[]).includes(code);
}

export function forbiddenCapabilitiesForType(momentType: BizCanonicalMomentType): readonly string[] {
  if (momentType === 'RETAIL_STORE') return RETAIL_FORBIDDEN_CAPABILITIES;
  if (momentType === 'OWN_BUSINESS_CAMPAIGN') return OWN_CAMPAIGN_FORBIDDEN_CAPABILITIES;
  return [];
}

export function resolveCapability(params: {
  capabilityCode: string;
  momentType: BizCanonicalMomentType;
  configuredEnabled: boolean;
  actorHasMomentWrite: boolean;
}): CapabilityResolution {
  const code = params.capabilityCode;
  const forbidden = forbiddenCapabilitiesForType(params.momentType);

  if (forbidden.includes(code)) {
    return {
      capabilityCode: code,
      status: 'FORBIDDEN_FOR_TYPE',
      typeSupported: false,
      implemented: false,
      enabled: false,
      executable: false,
      reason: `Capability ${code} is forbidden for ${params.momentType}.`,
    };
  }

  if (!ALL_KNOWN.has(code) && !isImplemented(code)) {
    // Unknown arbitrary identifiers fail closed.
    return {
      capabilityCode: code,
      status: 'UNKNOWN_REJECTED',
      typeSupported: false,
      implemented: false,
      enabled: false,
      executable: false,
      reason: 'Unknown or unregistered capability identifier.',
    };
  }

  if (!params.actorHasMomentWrite) {
    return {
      capabilityCode: code,
      status: 'NOT_AUTHORIZED',
      typeSupported: true,
      implemented: isImplemented(code),
      enabled: false,
      executable: false,
      reason: 'Actor lacks Moment write authorization.',
    };
  }

  if (isImplemented(code)) {
    const enabled = params.configuredEnabled;
    return {
      capabilityCode: code,
      status: enabled ? 'IMPLEMENTED_ENABLED' : 'CONFIGURED_NOT_EXECUTABLE',
      typeSupported: true,
      implemented: true,
      enabled,
      executable: enabled,
      reason: enabled ? 'Setup foundation capability enabled.' : 'Implemented but not enabled on Moment.',
    };
  }

  // Known but deferred — may appear configured, never executable in P2.5.
  if (params.configuredEnabled) {
    return {
      capabilityCode: code,
      status: 'CONFIGURED_NOT_EXECUTABLE',
      typeSupported: true,
      implemented: false,
      enabled: true,
      executable: false,
      reason: 'Capability is deferred; configuration preserved but not executable in WP-P2.5.',
    };
  }

  return {
    capabilityCode: code,
    status: 'TYPE_SUPPORTED_DEFERRED',
    typeSupported: true,
    implemented: false,
    enabled: false,
    executable: false,
    reason: 'Approved architecture capability; runtime workflow not implemented in WP-P2.5.',
  };
}

export function assertCapabilitiesConfigurable(
  momentType: BizCanonicalMomentType,
  codes: readonly string[]
): void {
  const forbidden = new Set(forbiddenCapabilitiesForType(momentType));
  for (const code of codes) {
    if (forbidden.has(code)) {
      throw Object.assign(new Error(`Capability ${code} is forbidden for ${momentType}.`), {
        code: 'VALIDATION_FAILED',
      });
    }
    if (!ALL_KNOWN.has(code) && !(P25_IMPLEMENTED_CAPABILITIES as readonly string[]).includes(code)) {
      throw Object.assign(new Error(`Unknown capability identifier: ${code}`), {
        code: 'VALIDATION_FAILED',
      });
    }
  }
}
