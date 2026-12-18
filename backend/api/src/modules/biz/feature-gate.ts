/**
 * WP-P2.1 — Business V1 feature gate.
 *
 * Feature flags are NOT authorization.
 * Default: fail closed (inactive). Incomplete capabilities must not execute.
 */
const FLAG_KEY = 'biz_v1_runtime';

function flagsFromEnv(): Record<string, unknown> {
  const raw = process.env.FEATURE_FLAGS?.trim();
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    return {};
  }
  return {};
}

/**
 * Explicit opt-in only. Absent / false / non-boolean → inactive.
 */
export function isBizV1RuntimeEnabled(): boolean {
  if (process.env.BIZ_V1_RUNTIME_ENABLED === '1' || process.env.BIZ_V1_RUNTIME_ENABLED === 'true') {
    return true;
  }
  return flagsFromEnv()[FLAG_KEY] === true;
}

export function bizFeatureGateSnapshot(): {
  flagKey: string;
  runtimeEnabled: boolean;
  isAuthorization: false;
  emergencyAccessEnabled: false;
  emergencyExportDatasets: 0;
} {
  return {
    flagKey: FLAG_KEY,
    runtimeEnabled: isBizV1RuntimeEnabled(),
    isAuthorization: false,
    emergencyAccessEnabled: false,
    emergencyExportDatasets: 0,
  };
}
