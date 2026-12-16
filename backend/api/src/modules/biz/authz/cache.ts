/**
 * Authorization cache with database-backed freshness tokens.
 *
 * In-process invalidation alone is insufficient across backend instances.
 * Callers MUST supply a freshness token loaded from Postgres (membership
 * version/status + company status). Mismatched or missing tokens fail closed
 * (cache miss). No Redis.
 */
import { AUTHZ_POLICY_VERSION } from './permissions';

export interface AuthzCacheEntry<T> {
  value: T;
  expiresAtMs: number;
  policyVersion: string;
  /** DB-derived stamp — e.g. `${membershipVersion}:${membershipStatus}:${companyStatus}` */
  freshnessToken: string;
}

export interface AuthzCacheStore {
  get<T>(
    actorUserId: string,
    companyId: string,
    facet: string,
    freshnessToken: string
  ): T | null;
  set<T>(
    actorUserId: string,
    companyId: string,
    facet: string,
    freshnessToken: string,
    value: T,
    ttlMs?: number
  ): void;
  invalidateCompany(companyId: string): void;
  invalidateActorCompany(actorUserId: string, companyId: string): void;
  clear(): void;
  size(): number;
}

const DEFAULT_TTL_MS = 5_000;

function keyOf(actorUserId: string, companyId: string, facet: string): string {
  return `${actorUserId}|${companyId}|${AUTHZ_POLICY_VERSION}|${facet}`;
}

/** Build a freshness token from authoritative DB rows. Empty → never cacheable. */
export function membershipFreshnessToken(parts: {
  membershipVersion: number | string | null | undefined;
  membershipStatus: string | null | undefined;
  companyStatus: string | null | undefined;
}): string {
  if (
    parts.membershipVersion === null ||
    parts.membershipVersion === undefined ||
    !parts.membershipStatus ||
    !parts.companyStatus
  ) {
    return '';
  }
  if (parts.membershipStatus !== 'ACTIVE' || parts.companyStatus === 'CLOSED') {
    // Fail closed — do not serve cached Allow for inactive/closed.
    return '';
  }
  return `${parts.membershipVersion}:${parts.membershipStatus}:${parts.companyStatus}`;
}

export function createAuthzCacheStore(): AuthzCacheStore {
  const store = new Map<string, AuthzCacheEntry<unknown>>();

  return {
    get<T>(actorUserId: string, companyId: string, facet: string, freshnessToken: string): T | null {
      if (!freshnessToken) return null;
      const key = keyOf(actorUserId, companyId, facet);
      const hit = store.get(key);
      if (!hit) return null;
      if (hit.policyVersion !== AUTHZ_POLICY_VERSION) {
        store.delete(key);
        return null;
      }
      if (hit.freshnessToken !== freshnessToken) {
        store.delete(key);
        return null;
      }
      if (Date.now() > hit.expiresAtMs) {
        store.delete(key);
        return null;
      }
      return hit.value as T;
    },

    set<T>(
      actorUserId: string,
      companyId: string,
      facet: string,
      freshnessToken: string,
      value: T,
      ttlMs = DEFAULT_TTL_MS
    ): void {
      if (!freshnessToken) return;
      store.set(keyOf(actorUserId, companyId, facet), {
        value,
        expiresAtMs: Date.now() + ttlMs,
        policyVersion: AUTHZ_POLICY_VERSION,
        freshnessToken,
      });
    },

    invalidateCompany(companyId: string): void {
      const suffix = `|${companyId}|`;
      for (const key of store.keys()) {
        if (key.includes(suffix)) store.delete(key);
      }
    },

    invalidateActorCompany(actorUserId: string, companyId: string): void {
      const prefix = `${actorUserId}|${companyId}|`;
      for (const key of store.keys()) {
        if (key.startsWith(prefix)) store.delete(key);
      }
    },

    clear(): void {
      store.clear();
    },

    size(): number {
      return store.size;
    },
  };
}

/** Process-local default store (instance A). Other instances use createAuthzCacheStore(). */
const defaultStore = createAuthzCacheStore();

export function getAuthzCache<T>(
  actorUserId: string,
  companyId: string,
  facet: string,
  freshnessToken: string
): T | null {
  return defaultStore.get<T>(actorUserId, companyId, facet, freshnessToken);
}

export function setAuthzCache<T>(
  actorUserId: string,
  companyId: string,
  facet: string,
  freshnessToken: string,
  value: T,
  ttlMs = DEFAULT_TTL_MS
): void {
  defaultStore.set(actorUserId, companyId, facet, freshnessToken, value, ttlMs);
}

export function invalidateCompanyAuthzCache(companyId: string): void {
  defaultStore.invalidateCompany(companyId);
}

export function invalidateActorCompanyAuthzCache(actorUserId: string, companyId: string): void {
  defaultStore.invalidateActorCompany(actorUserId, companyId);
}

export function clearAuthzCacheForTests(): void {
  defaultStore.clear();
}
